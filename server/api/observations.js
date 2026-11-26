const express = require('express');
const multer = require('multer');
const { getStorage } = require('firebase-admin/storage');
const { sendObservationNotification } = require('../services/notificationServices');
const {
  createFieldAuth,
  resolveFirebaseAuth,
  extractBearer,
  attachFirebaseAuth,
  clearAuthIdentity,
} = require('../middleware/fieldAuth');
const {
  filterObservationsForRead,
  assertCanReadObservation,
  assertCanMutateObservation,
  resolveCreatedByUidForCreate,
  deletedByFromAuth,
} = require('../lib/rbac');
const { archiveAndDelete } = require('../lib/archiveDelete');

const router = express.Router();

// Check if user is revoked
async function checkUserRevoked(db, userIdentifier) {
  try {
    console.log('🔍 Checking if user is revoked - received identifier:', userIdentifier);

    if (!userIdentifier) {
      console.log('⚠️ No user identifier provided - allowing submission');
      return false;
    }

    // First, try to find user by exact document ID
    let userDoc = await db.collection('users').doc(userIdentifier).get();

    // If not found and looks like email, try email pattern
    if (!userDoc.exists && userIdentifier.includes('@')) {
      console.log('📧 Trying email pattern lookup for:', userIdentifier);
      const emailKey = userIdentifier.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_');
      const emailDocId = 'email_' + emailKey;
      console.log('📧 Looking for document ID:', emailDocId);
      userDoc = await db.collection('users').doc(emailDocId).get();
    }

    // If still not found, try to search all users (less efficient but comprehensive)
    if (!userDoc.exists) {
      console.log('🔍 User document not found by ID/email, searching all users...');
      const usersSnapshot = await db.collection('users').get();
      for (const doc of usersSnapshot.docs) {
        const data = doc.data();
        // Check multiple possible matches
        if (data.email === userIdentifier ||
            data.uid === userIdentifier ||
            data.name === userIdentifier ||
            (data.name && userIdentifier.includes(data.name)) ||
            (data.email && userIdentifier.includes(data.email.split('@')[0]))) {
          userDoc = doc;
          console.log('✅ Found user by searching - doc ID:', doc.id, 'matched by:', {
            email: data.email === userIdentifier,
            uid: data.uid === userIdentifier,
            name: data.name === userIdentifier
          });
          break;
        }
      }
    }

    if (!userDoc.exists) {
      console.log('⚠️ User document not found after all attempts - allowing submission for new user');
      console.log('   Searched for:', userIdentifier);
      return false; // Allow new users
    }

    const userData = userDoc.data();
    const isRevoked = userData.status === 'revoked';

    console.log('👤 User status check result:');
    console.log('   - Document ID:', userDoc.id);
    console.log('   - User email:', userData.email);
    console.log('   - User status:', userData.status);
    console.log('   - Is revoked:', isRevoked);

    return isRevoked;
  } catch (error) {
    console.error('❌ Error checking user status:', error);
    console.error('❌ Error details:', error.message);
    return false; // Allow submission if check fails (fail-safe)
  }
}

// Configure multer for image uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

module.exports = (db) => {

// Accept shared API key OR signed-in Firebase session (field PWA).
const validateApiKey = createFieldAuth(db);

/**
 * recent-map auth: Firebase Bearer required (admin/guide/researcher only).
 * Guests cannot use this endpoint.
 */
async function requireRecentMapAccess(req, res, next) {
  clearAuthIdentity(req);

  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized',
      message: 'Sign in required to view recent sightings',
    });
  }

  const resolved = await resolveFirebaseAuth(db, token);
  if (!resolved.ok) {
    return res.status(resolved.code).json({
      success: false,
      error: resolved.code === 403 ? 'Forbidden' : 'Unauthorized',
      message: resolved.message,
    });
  }

  if (resolved.role === 'guest') {
    return res.status(403).json({
      success: false,
      error: 'Forbidden',
      message: 'Guests cannot access recent sightings',
    });
  }
  if (resolved.role !== 'admin' && resolved.role !== 'guide' && resolved.role !== 'researcher') {
    return res.status(403).json({
      success: false,
      error: 'Forbidden',
      message: 'Insufficient permissions',
    });
  }

  attachFirebaseAuth(req, resolved);
  req.mapAccessRole = resolved.role;
  req.mapAccessUid = resolved.uid;
  return next();
}

