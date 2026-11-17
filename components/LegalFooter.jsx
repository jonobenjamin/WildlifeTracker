'use client';

import Link from 'next/link';

/**
 * Shared footer: copyright, developer credit, Privacy Policy & Support links.
 * variant="onDark" — light text for the login gradient background.
 */
export default function LegalFooter({ variant = 'default' }) {
  const year = new Date().getFullYear();
  const onDark = variant === 'onDark';

  const wrap = onDark
    ? 'px-4 py-4 text-center text-xs text-white/70'
    : 'px-6 py-3 text-xs text-portal-text-muted border-t border-portal-border bg-white';

  const link = onDark
    ? 'text-white/85 underline-offset-2 hover:underline hover:text-white'
    : 'font-semibold underline-offset-2 hover:underline';
  const linkStyle = onDark ? undefined : { color: 'var(--kpr-green)' };
  const sep = onDark ? 'text-white/40' : 'text-portal-text-muted';

  return (
    <footer className={wrap}>
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5">
        <span>
          © {year} Khwai Private Reserve Monitoring System | Developed by{' '}
          <a
            href="https://okavangowater.com"
            target="_blank"
            rel="noreferrer"
            className={link}
            style={linkStyle}
          >
            okavangowater.com
          </a>
        </span>
        <span className={sep} aria-hidden>
          ·
        </span>
        <Link href="/privacy-policy" className={link} style={linkStyle}>
          Privacy Policy
        </Link>
        <span className={sep} aria-hidden>
          ·
        </span>
        <Link href="/support" className={link} style={linkStyle}>
          Support
        </Link>
      </div>
    </footer>
  );
}
