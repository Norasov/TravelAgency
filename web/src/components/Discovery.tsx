import { type ReactNode, useState } from 'react';
import { NavLink } from 'react-router';
import { SlidersHorizontal, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type Props = {
  choices: { id?: string | null; name?: string | null }[];
  selected?: string;
  onSelect: (value?: string) => void;
  sort: string;
  sorts: readonly { value: string; key: string }[];
  onSort: (value: string) => void;
  children: ReactNode;
};
export function Discovery({ choices, selected, onSelect, sort, sorts, onSort, children }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const current = choices.find((d) => d.id === selected)?.name ?? '';
  const [typed, setTyped] = useState<string | null>(null);
  const [miss, setMiss] = useState(false);
  function search(value: string) {
    setSuggest(false);
    const q = value.trim().toLowerCase();
    const match = choices.find((d) => d.name?.toLowerCase() === q) ?? choices.find((d) => d.name?.toLowerCase().includes(q));
    setMiss(Boolean(q && !match));
    if (q && !match) return;
    onSelect(q ? (match?.id ?? undefined) : undefined);
    setTyped(null);
  }
  return (
    <>
      <nav className="discovery-links">
        {['tours', 'weekend', 'stays'].map((s) => (
          <NavLink key={s} to={'/' + s} end>
            {t('nav.' + s)}
          </NavLink>
        ))}
      </nav>
      <div className="discovery">
        <form
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setSuggest(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setSuggest(false);
            }
          }}
          onSubmit={(e) => {
            e.preventDefault();
            search(typed ?? current);
          }}
        >
          <input
            type="search"
            autoComplete="off"
            onFocus={() => setSuggest(true)}
            placeholder={t('catalog.destination')}
            aria-label={t('search.where')}
            value={typed ?? current}
            onChange={(e) => {
              const v = e.target.value;
              setTyped(v);
              setMiss(false);
              setSuggest(true);
              if (!v) search(v);
            }}
          />
          {suggest && typed && (
            <div className="place-hints">
              {choices
                .filter((d) => d.name?.toLowerCase().includes(typed.toLowerCase()))
                .slice(0, 6)
                .map((d) => (
                  <button key={d.id} type="button" onClick={() => search(d.name ?? '')}>
                    {d.name}
                  </button>
                ))}
            </div>
          )}
          <button aria-label={t('search.submit')}>
            <Search size={18} />
          </button>
        </form>
        <button type="button" aria-expanded={open} aria-controls="filter-box" onClick={() => setOpen(!open)}>
          <SlidersHorizontal size={18} />
          {t('catalog.filters')}
        </button>
        <div role="group" aria-label={t('catalog.sort')}>
          {sorts.map((s) => (
            <button key={s.value} aria-pressed={s.value === sort} onClick={() => onSort(s.value)}>
              {t(s.key)}
            </button>
          ))}
        </div>
      </div>
      {miss && <p role="alert">{t('errors.notFound')}</p>}
      <div id="filter-box" hidden={!open}>
        {children}
      </div>
    </>
  );
}