/**
 * GET /api/observations/recent-map
 * Sightings from the past 3 days for the field PWA map (product: sightings layer).
 * Rhino/Pangolin are allowed when they are sightings. Guests cannot access.
 * Registered before the global API-key middleware so field users can use
 * their Firebase session (the shared API key is often rotated independently).
 */
router.get('/recent-map', requireRecentMapAccess, async (req, res) => {
  try {
    if (!db) {
      return res.status(503).json({
        success: false,
        error: 'Database not available',
      });
    }

    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 3, 1), 7);
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const snapshot = await db
      .collection('observations')
      .orderBy('timestamp', 'desc')
      .get();

    const observations = [];
    snapshot.forEach((doc) => {
      const data = doc.data() || {};
      // Field map layer is sightings-only by product design (not species ACL).
      if (String(data.category || '').toLowerCase() !== 'sighting') return;
      if (data.latitude === undefined || data.longitude === undefined) return;

      const ts = data.timestamp ? new Date(data.timestamp) : null;
      if (!ts || Number.isNaN(ts.getTime()) || ts < cutoff) return;

      // Shared layer: admin / guide / researcher all see each other's
      // sightings from the past N days (auth already gated above).
      observations.push({
        id: doc.id,
        category: 'Sighting',
        animal: data.animal,
        activity: data.activity || null,
        age: data.age || null,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        timestamp: data.timestamp,
        user: data.user || null,
        createdByUid: data.createdByUid || data.created_by_uid || null,
      });
    });

    res.json({
      success: true,
      days,
      count: observations.length,
      data: observations,
    });
  } catch (error) {
    console.error('GET /api/observations/recent-map error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch recent map sightings',
    });
  }
});

// Apply API key validation to remaining routes
router.use(validateApiKey);

