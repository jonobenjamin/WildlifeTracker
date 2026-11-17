import PublicInfoLayout from '@/components/PublicInfoLayout';

export const metadata = {
  title: 'Support — KPR Wildlife Monitoring',
  description:
    'Support guidance for authorised Khwai Private Reserve Monitoring users (login, errors, data and location).',
  robots: { index: true, follow: true },
};

export default function SupportPage() {
  return (
    <PublicInfoLayout title="Support">
      <Section title="Internal application">
        <p>
          KPR Wildlife Monitoring is an internal application for authorised Khwai Private
          Reserve personnel and approved users. It is not a public consumer product. If you
          do not have an account, ask your reserve administrator to create one for you.
        </p>
      </Section>

      <Section title="Login difficulties">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Confirm you are using the name and password provided for your account. Names
            must match the account exactly.
          </li>
          <li>
            If several people share a similar name, use <strong>Forgot password?</strong> and
            sign in with the email PIN flow instead.
          </li>
          <li>
            For PIN sign-in, check spam or junk folders for the message, and enter the
            6-digit code before it expires. You can request a new PIN from the login page.
          </li>
          <li>
            If your account has been suspended, only an administrator can restore access.
          </li>
        </ul>
      </Section>

      <Section title="Application errors">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Refresh the page and try again after a short wait.</li>
          <li>Sign out and sign back in to refresh your session token.</li>
          <li>
            Note the page you were on, the time, and any on-screen error message before
            contacting support — that helps administrators investigate.
          </li>
        </ul>
      </Section>

      <Section title="Data submission issues">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Ensure you are signed in and that your role is allowed to submit or edit the
            type of record you are working on.
          </li>
          <li>
            For the field mobile app, confirm you have a network connection when syncing;
            incomplete uploads often appear after connectivity is restored.
          </li>
          <li>
            Photo uploads require a successful connection to storage. If an image fails,
            retry once connectivity is stable.
          </li>
        </ul>
      </Section>

      <Section title="Location services">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Allow location permission for the browser or mobile app when recording
            observations or tracking.
          </li>
          <li>
            Outdoor GPS accuracy depends on device settings, sky view and signal. Move to a
            clearer area and wait for a fix if coordinates look wrong.
          </li>
          <li>
            On iOS and Android, check that Location is enabled for the app in system
            Settings, including any “Precise Location” option where available.
          </li>
        </ul>
      </Section>

      <Section title="Contact">
        <p>
          Day-to-day support for accounts, access and operational data is handled by your
          KPR Application administrator.
        </p>
        <div
          className="mt-3 rounded-portal border border-dashed border-portal-border bg-portal-surface-muted px-4 py-3 text-sm"
          role="note"
        >
          <p className="font-semibold text-portal-text mb-1">
            Administrator contact — to be completed
          </p>
          <p className="text-portal-text-muted leading-relaxed">
            No dedicated support email or phone number is published in this project’s
            configuration. Replace this placeholder with the reserve administrator’s
            preferred contact details (for example an operations email or internal help
            channel).
          </p>
          <ul className="mt-2 space-y-1 text-portal-text">
            <li>
              <span className="text-portal-text-muted">Email:</span> [Administrator to
              complete]
            </li>
            <li>
              <span className="text-portal-text-muted">Phone / other:</span> [Administrator
              to complete]
            </li>
          </ul>
        </div>
        <p className="mt-4">
          Technical development information for this system is published by{' '}
          <a
            href="https://okavangowater.com"
            target="_blank"
            rel="noreferrer"
            className="font-semibold"
            style={{ color: 'var(--kpr-green)' }}
          >
            okavangowater.com
          </a>
          . For privacy-related questions, see the{' '}
          <a
            href="/privacy-policy"
            className="font-semibold"
            style={{ color: 'var(--kpr-green)' }}
          >
            Privacy Policy
          </a>
          .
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
