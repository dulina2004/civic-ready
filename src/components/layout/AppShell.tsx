import { useId, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowLeft, FolderOpen, Landmark, LayoutDashboard, Menu, MessageSquare, Search, Settings, X } from 'lucide-react';
import { useI18n } from '@/src/lib/i18n';
import { LanguageSelector } from '@/src/components/shared/LanguageSelector';
import { cn } from '@/src/lib/utils';

export function PublicHeader() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  return <SiteHeader key={pathname} homeLabel={t('nav.home')} />;
}

function SiteHeader({ homeLabel }: { homeLabel: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const navId = useId();
  const links = [
    { to: '/services', label: t('nav.services'), icon: Search },
    { to: '/assistant', label: t('nav.assistant'), icon: MessageSquare },
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/documents', label: t('nav.documents'), icon: FolderOpen },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  return (
    <header className="relative z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 no-print">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3 focus:text-slate-900">
        Skip to content
      </a>
      <div className="relative mx-auto flex min-h-17 max-w-6xl flex-wrap items-center justify-between gap-x-2 px-4 sm:px-6">
        <Link to="/" aria-label={t('brand.name') + ' · ' + homeLabel} className="inline-flex min-h-11 items-center gap-2 font-display text-base font-extrabold tracking-tight sm:text-lg">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-blue-800 text-white"><Landmark size={17} aria-hidden="true" /></span>
          {t('brand.name')}
        </Link>
        <nav id={navId} aria-label="Primary navigation" className={cn('order-last w-full border-t border-slate-200 py-2 lg:order-none lg:flex lg:w-auto lg:gap-1 lg:border-0 lg:py-0 dark:border-slate-800', open ? 'grid grid-cols-2 gap-1' : 'hidden')}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => cn(
              'flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold leading-snug [overflow-wrap:anywhere]',
              isActive ? 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
            )}>
              <Icon size={17} className="shrink-0 lg:hidden" aria-hidden="true" />{label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageSelector />
          <button type="button" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-controls={navId} aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
            className="grid size-11 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden dark:text-slate-200 dark:hover:bg-slate-800">
            {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-slate-200 bg-white py-7 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 no-print">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link className="w-fit font-display font-bold text-slate-900 dark:text-slate-100" to="/">{t('brand.name')}</Link>
        <p>{t('brand.disclaimerShort')}</p>
      </div>
    </footer>
  );
}

export function WorkspaceShell({
  title, breadcrumbs, actions, children,
}: {
  title: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const parent = breadcrumbs?.find((crumb) => crumb.to);
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
          <div className="min-w-0">
            {parent?.to && (
              <Link to={parent.to} className="mb-1 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-blue-800 hover:underline dark:text-blue-300 no-print">
                <ArrowLeft size={16} aria-hidden="true" />{parent.label}
              </Link>
            )}
            <h1 className="text-balance break-words font-display text-2xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          </div>
          {actions && <div className="flex min-w-0 flex-wrap gap-2 no-print">{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}
