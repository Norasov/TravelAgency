import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';

export const triggerClass = cn(
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-field whitespace-nowrap xl:px-4',
  'border border-white/20 bg-white/10 text-on-lapis hover:bg-white/15',
  'transition-colors duration-state-change ease-state-change data-[state=open]:bg-white/15',
);

const contentClass = cn(
  'z-50 min-w-[220px] rounded-field border border-white/20 bg-dark-surface-container-high p-1.5 text-on-lapis shadow-lg',
  'origin-[var(--radix-popover-content-transform-origin)]',
  'data-[state=open]:animate-[menu-in_240ms_cubic-bezier(0.2,0,0,1)] data-[state=closed]:animate-[menu-out_160ms_cubic-bezier(0.3,0,1,1)]',
);

export const itemClass = cn(
  'flex min-h-[44px] w-full cursor-pointer select-none items-center gap-3 rounded-sm px-3 text-left outline-none',
  'font-label text-label-md transition-colors duration-state-change',
  'hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-2 focus-visible:outline-sky-accent',
);

const ITEMS = '[role^="menuitem"]';

/**
 * Меню на Radix Popover (он уже нужен строке поиска), а не на DropdownMenu: так главная грузит на ~7 КБ меньше (ТЗ 8.2).
 * Поведение как у меню: роли menu / menuitem / menuitemradio, стрелки, Home и End, Esc закрывает и возвращает фокус на кнопку.
 */
export function PopoverMenu({
  label,
  trigger,
  triggerLabel,
  width,
  children,
}: {
  /** Подпись меню для чтения с экрана. */
  label: string;
  trigger: ReactNode;
  triggerLabel: string;
  width?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const items = () => [...(listRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
  const onKeyDown = (e: KeyboardEvent) => {
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === 'ArrowDown' ? all[(i + 1) % all.length] : e.key === 'ArrowUp' ? all[(i - 1 + all.length) % all.length] : e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : null;
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={triggerClass} aria-label={triggerLabel} aria-haspopup="menu">
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={cn(contentClass, width)}
          sideOffset={8}
          align="end"
          collisionPadding={16}
          onOpenAutoFocus={(e) => {
            // Фокус — на выбранный пункт, иначе на первый.
            e.preventDefault();
            const all = items();
            (all.find((el) => el.getAttribute('aria-checked') === 'true') ?? all[0])?.focus();
          }}
        >
          <div ref={listRef} role="menu" aria-label={label} onKeyDown={onKeyDown}>
            {children(() => setOpen(false))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function MenuHeading({ children }: { children: ReactNode }) {
  return <div className="px-3 pb-1 pt-2 font-label text-label-sm text-sky-light">{children}</div>;
}

export function MenuSeparator() {
  return <div role="separator" className="my-1.5 h-px bg-white/15" />;
}

/** Пункт выбора одного из вариантов (язык, валюта). */
export function MenuRadio({ checked, onSelect, lang, children }: { checked: boolean; onSelect: () => void; lang?: string; children: ReactNode }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} tabIndex={-1} lang={lang} onClick={onSelect} className={itemClass}>
      {children}
      <Check className={cn('ml-auto size-[18px] shrink-0 text-sky-accent', !checked && 'invisible')} strokeWidth={2} aria-hidden />
    </button>
  );
}

/** Пункт-действие: ссылка или кнопка. */
export function MenuItem({ to, onSelect, icon, children }: { to?: string; onSelect: () => void; icon?: ReactNode; children: ReactNode }) {
  const body = (
    <>
      {icon ? <span className="flex text-ice-blue [&_svg]:size-[18px]">{icon}</span> : null}
      {children}
    </>
  );
  return to ? (
    <Link to={to} role="menuitem" tabIndex={-1} onClick={onSelect} className={itemClass}>
      {body}
    </Link>
  ) : (
    <button type="button" role="menuitem" tabIndex={-1} onClick={onSelect} className={itemClass}>
      {body}
    </button>
  );
}
