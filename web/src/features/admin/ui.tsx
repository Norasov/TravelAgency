import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

export function useTitle(key: string) {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${t(key)} — TravelAgency`;
  }, [t, key]);
}

/** Переключатель вида списка (заявки, одобренные…): выбор сохраняется в адресе страницы. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 self-start rounded-field border border-white/20 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('min-h-[44px] rounded-[10px] px-4 font-label text-label-md', value === o.value ? 'bg-sky-accent text-on-sky-accent' : 'hover:bg-white/10')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Метка состояния записи: «активен» — сплошная, «заблокирован» — пунктир, чтобы различалось не только цветом. */
export function StateTag({ tone, children }: { tone: 'ok' | 'wait' | 'off'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 font-label text-label-sm',
        tone === 'ok' && 'bg-success text-white',
        tone === 'wait' && 'border border-dashed border-ice-blue text-ice-blue',
        tone === 'off' && 'border border-white/40 text-dark-on-surface-variant',
      )}
    >
      {children}
    </span>
  );
}

/** Маленькая кнопка действия в строке таблицы. */
export function RowButton({ children, onClick, label }: { children: ReactNode; onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-field border border-white/20 px-3 font-label text-label-md hover:bg-white/10 [&_svg]:size-4"
    >
      {children}
    </button>
  );
}

/** Пары «подпись — значение» в окнах подтверждения. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-6 gap-y-2 font-body text-body-md [overflow-wrap:break-word]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-dark-on-surface-variant">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
