import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Ссылка на координаты без внешнего SDK и передачи адреса дома. */
export function MapLink({ latitude, longitude }: { latitude?: number | null; longitude?: number | null }) {
  const { t } = useTranslation();
  if (latitude == null || longitude == null) return null;
  return <a href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-field border border-white/25 px-3 font-label text-label-md text-sky-accent hover:bg-white/10">
    <MapPin className="size-4" aria-hidden />{t('map.open')}
  </a>;
}
