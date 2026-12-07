import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CarFront, ContactRound, FileText, MessageSquare, Search } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/src/components/layout/AppShell';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/primitives';
import { supportedServices } from '@/src/data/services/registry';
import { useI18n } from '@/src/lib/i18n';
import type { ServiceCategory } from '@/src/types';
import heroImage from '@/src/assets/images/hero_civic_service_1796442607466.jpg';

const serviceIcons: Partial<Record<ServiceCategory, typeof FileText>> = {
  travel_passport: ContactRound,
  identity_civil: FileText,
  transport_licensing: CarFront,
};

export default function LandingPage() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate(query.trim() ? '/services?' + new URLSearchParams({ q: query.trim() }) : '/services');
  }

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <PublicHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <section className="border-b border-blue-100 bg-blue-50 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 sm:py-12 md:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:py-16">
            <div className="min-w-0">
              <h1 className="max-w-xl text-balance font-display text-[clamp(2rem,5vw,4.3rem)] font-extrabold leading-[1.12] tracking-tight text-blue-950 dark:text-white">
                {t('landing.heroTitle')}
              </h1>
              <p className="mt-3 max-w-lg text-base leading-relaxed text-slate-700 sm:text-lg dark:text-slate-300">{t('landing.heroSubtitle')}</p>
              <form onSubmit={handleSearch} role="search" className="mt-6 flex max-w-xl flex-wrap gap-2 rounded-xl border border-blue-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-950">
                <div className="relative min-w-0 flex-[1_1_10rem]">
                  <label htmlFor="landing-service-search" className="sr-only">{t('landing.searchButton')}</label>
                  <Search aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-3.5 text-blue-700 dark:text-blue-300" />
                  <Input id="landing-service-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('landing.searchPlaceholder')} className="min-h-11 border-0 bg-transparent pl-10 text-base dark:bg-transparent" />
                </div>
                <Button type="submit" className="grow sm:grow-0">{t('landing.searchButton')}</Button>
              </form>
              <Link to="/assistant" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-blue-800 hover:underline dark:text-blue-300">
                <MessageSquare size={17} aria-hidden="true" />{t('landing.ctaAssistant')}<ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <img src={heroImage} alt="" className="hidden aspect-[5/4] w-full rounded-3xl object-cover shadow-sm md:block" fetchPriority="high" />
          </div>
        </section>

        <section aria-labelledby="supported-services" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 sm:mb-6">
            <h2 id="supported-services" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{t('landing.popularTitle')}</h2>
            <Link to="/services" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-blue-800 hover:underline dark:text-blue-300">
              {t('landing.ctaExplore')}<ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid gap-3 md:grid-cols-3">
            {supportedServices.map((service) => {
              const title = language === 'si' ? service.nameSi : language === 'ta' ? service.nameTa : service.name;
              const Icon = serviceIcons[service.category] ?? FileText;
              return (
                <li key={service.id}>
                  <Link to={`/services/${service.id}`} className="group flex h-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-500 hover:bg-blue-50 md:flex-col md:p-5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600 dark:hover:bg-slate-800">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"><Icon size={21} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-base font-bold leading-snug md:text-lg">{title}</span>
                      <span className="mt-1 block text-sm leading-relaxed text-slate-600 dark:text-slate-300">{service.shortDescription}</span>
                    </span>
                    <ArrowRight size={18} aria-hidden="true" className="mt-1 shrink-0 text-blue-800 dark:text-blue-300" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
