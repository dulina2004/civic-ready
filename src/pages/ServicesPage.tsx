import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { Button, buttonVariants } from '@/src/components/ui/button';
import { Card } from '@/src/components/ui/card';
import { Input, Skeleton } from '@/src/components/ui/primitives';
import { civicApi } from '@/src/lib/api/civicApi';
import { useI18n } from '@/src/lib/i18n';
import { cn } from '@/src/lib/utils';
import type { GovernmentService, ServiceCategory } from '@/src/types';

const CATEGORIES: Array<{ id: 'all' | ServiceCategory; label: string }> = [
  { id: 'all', label: 'All Services' },
  { id: 'travel_passport', label: 'Passports' },
  { id: 'identity_civil', label: 'Civil records' },
  { id: 'transport_licensing', label: 'Driving licences' },
];

export default function ServicesPage() {
  const { t, language } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const [category, setCategory] = useState<'all' | ServiceCategory>('all');
  const [catalogue, setCatalogue] = useState<GovernmentService[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const services = catalogue.filter((service) =>
    (category === 'all' || service.category === category) &&
    [service.name, service.nameSi, service.nameTa, service.department, service.description, ...service.requirements.map((item) => item.title)]
      .some((text) => text.toLowerCase().includes(query.trim().toLowerCase()))
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    civicApi.services().then((result) => {
      if (!active) return;
      setCatalogue(result);
      setLoading(false);
    }).catch((cause: unknown) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : 'Services could not be loaded.');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleQueryChange = (value: string) => {
    setSearchParams(value ? { q: value } : {}, { replace: true, preventScrollReset: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 sm:space-y-7 sm:px-6 sm:py-10">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t('services.title')}
          </h1>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {t('services.subtitle')}
          </p>
        </div>

        <div className="space-y-4">
          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label={t('services.searchPlaceholder')}
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={t('services.searchPlaceholder')}
              className="min-h-11 pl-10 text-base"
            />
          </div>

          <div
            role="group"
            aria-label="Service categories"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={category === cat.id}
                onClick={() => setCategory(cat.id)}
                className={cn(
                  'min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer',
                  category === cat.id
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Card key={n} className="p-6 space-y-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-12 w-full" />
              </Card>
            ))}
          </div>
        ) : error ? (
          <Card className="space-y-3 p-5">
            <p role="alert">{error}</p>
            <Button variant="outline" onClick={() => window.location.reload()}>Try again</Button>
          </Card>
        ) : services.length === 0 ? (
          <Card className="p-5 text-center sm:p-10">
            <p className="text-base font-medium text-slate-900 dark:text-white">
              No matching government services found
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Try clearing your search filter or ask the AI Assistant directly.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Button variant="outline" onClick={() => { handleQueryChange(''); setCategory('all'); }}>
                Reset filters
              </Button>
              <Link className={buttonVariants()} to="/assistant">{t('services.askAssistant')}</Link>
            </div>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const title =
                language === 'si'
                  ? service.nameSi
                  : language === 'ta'
                  ? service.nameTa
                  : service.name;
              return (
                <Link key={service.id} to={`/services/${service.id}`} className="flex h-full items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-500 hover:bg-blue-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-600 dark:text-slate-400">{service.department}</p>
                    <h2 className="mt-1 font-display text-lg font-bold">{title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{service.shortDescription}</p>
                  </div>
                  <ArrowRight size={18} className="mt-1 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
