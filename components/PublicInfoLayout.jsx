import Link from 'next/link';
import Image from 'next/image';
import LegalFooter from '@/components/LegalFooter';

/** Simple public layout for Privacy Policy / Support (no auth required). */
export default function PublicInfoLayout({ title, children }) {
  return (
    <div className="min-h-screen flex flex-col bg-portal-bg">
      <header className="border-b border-portal-border bg-white px-4 py-3">
        <div className="mx-auto max-w-3xl flex items-center gap-3">
          <Image src="/data/icons/KPR.svg" alt="KPR" width={36} height={36} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold" style={{ color: 'var(--kpr-burgundy)' }}>
              KPR Monitoring
            </p>
            <h1 className="text-lg font-bold text-portal-text truncate">{title}</h1>
          </div>
          <Link
            href="/login"
            className="shrink-0 text-sm font-semibold"
            style={{ color: 'var(--kpr-green)' }}
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-8">
        <article className="mx-auto max-w-3xl kpr-card p-6 sm:p-8 prose-legal">{children}</article>
      </main>

      <LegalFooter />
    </div>
  );
}
