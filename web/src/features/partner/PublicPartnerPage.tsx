import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { usePublicPartner, type PublicPartner } from '@/api/publicPartner';
import { ErrorState } from '@/components/ErrorState';
import { Photo } from '@/components/Photo';
import { ButtonLink } from '@/components/ui/Button';
import { usePrefs } from '@/lib/prefs';

const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';

export function PublicPartnerPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const partner = usePublicPartner(id);
  useEffect(() => { if (partner.data?.companyName) document.title = `${partner.data.companyName} — TravelAgency`; }, [partner.data?.companyName]);

  if (partner.isError) {
    return <section className="bg-lapis py-section text-on-lapis"><div className={`${container} flex flex-col items-start gap-4`}>
      {partner.error instanceof ApiError && partner.error.status === 404 ? <><h1 className="font-headline text-headline-lg uppercase">{t('publicPartner.notFound')}</h1><ButtonLink to="/tours">{t('publicPartner.toCatalog')}</ButtonLink></> : <ErrorState error={partner.error} onRetry={() => void partner.refetch()} />}
    </div></section>;
  }
  if (!partner.data) return <section className="bg-lapis py-section" aria-busy><div className={container}><div className="h-64 animate-pulse rounded-pill bg-white/10" /></div></section>;
  const data = partner.data;
  const about = language === 'tg' ? data.aboutTg || data.aboutRu : language === 'en' ? data.aboutEn || data.aboutRu : data.aboutRu;
  return <div className="bg-lapis py-section text-on-lapis"><div className={`${container} flex flex-col gap-10`}>
    <header className="flex items-center gap-6">
      <Photo src={data.avatarUrl} alt={data.companyName ?? ''} eager className="size-32 shrink-0 rounded-full" />
      <div className="min-w-0"><p className="font-label text-label-lg text-sky-light">{t(`publicPartner.type.${data.type}`)}</p><h1 className="break-words font-headline text-headline-lg uppercase">{data.companyName}</h1>{data.destinationName ? <p className="font-body text-body-lg text-sky-light">{data.destinationName}</p> : null}</div>
    </header>
    {about ? <section><h2 className="mb-3 font-headline text-headline-md uppercase">{t('publicPartner.about')}</h2><p className="max-w-prose whitespace-pre-line font-body text-body-lg">{about}</p></section> : null}
    <ObjectList title={t('publicPartner.tours')} items={data.tours ?? []} base="/tours" empty={t('publicPartner.noTours')} />
    <ObjectList title={t('publicPartner.stays')} items={data.guesthouses ?? []} base="/stays" empty={t('publicPartner.noStays')} />
  </div></div>;
}

function ObjectList({ title, items, base, empty }: { title: string; items: NonNullable<PublicPartner['tours']>; base: string; empty: string }) {
  return <section><h2 className="mb-5 font-headline text-headline-md uppercase">{title}</h2>
    {items.length ? <ul className="grid grid-cols-3 gap-5">{items.map((item) => <li key={item.id}><Link to={`${base}/${item.id}`} className="block overflow-hidden rounded-pill border border-white/20 bg-white/10 hover:border-sky-accent"><Photo src={item.imageUrl} alt={item.title ?? ''} className="h-44 w-full" /><span className="block p-4"><span className="block font-title text-title-md">{item.title}</span><span className="font-body text-body-sm text-sky-light">{item.destinationName}</span></span></Link></li>)}</ul> : <p className="font-body text-body-md text-sky-light">{empty}</p>}
  </section>;
}
