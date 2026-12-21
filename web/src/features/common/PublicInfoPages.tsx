import { useEffect } from 'react';
import { Clock3, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePublicSettings } from '@/api/settings';
import { ErrorState } from '@/components/ErrorState';
import { buttonClass } from '@/components/ui/Button';

const wrap = 'mx-auto w-full max-w-7xl px-6 py-section xl:px-12';
const panel = 'rounded-pill border border-white/20 bg-white/10 p-6';

export function AboutPage() {
  const { t } = useTranslation();
  const settings = usePublicSettings();
  useEffect(() => { document.title = `${t('publicInfo.aboutTitle')} — TravelAgency`; }, [t]);
  const contact = settings.data;
  const phone = contact?.phone?.replace(/[^\d+]/g, '');
  const whatsApp = contact?.whatsApp?.replace(/\D/g, '');
  const telegram = contact?.telegram?.replace(/^@/, '');
  const telegramName = telegram && /^[A-Za-z0-9_]{5,32}$/.test(telegram) ? telegram : null;

  return (
    <div className="about-story">
      <div className="story-cover">
        <p className="font-label text-label-lg uppercase tracking-widest text-sky-accent">TravelAgency · Тоҷикистон</p>
        <h1 className="mt-4 font-headline text-headline-lg uppercase">{t('publicInfo.aboutTitle')}</h1>
        <p className="mt-5 font-body text-body-lg text-ice-blue">{t('publicInfo.aboutLead')}</p>
      </div>
      <div className="story-grid">
        <section className="story-local" aria-labelledby="about-travel">
          <img src="/lake/5.webp" loading="lazy" alt="" />
          <div>
          <h2 id="about-travel" className="font-headline text-headline-md uppercase">{t('publicInfo.travelTitle')}</h2>
          <p className="mt-4 font-body text-body-lg text-ice-blue">{t('publicInfo.travelText')}</p>
          <Link to="/tours" className={buttonClass('primary', 'md', 'mt-6')}>{t('publicInfo.viewTours')}</Link>
          </div>
        </section>
        <section className="story-terms">
          <div>
            <h2>{t('publicInfo.termsTitle')}</h2>
            <p>{t('publicInfo.bookingText')}</p>
            <p>{t('publicInfo.cancelText')}</p>
            <Link className="text-sky-accent underline underline-offset-4" to="/terms">{t('publicInfo.cancelTitle')}</Link>
          </div>
          <img src="/lake/6.webp" loading="lazy" alt="" />
        </section>
        <section className="story-contact" aria-labelledby="about-contacts">
          <h2 id="about-contacts" className="font-headline text-headline-md uppercase">{t('publicInfo.contactsTitle')}</h2>
          {settings.isError ? <ErrorState error={settings.error} onRetry={() => void settings.refetch()} /> : null}
          {settings.isPending ? <p className="mt-4 text-ice-blue" aria-busy>{t('publicInfo.loading')}</p> : null}
          {contact ? (
            <div className="mt-5 flex flex-col gap-4 font-body text-body-lg text-ice-blue">
              {contact.address ? <p className="flex items-start gap-3"><MapPin className="mt-1 size-5 shrink-0" aria-hidden />{contact.address}</p> : null}
              {contact.workingHours ? <p className="flex items-start gap-3"><Clock3 className="mt-1 size-5 shrink-0" aria-hidden />{contact.workingHours}</p> : null}
              {phone ? <a className="flex min-h-11 items-center gap-3 underline underline-offset-4" href={`tel:${phone}`}><Phone className="size-5" aria-hidden />{contact.phone}</a> : null}
              {contact.email ? <a className="flex min-h-11 items-center gap-3 underline underline-offset-4" href={`mailto:${contact.email}`}><Mail className="size-5" aria-hidden />{contact.email}</a> : null}
              {whatsApp ? <a className="flex min-h-11 items-center gap-3 underline underline-offset-4" href={`https://wa.me/${whatsApp}`} target="_blank" rel="noreferrer noopener"><Send className="size-5" aria-hidden />WhatsApp</a> : null}
              {telegramName ? <a className="flex min-h-11 items-center gap-3 underline underline-offset-4" href={`https://t.me/${telegramName}`} target="_blank" rel="noreferrer noopener"><Send className="size-5" aria-hidden />Telegram</a> : null}
              {!contact.address && !contact.workingHours && !phone && !contact.email && !whatsApp && !telegramName ? <p>{t('publicInfo.contactsPending')}</p> : null}
            </div>
          ) : null}
        </section>
      </div>
      <a className="mt-6 inline-flex py-3 text-body-sm text-ice-blue underline underline-offset-4 hover:text-sky-accent" href="/lake/credits.txt" target="_blank" rel="noreferrer">
        {t('lake.photos')}
      </a>
    </div>
  );
}

export function TermsPage() {
  const { t } = useTranslation();
  useEffect(() => { document.title = `${t('publicInfo.termsTitle')} — TravelAgency`; }, [t]);
  return (
    <div className={wrap}>
      <div className="max-w-3xl">
        <p className="font-label text-label-lg uppercase tracking-widest text-sky-accent">TravelAgency</p>
        <h1 className="mt-4 font-headline text-headline-lg uppercase">{t('publicInfo.termsTitle')}</h1>
        <p className="mt-5 font-body text-body-lg text-ice-blue">{t('publicInfo.termsLead')}</p>
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className={panel}>
          <h2 className="font-headline text-headline-md uppercase">{t('publicInfo.bookingTitle')}</h2>
          <p className="mt-4 font-body text-body-lg text-ice-blue">{t('publicInfo.bookingText')}</p>
        </section>
        <section className={panel}>
          <h2 className="font-headline text-headline-md uppercase">{t('publicInfo.cancelTitle')}</h2>
          <p className="mt-4 font-body text-body-lg text-ice-blue">{t('publicInfo.cancelText')}</p>
        </section>
      </div>
      <p className="mt-8 font-body text-body-lg text-ice-blue">{t('publicInfo.helpText')} <Link to="/about" className="underline underline-offset-4 hover:text-sky-accent">{t('publicInfo.contactsTitle')}</Link>.</p>
    </div>
  );
}
