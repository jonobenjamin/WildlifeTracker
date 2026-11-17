import PublicInfoLayout from '@/components/PublicInfoLayout';

export const metadata = {
  title: 'Privacy Policy — KPR Wildlife Monitoring',
  description:
    'How Khwai Private Reserve Monitoring collects, stores, uses and protects information for authorised users.',
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <PublicInfoLayout title="Privacy Policy">
      <p className="text-sm text-portal-text-muted mb-6">
        Last updated: 17 November 2026
      </p>

      <Section title="1. Who this application is for">
        <p>
          KPR Wildlife Monitoring (the “Application”) is an internal system for authorised
          Khwai Private Reserve (KPR) personnel and other approved users. It is not intended
          for the general public. Access is limited to accounts created by administrators.
        </p>
      </Section>

      <Section title="2. Information we collect">
        <p>Depending on how you use the Application, we may process:</p>
        <ul className="list-disc pl-5 space-y-1.5 mt-2">
          <li>
            <strong>Account information</strong> — such as name, email address, role
            (for example admin, guide or researcher), and authentication credentials.
            Passwords are stored in hashed form; sign-in may also use a one-time PIN sent
            to your email.
          </li>
          <li>
            <strong>Location data</strong> — GPS coordinates submitted with field records
            (for example wildlife sightings, incidents or other observations), road or
            mapping edits, and vehicle or patrol tracking when those features are used.
          </li>
          <li>
            <strong>Wildlife sightings and field observations</strong> — including species
            or category details, counts, notes, timestamps, photos where attached, and
            related operational records (for example trees, points of interest, or
            maintenance entries).
          </li>
          <li>
            <strong>Technical and session data</strong> — such as authentication tokens used
            to call Application APIs, and standard server or hosting logs needed to operate
            and secure the service.
          </li>
        </ul>
      </Section>

      <Section title="3. How information is stored">
        <p>
          Application data is stored primarily in Google Firebase services used by this
          project, including Firebase Authentication, Cloud Firestore and Firebase Storage
          (for uploaded images and certain configuration assets). The web Application is
          hosted on Vercel. Deleted operational records may first be copied to an archive
          collection before removal from the live dataset, so that administrators can
          recover or audit deletions where that process applies.
        </p>
      </Section>

      <Section title="4. How information is used">
        <p>Information is used to:</p>
        <ul className="list-disc pl-5 space-y-1.5 mt-2">
          <li>Authenticate users and enforce role-based access to maps, reports and admin tools</li>
          <li>Display and manage wildlife, incident and other field data on maps and reports</li>
          <li>Support vehicle or patrol tracking and related operational monitoring</li>
          <li>
            Send transactional emails such as sign-in PINs, and alert emails to recipients
            configured by administrators
          </li>
          <li>Show environmental map layers (for example fire detections and water or vegetation overlays)
            sourced through configured third-party services</li>
        </ul>
      </Section>

      <Section title="5. Access and protection">
        <p>
          Access to Application APIs generally requires a valid Firebase ID token
          (Bearer authentication). Features are restricted by user role. Administrators
          manage user accounts and can suspend access. Production traffic is served over
          HTTPS via the hosting provider. Beyond these application and platform controls,
          this policy does not claim specific encryption, retention or certification
          standards that are not separately documented for this deployment.
        </p>
      </Section>

      <Section title="6. Third-party services">
        <p>The Application relies on third-party infrastructure and data sources, including:</p>
        <ul className="list-disc pl-5 space-y-1.5 mt-2">
          <li>
            <strong>Google Firebase / Google Cloud</strong> — authentication, database and
            file storage
          </li>
          <li>
            <strong>Vercel</strong> — hosting of the web Application and API routes
          </li>
          <li>
            <strong>Resend</strong> — delivery of PIN and alert emails from a configured
            sender address
          </li>
          <li>
            <strong>NASA FIRMS</strong> — fire detection data used on maps where enabled
          </li>
          <li>
            <strong>Okavango Water partner services</strong> — water extent and NDVI-style
            overlays requested through the Application’s server when those features are used
          </li>
          <li>
            <strong>Map tile providers</strong> — for example OpenStreetMap-based basemaps
            loaded in the browser for map display
          </li>
        </ul>
        <p className="mt-3">
          Those providers process data according to their own terms and privacy practices.
          The Application does not sell personal information.
        </p>
      </Section>

      <Section title="7. Data retention">
        <p>
          Operational monitoring data is retained for as long as it is needed for reserve
          management, reporting and system administration, unless an administrator deletes
          or archives it. There is no single automatic retention period published in the
          Application configuration. Users who need a record removed or corrected should
          contact the Application administrator.
        </p>
      </Section>

      <Section title="8. Your requests">
        <p>
          Because accounts are provisioned for authorised personnel, requests about your
          account data, corrections, or deletion should be directed to your KPR Application
          administrator (see the Support page). Administrators control account creation,
          suspension and related access.
        </p>
      </Section>

      <Section title="9. Changes">
        <p>
          This Privacy Policy may be updated as the Application or its hosting arrangements
          change. The “Last updated” date at the top of this page will be revised when
          material changes are made.
        </p>
      </Section>

      <Section title="10. Contact">
        <p>
          For privacy or data questions about this Application, contact your KPR system
          administrator. Developer information is available at{' '}
          <a
            href="https://okavangowater.com"
            target="_blank"
            rel="noreferrer"
            className="font-semibold"
            style={{ color: 'var(--kpr-green)' }}
          >
            okavangowater.com
          </a>
          . See also the{' '}
          <a href="/support" className="font-semibold" style={{ color: 'var(--kpr-green)' }}>
            Support
          </a>{' '}
          page.
        </p>
      </Section>
    </PublicInfoLayout>
  );
}

function Section({ title, children }) {
  return (
    <section className="mb-7">
      <h2 className="text-base font-bold mb-2" style={{ color: 'var(--kpr-burgundy)' }}>
        {title}
      </h2>
      <div className="text-sm text-portal-text leading-relaxed space-y-2">{children}</div>
    </section>
  );
}
