import { createContext, forwardRef, useCallback, useContext, useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useBlocker, useSearchParams } from 'react-router';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Field, FieldError, fieldShellClass } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { isPhotoUrl, PHOTO_ACCEPT, photoFileError } from '@/lib/photo';
import { uploadPhoto } from '@/api/uploads';

/** Общие детали панели менеджера: тёмные поверхности dark-*, таблицы на #0E2238 с разделителями #2C4259 (ТЗ 11.4). */

export function PageHead({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-headline text-headline-md uppercase">{title}</h1>
        {lead ? <p className="font-body text-body-md text-dark-on-surface-variant">{lead}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

export const panel = 'flex flex-col gap-4 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6';

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn(panel, className)} aria-label={title}>
      {title || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title ? <h2 className="font-title text-title-lg">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export const table = 'w-full border-collapse bg-dark-surface-container-low font-body text-body-md';
export const th = 'border-b border-dark-outline-variant px-4 py-3 text-left font-label text-label-md font-normal text-dark-on-surface-variant whitespace-nowrap';
export const td = 'border-b border-dark-outline-variant px-4 py-3 align-middle';
export const rowHover = 'cursor-pointer transition-colors duration-state-change hover:bg-dark-surface-container';

/** Заголовок колонки с сортировкой: aria-sort говорит программе чтения, как отсортировано. */
export function SortTh({ label, field, sortBy, desc, onSort, className }: { label: string; field: string; sortBy?: string; desc?: boolean; onSort: (field: string, desc: boolean) => void; className?: string }) {
  const active = sortBy === field;
  const Icon = active ? (desc ? ArrowDown : ArrowUp) : ArrowUpDown;
  return (
    <th scope="col" className={cn(th, className)} aria-sort={active ? (desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1.5 hover:text-sky-accent" onClick={() => onSort(field, active ? !desc : true)}>
        {label}
        <Icon className={cn('size-4', !active && 'opacity-50')} aria-hidden />
      </button>
    </th>
  );
}

/** Строки-заглушки той же формы, пока список грузится (ТЗ 6.4). */
export function SkeletonRows({ cols, rows = 6 }: { cols: number; rows?: number }) {
  return Array.from({ length: rows }, (_, i) => (
    <tr key={i} aria-hidden>
      {Array.from({ length: cols }, (_, j) => (
        <td key={j} className={td}>
          <span className="block h-4 animate-pulse rounded bg-dark-surface-container-high" />
        </td>
      ))}
    </tr>
  ));
}

/** «/» ставит курсор в поиск (ТЗ 3.2), если человек сейчас не печатает в другом поле. */
export function useSlashFocus(ref: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== '/' || target.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ref]);
}

export interface DialogHandle {
  open: () => void;
  close: () => void;
}

/** Окно по центру с затемнением (ТЗ 3.1); Esc закрывает его — это умеет сам <dialog>. */
export const Dialog = forwardRef<DialogHandle, { title: string; children: ReactNode; wide?: boolean; inline?: boolean; onClose?: () => void }>(function Dialog(
  { title, children, wide, inline, onClose },
  handle,
) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useImperativeHandle(handle, () => ({ open: () => inline ? ref.current?.show() : ref.current?.showModal(), close: () => ref.current?.close() }), [inline]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-inline={inline || undefined}
      onKeyDown={(event) => {
        if (inline && event.key === 'Escape' && !event.defaultPrevented) ref.current?.close();
      }}
      onClose={onClose}
      className={cn(
        'm-auto max-h-[calc(100vh-48px)] rounded-pill border border-dark-outline-variant bg-dark-surface-container-high p-0 text-dark-on-surface backdrop:bg-black/60',
        wide ? 'w-[min(840px,calc(100vw-48px))]' : 'w-[min(600px,calc(100vw-48px))]',
      )}
    >
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-headline text-headline-sm uppercase">{title}</h2>
          <button type="button" aria-label={t('staff.close')} className="flex size-11 shrink-0 items-center justify-center rounded-field hover:bg-white/10" onClick={() => ref.current?.close()}>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
});

export function TextArea({ label, value, onChange, error, rows = 3, maxLength = 1000, required, id }: { label: string; value: string; onChange: (v: string) => void; error?: string; rows?: number; maxLength?: number; required?: boolean; id: string }) {
  return (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className="font-label text-label-md text-dark-on-surface-variant">{label}</span>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={maxLength}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(fieldShellClass(Boolean(error), 'h-auto py-3'), 'w-full resize-y font-body text-body-md text-on-lapis outline-none')}
      />
      <FieldError id={`${id}-error`} message={error} />
    </label>
  );
}

/** Ошибка записи: текст сервера и список errors, при сбое сети — общий текст (ТЗ 6.3). */
export function SaveError({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  const known = error instanceof ApiError && !error.isNetwork && error.status < 500 ? error : null;
  return (
    <div role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
      <p>{known ? known.message : t(error instanceof ApiError && error.isNetwork ? 'errors.network' : 'errors.generic')}</p>
      {known?.errors.length ? (
        <ul className="mt-1 list-disc pl-5">
          {known.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Пустой список объясняет, что делать (ТЗ 6.4). */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-dark-outline-variant p-8 text-center font-body text-body-lg text-dark-on-surface-variant">{children}</p>;
}

/** Фильтры, сортировка и страница — в адресе (ТЗ 3.2): «Назад» возвращает к тому же списку. Любое изменение фильтра сбрасывает страницу. */
export function useUrlState() {
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) ?? undefined;
  const set = (patch: Record<string, string | number | boolean | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!('page' in patch)) next.delete('page');
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '' || v === false) next.delete(k);
          else next.set(k, String(v));
        }
        return next;
      },
      { replace: true },
    );
  return { params, get, set, page: Math.max(1, Number(params.get('page')) || 1) };
}

/** Несохранённые формы страницы: пока хоть одна открыта, уход на другую бронь спрашивает подтверждение (чек-лист 10.3). */
const DirtyContext = createContext<(key: string, dirty: boolean) => void>(() => undefined);
const SavedNavigationContext = createContext<() => void>(() => undefined);

export const useAllowSavedNavigation = () => useContext(SavedNavigationContext);

export function useReportDirty(key: string, dirty: boolean) {
  const report = useContext(DirtyContext);
  useEffect(() => {
    report(key, dirty);
    return () => report(key, false);
  }, [report, key, dirty]);
}

export function LeaveGuard({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [dirty, setDirty] = useState<Set<string>>(() => new Set());
  const savedNavigation = useRef(false);
  const allowSavedNavigation = useCallback(() => { savedNavigation.current = true; }, []);
  const report = useCallback((key: string, value: boolean) => {
    setDirty((prev) => {
      if (prev.has(key) === value) return prev;
      const next = new Set(prev);
      if (value) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !savedNavigation.current && dirty.size > 0 && currentLocation.pathname !== nextLocation.pathname);
  const dialog = useRef<DialogHandle>(null);
  useEffect(() => {
    if (blocker.state === 'blocked') dialog.current?.open();
  }, [blocker.state]);
  return (
    <DirtyContext.Provider value={report}>
      <SavedNavigationContext.Provider value={allowSavedNavigation}>
        {children}
      </SavedNavigationContext.Provider>
      <Dialog ref={dialog} title={t('staff.leaveTitle')} onClose={() => blocker.state === 'blocked' && blocker.reset()}>
        <p className="font-body text-body-lg text-dark-on-surface-variant">{t('staff.leaveText')}</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t('staff.stay')}
          </Button>
          <Button
            onClick={() => {
              setDirty(new Set());
              if (blocker.state === 'blocked') blocker.proceed();
              dialog.current?.close();
            }}
          >
            {t('staff.leave')}
          </Button>
        </div>
      </Dialog>
    </DirtyContext.Provider>
  );
}

/** Счётчик рабочего стола: число крупно, нажатие открывает отфильтрованный список. */
export function Counter({ to, icon, label, value, note, links }: { to: string; icon: ReactNode; label: string; value?: number; note?: string; links?: { to: string; label: string }[] }) {
  const content = <>
    {icon}
    <span className="font-label text-label-lg text-dark-on-surface-variant">{label}</span>
    {value === undefined ? (
      <span className="h-10 w-16 animate-pulse rounded bg-dark-surface-container-high" aria-busy />
    ) : (
      <span className="font-headline text-headline-md tabular-nums" data-testid="counter">{value}</span>
    )}
    {note ? <span className="font-body text-body-sm tabular-nums text-dark-on-surface-variant">{note}</span> : null}
  </>;
  const shell = "flex h-full flex-col gap-3 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-5 transition-colors duration-state-change hover:border-sky-accent/60 hover:bg-dark-surface-container [&_svg]:size-6 [&_svg]:text-sky-accent";
  return (
    <li>
      {links ? (
        <div className={shell}>
          {content}
          <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1">
            {links.map((link) => <Link key={link.to} to={link.to} className="font-label text-label-sm text-sky-accent hover:underline">{link.label}</Link>)}
          </div>
        </div>
      ) : <Link to={to} className={shell}>{content}</Link>}
    </li>
  );
}

export type TextLang = 'ru' | 'en' | 'tg';

/** Вкладки языка текста RU / EN / TJ в редакторах тура и дома. */
export function LangTabs({ value, onChange }: { value: TextLang; onChange: (v: TextLang) => void }) {
  const { t } = useTranslation();
  return (
    <div role="tablist" aria-label={t('staff.tours.language')} className="flex gap-1 self-start rounded-field border border-white/20 p-1">
      {(['ru', 'en', 'tg'] as const).map((code) => (
        <button
          key={code}
          type="button"
          role="tab"
          aria-selected={value === code}
          onClick={() => onChange(code)}
          className={cn('min-h-[44px] rounded-[10px] px-4 font-label text-label-md', value === code ? 'bg-sky-accent text-on-sky-accent' : 'hover:bg-white/10')}
        >
          {code === 'tg' ? 'TJ' : code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/**
 * Фото с компьютера (Б-1) или по ссылке, с превью. Файл проверяется до отправки; сервер сам уменьшает его до WebP.
 * Битая ссылка не показывает значок сломанной картинки.
 */
export function PhotoField({ value, onChange, error, label }: { value: string; onChange: (v: string) => void; error?: string; label?: string }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const pick = async (file?: File) => {
    if (!file) return;
    const bad = photoFileError(file);
    if (bad) return setState({ busy: false, error: t(bad === 'size' ? 'staff.photo.tooBig' : 'staff.photo.badType') });
    setState({ busy: true });
    try {
      onChange((await uploadPhoto(file)).url);
      setState({ busy: false });
    } catch (e) {
      setState({ busy: false, error: e instanceof ApiError && !e.isNetwork ? e.message : t('staff.photo.failed') });
    }
  };
  const shown = state.error ?? error;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_200px] items-start gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" disabled={state.busy} aria-busy={state.busy || undefined} onClick={() => input.current?.click()}>
            {state.busy ? t('staff.photo.uploading') : t('staff.photo.upload')}
          </Button>
          <input
            ref={input}
            type="file"
            accept={PHOTO_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <span className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.photo.hint')}</span>
        </div>
        <Field label={label ?? t('staff.tours.imageUrl')} placeholder="https://" maxLength={500} value={value} onChange={(e) => onChange(e.target.value)} error={shown} />
      </div>
      <div className="aspect-[4/3] overflow-hidden rounded-field border border-dark-outline-variant bg-dark-surface-container">
        {value && !shown ? <img src={value} alt="" className="size-full object-cover" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} onLoad={(e) => (e.currentTarget.style.visibility = 'visible')} /> : null}
      </div>
    </div>
  );
}

const GALLERY_MAX = 12;

/** Б-2: галерея — несколько фото по порядку, первое главное (оно на карточке). Загрузка сразу нескольких файлов или ссылка. */
export function GalleryField({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState('');
  const errorId = useId();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const full = value.length >= GALLERY_MAX;
  const add = (urls: string[]) => onChange([...value, ...urls.filter((u) => !value.includes(u))].slice(0, GALLERY_MAX));
  const move = (i: number, to: number) => {
    const next = [...value];
    next.splice(to, 0, ...next.splice(i, 1));
    onChange(next);
  };
  const pick = async (files: File[]) => {
    const room = files.slice(0, GALLERY_MAX - value.length);
    const bad = room.map(photoFileError).find(Boolean);
    if (bad) return setState({ busy: false, error: t(bad === 'size' ? 'staff.photo.tooBig' : 'staff.photo.badType') });
    setState({ busy: true });
    const uploaded: string[] = [];
    try {
      for (const file of room) uploaded.push((await uploadPhoto(file)).url);
      setState({ busy: false, error: files.length > room.length ? t('staff.photo.full', { count: GALLERY_MAX }) : undefined });
    } catch (e) {
      setState({ busy: false, error: e instanceof ApiError && !e.isNetwork ? e.message : t('staff.photo.failed') });
    }
    add(uploaded);
  };
  const linkError = link.trim() && !isPhotoUrl(link.trim()) ? t('staff.tours.urlError') : undefined;
  return (
    <div className="flex flex-col gap-3">
      {value.length ? (
        <ul className="grid grid-cols-4 gap-3 xl:grid-cols-6">
          {value.map((src, i) => (
            <li key={src} className="relative overflow-hidden rounded-field border border-dark-outline-variant bg-dark-surface-container">
              <img src={src} alt={t('staff.photo.n', { n: i + 1 })} className="aspect-[4/3] w-full object-cover" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
              {i === 0 ? <span className="absolute left-2 top-2 rounded-full bg-ice-blue px-2 py-0.5 font-body text-label-sm text-on-ice-blue">{t('staff.photo.main')}</span> : null}
              <div className="flex justify-between bg-dark-surface-container-high px-1 py-1">
                <button type="button" className="rounded p-1 hover:bg-dark-surface-container disabled:opacity-30" disabled={i === 0} aria-label={t('staff.photo.earlier', { n: i + 1 })} onClick={() => move(i, i - 1)}>
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                <button type="button" className="rounded p-1 hover:bg-dark-surface-container disabled:opacity-30" disabled={i === value.length - 1} aria-label={t('staff.photo.later', { n: i + 1 })} onClick={() => move(i, i + 1)}>
                  <ArrowRight className="size-4" aria-hidden />
                </button>
                <button type="button" className="rounded p-1 hover:bg-dark-surface-container" aria-label={t('staff.photo.remove', { n: i + 1 })} onClick={() => onChange(value.filter((_, j) => j !== i))}>
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" disabled={state.busy || full} aria-busy={state.busy || undefined} onClick={() => input.current?.click()}>
          {state.busy ? t('staff.photo.uploading') : t('staff.photo.upload')}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept={PHOTO_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void pick([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        <span className="font-body text-body-sm text-dark-on-surface-variant">{full ? t('staff.photo.full', { count: GALLERY_MAX }) : t('staff.photo.galleryHint', { count: GALLERY_MAX })}</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <Field label={t('staff.tours.imageUrl')} placeholder="https://" maxLength={500} value={link} disabled={full} onChange={(e) => setLink(e.target.value)} error={linkError} />
        <Button
          type="button"
          variant="secondary"
          className="mt-7"
          disabled={!link.trim() || Boolean(linkError) || full}
          onClick={() => {
            add([link.trim()]);
            setLink('');
          }}
        >
          {t('staff.photo.add')}
        </Button>
      </div>
      <FieldError id={errorId} message={state.error ?? error} />
    </div>
  );
}

export { isPhotoUrl } from '@/lib/photo';
