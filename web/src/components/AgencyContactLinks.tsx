import { Phone, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePublicSettings } from '@/api/settings';

/** Ссылки на агентство появляются только после публикации реальных контактов. */
export function AgencyContactLinks() {
  const { t } = useTranslation();
  const { data } = usePublicSettings();
  const phone = data?.phone?.replace(/[^\d+]/g, '');
  const whatsApp = data?.whatsApp?.replace(/\D/g, '');
  if (!phone && !whatsApp) return null;
  const link = 'flex min-h-11 items-center gap-2 rounded-field border border-dark-outline-variant px-4 font-label text-label-md hover:text-sky-accent';
  return (
    <nav className="flex flex-wrap gap-3" aria-label={t('publicInfo.contactsTitle')}>
      {phone ? <a className={link} href={`tel:${phone}`}><Phone className="size-4" aria-hidden />{t('publicInfo.call')}</a> : null}
      {whatsApp ? <a className={link} href={`https://wa.me/${whatsApp}`} target="_blank" rel="noreferrer noopener"><Send className="size-4" aria-hidden />{t('publicInfo.writeWhatsApp')}</a> : null}
    </nav>
  );
}
