import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';

const images = ['Dushanbe', '8', 'Landscape', 'Ak-Baital'];
const POINTS = [
  { key: 'dushanbe', meters: 800 },
  { key: 'khorog', meters: 2200 },
  { key: 'murghab', meters: 3650 },
  { key: 'akBaital', meters: 4655 },
] as const;

export function AltitudeProfile() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [stop, setStop] = useState(1);
  return (
    <section aria-labelledby="altitude-title" className="pamir">
      <div className="mb-5 flex items-center justify-between">
        <h2 id="altitude-title" className="font-headline text-headline-sm">
          {t('profile.title')}
        </h2>
        <span>{t('profile.route')}</span>
      </div>
      <div className="pamir-stop" aria-live="polite">
        <img key={stop} src={`/lake/${images[stop]}.webp`} alt="" loading="lazy" />
        <div key={POINTS[stop]!.key}>
          <strong>{t(`profile.${POINTS[stop]!.key}`)}</strong>
          <p>{t(`lake.stops.${stop}`)}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-4">
        {POINTS.map((p, i) => (
          <button key={p.key} type="button" aria-pressed={i === stop} onClick={() => setStop(i)}>
            <b>
              {t(`profile.${p.key}`)} {i === stop && '✓'}
            </b>
            <span>{t('profile.meters', { value: formatNumber(p.meters, language) })}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