// GET /api/observations - Fetch observations (RBAC-filtered server-side)
router.get('/', async (req, res) => {
  try {
    // Check if Firebase is initialized
    if (!db) {
      return res.status(503).json({
        success: false,
        error: 'Database not available',
        message: 'Firebase not configured - observation data unavailable'
      });
    }

    console.log('GET /api/observations requested', {
      authMethod: req.authMethod,
      authRole: req.authRole || null,
      authUid: req.authUid ? String(req.authUid).slice(0, 8) + '…' : null,
    });

    // Fetch observations from Firestore
    const snapshot = await db.collection('observations')
      .orderBy('timestamp', 'desc')
      .get();

    const observations = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      // Return full record - all fields from the app (for map display and admin)
      const observation = {
        id: doc.id,
        ...data
      };
      // Exclude large base64 image data from response (images accessed via /api/observations/:id/image)
      delete observation.poaching_image;
      // Only include observations that have location data
      if (observation.latitude !== undefined && observation.longitude !== undefined) {
        observations.push(observation);
      }
    });

    const filtered = filterObservationsForRead(req, observations);

    console.log(
      `Successfully fetched ${filtered.length}/${observations.length} observations with location data (RBAC)`
    );

    res.json({
      success: true,
      message: 'Observations fetched successfully',
      data: filtered,
      count: filtered.length
    });

  } catch (error) {
    console.error('Error fetching observations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch observations',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// POST /api/observations - Create new observation
router.post('/', upload.single('image'), async (req, res) => {
  try {
    // Check if Firebase is initialized
    if (!db) {
      return res.status(503).json({
        success: false,
        error: 'Database not available',
        message: 'Firebase not configured - observation storage disabled'
      });
    }
    console.log('POST /api/observations received');
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Body fields:', Object.keys(req.body));
    console.log('Body values:', JSON.stringify(req.body, null, 2));
    console.log('File present:', !!req.file);
    if (req.file) {
      console.log('File details:', {
        fieldname: req.file.fieldname,
        originalname: req.file.originalname,
        encoding: req.file.encoding,
        mimetype: req.file.mimetype,
        size: req.file.size,
        buffer: req.file.buffer ? `Present (${req.file.buffer.length} bytes)` : 'Missing'
      });
    } else {
      console.log('No file received - check if frontend is sending image as multipart/form-data');
    }

    const {
      category,
      animal,
      pride,
      leopard,
      activity,
      age,
      sex,
      animal_class,
      vulture_tagged,
      vulture_species,
      species_count,
      incident_type,
      poaching_type,
      poached_animal,
      incident_subtype,
      extra_fields,
      notes,
      maintenance_type,
      latitude,
      longitude,
      timestamp,
      user
    } = req.body;

    console.log('📝 New observation submission:');
    console.log('   - Category:', category);
    console.log('   - Auth method:', req.authMethod);
    console.log('   - Auth UID:', req.authUid ? String(req.authUid).slice(0, 8) + '…' : null);
    console.log('   - Display user field:', user);

    // Revocation: Firebase sessions are already blocked in fieldAuth when status=revoked.
    // For API-key legacy posts, keep a best-effort check on the display user label only
    // (not used for ownership). Prefer authUid when Firebase is present.
    if (req.authMethod === 'firebase' && req.authUid) {
      // Identity is verified; revoked users never reach here via fieldAuth.
    } else if (user) {
      console.log('🛡️ Checking user revocation status (legacy API-key path)...');
      const isRevoked = await checkUserRevoked(db, user);
      if (isRevoked) {
        console.log('🚫 BLOCKED: Revoked user attempted to submit observation');
        return res.status(403).json({
          success: false,
          error: 'Access denied',
          message: 'Your account has been suspended. Please contact an administrator.'
        });
      }
    }

    // Validate required fields
    if (!category) {
      return res.status(400).json({
        success: false,
        error: 'Category is required'
      });
    }

    // Validate category-specific fields
    if (category === 'Sighting' && !animal) {
      return res.status(400).json({
        success: false,
        error: 'Animal is required for sightings'
      });
    }

    if (category === 'Incident' && !incident_type) {
      return res.status(400).json({
        success: false,
        error: 'Incident type is required for incidents'
      });
    }

    if (category === 'Maintenance' && !maintenance_type) {
      return res.status(400).json({
        success: false,
        error: 'Maintenance type is required for maintenance'
      });
    }

    // Validate poaching type for poaching incidents
    const validPoachingTypes = ['Carcass', 'Snare', 'Poacher', 'Fishing net/equipment'];
    if (category === 'Incident' && incident_type && incident_type.toLowerCase().includes('poach')) {
      if (!poaching_type || !validPoachingTypes.includes(poaching_type)) {
        return res.status(400).json({
          success: false,
          error: `Poaching type must be one of: ${validPoachingTypes.join(', ')}`
        });
      }
    }

    // Ownership from verified Firebase only — never from body.createdByUid / body.uid.
    const createdByUid = resolveCreatedByUidForCreate(req);

    const observationData = {
      category,
      timestamp: timestamp || new Date().toISOString(),
      synced: true,
      user: user, // display/name label only — not authoritative for auth
      createdByUid,
    };

    // Add category-specific data (all fields from app)
    if (category === 'Sighting') {
      observationData.animal = animal;
      if (pride) observationData.pride = pride;
      if (leopard) observationData.leopard = leopard;
      if (activity) observationData.activity = activity;
      if (age) observationData.age = age;
      if (sex) observationData.sex = sex;
      if (animal_class) observationData.animal_class = animal_class;
      if (vulture_tagged !== undefined) observationData.vulture_tagged = vulture_tagged;
      if (vulture_species) observationData.vulture_species = vulture_species;
      if (species_count !== undefined && species_count !== null && species_count !== '') {
        const n = Number(species_count);
        if (Number.isFinite(n)) observationData.species_count = n;
      }
      if (notes) observationData.notes = notes;
    }
    if (category === 'Incident') {
      observationData.incident_type = incident_type;
      if (poaching_type) observationData.poaching_type = poaching_type;
      if (poached_animal) observationData.poached_animal = poached_animal;
      if (incident_subtype) observationData.incident_subtype = incident_subtype;
      if (animal) observationData.animal = animal;
      if (extra_fields && typeof extra_fields === 'object') {
        observationData.extra_fields = extra_fields;
      }
      if (notes) observationData.notes = notes;
    }
    if (category === 'Maintenance') observationData.maintenance_type = maintenance_type;

    // Add GPS if provided
    if (latitude !== undefined && longitude !== undefined) {
      observationData.latitude = latitude;
      observationData.longitude = longitude;
    }

    // Handle image upload to Firebase Storage
    // Support both multipart/form-data files and base64 JSON fields
    let imageBuffer = null;
    let imageMimeType = null;
    let imageOriginalName = null;

    if (req.file) {
      // Multipart/form-data upload
      console.log('📸 Image file detected (multipart/form-data)');
      imageBuffer = req.file.buffer;
      imageMimeType = req.file.mimetype;
      imageOriginalName = req.file.originalname;
    } else if (req.body.poaching_image && req.body.poaching_image_name) {
      // Base64 JSON upload (current frontend method)
      console.log('📸 Image data detected (base64 JSON)');
      try {
        // Remove data URL prefix if present (e.g., "data:image/jpeg;base64,")
        const base64Data = req.body.poaching_image.replace(/^data:image\/[a-z]+;base64,/, '');
        imageBuffer = Buffer.from(base64Data, 'base64');
        imageMimeType = 'image/jpeg'; // Default, could be detected from data URL
        imageOriginalName = req.body.poaching_image_name;
        console.log('✅ Base64 image decoded, size:', imageBuffer.length, 'bytes');
      } catch (decodeError) {
        console.error('❌ Failed to decode base64 image:', decodeError.message);
      }
    }

    // Upload image if we have data
    if (imageBuffer && imageMimeType && imageOriginalName) {
      console.log('📤 Attempting Firebase Storage upload...');
      try {
        const bucket = getStorage().bucket();
        const fileName = `observations/${Date.now()}_${imageOriginalName.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
        const file = bucket.file(fileName);

        console.log('📤 Uploading to Firebase Storage:', fileName);

        await file.save(imageBuffer, {
          metadata: {
            contentType: imageMimeType,
            metadata: {
              uploadedBy: user || 'unknown',
              originalName: imageOriginalName,
              uploadTimestamp: new Date().toISOString(),
              category: category,
              incident_type: incident_type || null,
              poaching_type: poaching_type || null
            }
          },
        });

        // Store the image path for secure access
        observationData.image_path = fileName;
        observationData.image_filename = imageOriginalName;

        console.log('✅ Image uploaded successfully to Firebase Storage:', fileName);

      } catch (error) {
        console.error('❌ Image upload failed:', error.message);
        // Continue without image if upload fails
      }
    } else {
      console.log('ℹ️ No image data found to upload');
    }

    console.log('Attempting to save to Firestore:', observationData);

    const docRef = await db.collection('observations').add(observationData);

    console.log('Successfully saved to Firestore with ID:', docRef.id);

    const savedObservation = {
      id: docRef.id,
      ...observationData,
    };

    // Await Resend before responding. Background waitUntil after res.json() is
    // unreliable on the Express → Pages API bridge (lambda freezes; tests/replays
    // still work because they await). Field PWA timeout is 45s; maxDuration 60s.
    let notification = null;
    try {
      notification = await sendObservationNotification(savedObservation);
      console.log('Observation notification result:', notification);
    } catch (error) {
      console.error('Email notification failed:', error);
      notification = { success: false, reason: error.message };
    }
    try {
      await docRef.set(
        {
          notification,
          notificationAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (persistErr) {
      console.warn('Could not persist notification result:', persistErr.message);
    }

    return res.status(201).json({
      success: true,
      message: 'Observation created successfully',
      data: {
        id: docRef.id,
        ...observationData,
      },
      notification,
    });
  } catch (error) {
    console.error('Error creating observation:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    });
    res.status(500).json({
      success: false,
      error: 'Failed to create observation',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// PATCH /api/observations/:id — update attributes (Data Management / owner)
router.patch('/:id', async (req, res) => {
  try {
    if (!db) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }
    const { id } = req.params;
    const ref = db.collection('observations').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, error: 'Observation not found' });
    }

    const existing = snap.data() || {};
    if (!assertCanMutateObservation(req, res, existing)) {
      return;
    }

    const allowed = [
      'category',
      'animal',
      'pride',
      'leopard',
      'activity',
      'age',
      'sex',
      'animal_class',
      'vulture_tagged',
      'vulture_species',
      'species_count',
      'incident_type',
      'poaching_type',
      'poached_animal',
      'incident_subtype',
      'extra_fields',
      'maintenance_type',
      'notes',
      'user',
      'timestamp',
      'latitude',
      'longitude',
    ];
    // createdByUid / created_by_uid / role / status / uid are intentionally NOT allowed.
    const updates = { updatedAt: new Date().toISOString() };
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        if (key === 'latitude' || key === 'longitude' || key === 'species_count') {
          const n = Number(req.body[key]);
          if (Number.isFinite(n)) updates[key] = n;
        } else {
          updates[key] = req.body[key];
        }
      }
    }

    await ref.update(updates);
    const updated = await ref.get();
    res.json({ success: true, data: { id, ...updated.data() } });
  } catch (error) {
    console.error('PATCH /api/observations error:', error);
    res.status(500).json({ success: false, error: 'Failed to update observation' });
  }
});

// DELETE /api/observations/:id — archive to deleted_records then remove
router.delete('/:id', async (req, res) => {
  try {
    if (!db) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }
    const { id } = req.params;
    const snap = await db.collection('observations').doc(id).get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, error: 'Observation not found' });
    }
    const existing = snap.data() || {};
    if (!assertCanMutateObservation(req, res, existing)) {
      return;
    }

    const deletedBy = deletedByFromAuth(req);
    const category = String(existing.category || '').toLowerCase();
    const dataType = category === 'incident' ? 'incidents' : category === 'maintenance' ? 'maintenance' : 'sightings';
    const result = await archiveAndDelete(db, {
      collection: 'observations',
      id,
      deletedBy,
      dataType,
    });
    res.json(result);
  } catch (error) {
    console.error('DELETE /api/observations error:', error);
    const status = error.status || 500;
    res.status(status).json({ success: false, error: error.message || 'Failed to delete observation' });
  }
});

// GET /api/observations/:id/image - Secure image access
router.get('/:id/image', async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Observation ID is required'
      });
    }

    // Get observation data to verify it exists and has an image
    const doc = await db.collection('observations').doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        error: 'Observation not found'
      });
    }

    const observationData = doc.data();
    if (!assertCanReadObservation(req, res, observationData)) {
      return;
    }

    if (!observationData.image_path) {
      return res.status(404).json({
        success: false,
        error: 'No image found for this observation'
      });
    }

    // Get the image from Firebase Storage
    const bucket = getStorage().bucket();
    const file = bucket.file(observationData.image_path);

    // Check if file exists
    const [exists] = await file.exists();
    if (!exists) {
      return res.status(404).json({
        success: false,
        error: 'Image file not found in storage'
      });
    }

    // Generate signed URL (valid for 1 hour)
    const [signedUrl] = await file.getSignedUrl({
      action: 'read',
      expires: Date.now() + 60 * 60 * 1000, // 1 hour
    });

    // Redirect to signed URL or stream the image
    // Using redirect for simplicity and performance
    res.redirect(signedUrl);

  } catch (error) {
    console.error('Error serving image:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to serve image',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// API supports POST / (create) and GET /:id/image (secure image access)

  return router;
};