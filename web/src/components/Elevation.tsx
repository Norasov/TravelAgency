import { Mountain } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';

export function Elevation({ meters, badge = false }: { meters: number; badge?: boolean }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const hint = t('map.elevation');
  const value = t('profile.meters', { value: formatNumber(meters, language) });
  return (
    <span className={badge ? 'elevation elevation-badge' : 'elevation'} title={badge ? undefined : hint}>
      <Mountain size={16} aria-hidden />
      {value}
      {badge && <span className="elevation-hint" aria-hidden>{hint}</span>}
      <span className="sr-only"> — {hint}</span>
    </span>
  );
}
