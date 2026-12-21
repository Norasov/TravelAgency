import { Select } from '@/components/ui/Select';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

// Some descriptions are plain text. Only split explicitly numbered daily sections.
export function Itinerary({ text }: { text: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const headings = [...text.matchAll(/^(?:День|Day|Рӯзи?)\s+(\d{1,2})(?=\s|[.:—–-]|$)/gimu)];
  const body = 'max-w-prose whitespace-pre-line break-words font-body text-body-lg text-sky-light';
  if (headings.length < 2 || headings.some((h, i) => Number(h[1]) !== i + 1)) return <p className={body}>{text}</p>;
  const day = Math.min(index, headings.length - 1);
  const start = Math.max(0, Math.min(day - 2, headings.length - 5));
  const intro = text.slice(0, headings[0]!.index).trim();
  return (
    <>
      {intro && <p className={body}>{intro}</p>}
      <div role="group" aria-label={t('lake.program')} className="flex flex-wrap items-center gap-2">
        {headings.slice(start, start + 5).map((h, i) => (
          <button
            key={h[1]}
            type="button"
            aria-pressed={start + i === day}
            onClick={() => setIndex(start + i)}
            className="rounded-full bg-white/10 px-4 py-2 aria-pressed:bg-sky-accent aria-pressed:text-on-sky-accent"
          >
            {t('lake.day')} {h[1]}
          </button>
        ))}
        {headings.length > 5 && (
          <Select compact className="ml-auto w-48" label={t('lake.program')} value={String(day)} onChange={event => setIndex(Number(event.target.value))}>
            {headings.map((heading, i) => (
              <option key={i} value={String(i)}>{t('lake.day')} {heading[1]}</option>
            ))}
          </Select>
        )}
      </div>
      <div aria-live="polite" className="day-description">
        <p key={day} className={'lake-switch ' + body}>
          {text.slice(headings[day]!.index, headings[day + 1]?.index)}
        </p>
      </div>
    </>
  );
}
