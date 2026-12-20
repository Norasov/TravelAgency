import { Children, forwardRef, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fieldShellClass } from './Field';

export type Tone = 'dark' | 'light';

export function lightShellClass(className?: string) {
  return cn(
    'relative flex h-14 items-center gap-3 rounded-field border border-light-outline bg-white px-4 text-light-on-surface',
    'transition-[border-color,box-shadow] duration-state-change ease-state-change',
    'focus-within:border-lake focus-within:shadow-[inset_0_0_0_1px_#085256]', className,
  );
}

type Choice = { value: string; label: string; group?: string; disabled: boolean };
const textOf = (value: ReactNode): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : Array.isArray(value) ? value.map(textOf).join('') : '';

function readChoices(children: ReactNode, group?: string): Choice[] {
  const choices: Choice[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; label?: string; disabled?: boolean; children?: ReactNode }>(child)) return;
    if (child.type === 'optgroup') choices.push(...readChoices(child.props.children, child.props.label));
    if (child.type === 'option') choices.push({
      value: String(child.props.value ?? textOf(child.props.children)),
      label: child.props.label ?? textOf(child.props.children),
      group, disabled: Boolean(child.props.disabled),
    });
  });
  return choices;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  icon?: ReactNode;
  tone?: Tone;
  shellClassName?: string;
  compact?: boolean;
  displayValue?: ReactNode;
  popupMinWidth?: number;
}

/** Общий список с оформленным popup; скрытый native select хранит значение для форм. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, icon, tone = 'dark', className, shellClassName, compact = false, displayValue, popupMinWidth = 0,
    id, children, value, defaultValue, onChange, onBlur, disabled, ...rest }, ref,
) {
  const uid = useId();
  const triggerId = id ?? uid;
  const labelId = `${uid}-label`;
  const listId = `${uid}-list`;
  const light = tone === 'light';
  const choices = readChoices(children);
  const choiceCount = choices.length;
  const groupCount = new Set(choices.map((choice) => choice.group).filter(Boolean)).size;
  const nativeRef = useRef<HTMLSelectElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const search = useRef({ text: '', time: 0 });
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(String(defaultValue ?? choices[0]?.value ?? ''));
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 320, upwards: false });
  const selectedValue = value === undefined ? internalValue : String(value);
  const selected = choices.find((choice) => choice.value === selectedValue);

  const setNativeRef = useCallback((node: HTMLSelectElement | null) => {
    nativeRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);

  useLayoutEffect(() => {
    if (value === undefined && nativeRef.current && nativeRef.current.value !== internalValue) {
      setInternalValue(nativeRef.current.value);
    }
  }, [value, internalValue, choiceCount]);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom - 20;
    const above = rect.top - 20;
    const maxHeight = Math.min(320, Math.max(above, below));
    const expectedHeight = Math.min(maxHeight, choiceCount * 44 + groupCount * 26 + 12);
    const width = Math.min(window.innerWidth - 24, Math.max(rect.width, popupMinWidth));
    const upwards = below < expectedHeight && above > below;
    setPosition({
      top: upwards ? rect.top - 8 : rect.bottom + 8, upwards,
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), width, maxHeight,
    });
  }, [choiceCount, groupCount, popupMinWidth]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => { window.removeEventListener('resize', updatePosition); window.removeEventListener('scroll', updatePosition, true); };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node) && !popupRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  useEffect(() => {
    if (open) popupRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    if (disabled) return;
    const current = choices.findIndex((choice) => choice.value === selectedValue && !choice.disabled);
    setActive(current >= 0 ? current : Math.max(0, choices.findIndex((choice) => !choice.disabled)));
    setOpen(true);
  };

  const choose = (index: number) => {
    const choice = choices[index];
    const native = nativeRef.current;
    if (!choice || choice.disabled || !native) return;
    native.value = choice.value;
    setInternalValue(choice.value);
    onChange?.({ target: native, currentTarget: native } as ChangeEvent<HTMLSelectElement>);
    onBlur?.({ target: native, currentTarget: native } as FocusEvent<HTMLSelectElement>);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const move = (direction: number) => {
    let index = active;
    for (let count = 0; count < choices.length; count++) {
      index = (index + direction + choices.length) % choices.length;
      if (!choices[index].disabled) { setActive(index); return; }
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (open) move(event.key === 'ArrowDown' ? 1 : -1); else openList();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      if (!open) openList();
      const enabled = choices.map((choice, index) => choice.disabled ? -1 : index).filter((index) => index >= 0);
      setActive(event.key === 'Home' ? enabled[0] ?? 0 : enabled.at(-1) ?? 0);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) choose(active); else openList();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); setOpen(false);
    } else if (event.key === 'Tab' && open) {
      setOpen(false);
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const now = Date.now();
      search.current.text = now - search.current.time > 700 ? event.key.toLowerCase() : search.current.text + event.key.toLowerCase();
      search.current.time = now;
      const index = choices.findIndex((choice) => !choice.disabled && choice.label.toLowerCase().startsWith(search.current.text));
      if (index >= 0) { event.preventDefault(); if (!open) openList(); setActive(index); }
    }
  };

  return <div ref={wrapperRef} className={cn('min-w-0', className)}>
    {compact ? <span id={labelId} className="sr-only">{label}</span> : null}
    <button
      ref={triggerRef} type="button" id={triggerId} role="combobox" aria-labelledby={labelId}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open ? `${listId}-${active}` : undefined} aria-invalid={rest['aria-invalid']}
      disabled={disabled} onClick={() => open ? setOpen(false) : openList()} onKeyDown={onKeyDown}
      className={compact
        ? cn('flex h-10 min-w-0 items-center gap-2 rounded-field border border-white/25 bg-dark-surface-container px-3 text-on-lapis hover:border-ice-blue focus-visible:outline-2 focus-visible:outline-sky-accent', shellClassName)
        : cn(light ? lightShellClass(shellClassName) : fieldShellClass(false, shellClassName), 'w-full cursor-pointer text-left hover:border-ice-blue focus-visible:outline-2 focus-visible:outline-sky-accent')}
    >
      {icon && <span className={cn('flex shrink-0 [&_svg]:size-5', light ? 'text-lake' : 'text-ice-blue')}>{icon}</span>}
      <span className="flex min-w-0 flex-1 flex-col justify-center">
        {!compact ? <span id={labelId} className={cn('mb-1 font-label text-label-sm leading-none', light ? 'text-light-on-surface-variant' : 'text-sky-light')}>{label}</span> : null}
        <span className={cn('block truncate font-body', compact ? 'text-body-sm' : 'text-body-md', light ? 'text-light-on-surface' : 'text-on-lapis')}>{displayValue ?? selected?.label ?? ''}</span>
      </span>
      <ChevronDown className={cn('size-5 shrink-0 transition-transform', open && 'rotate-180', light ? 'text-light-on-surface-variant' : 'text-ice-blue')} aria-hidden />
    </button>
    <select {...rest} ref={setNativeRef} tabIndex={-1} aria-hidden="true" className="sr-only" disabled={disabled}
      value={value} defaultValue={defaultValue} onChange={(event) => { setInternalValue(event.target.value); onChange?.(event); }} onBlur={onBlur}>{children}</select>
    {open && createPortal(<div ref={popupRef} id={listId} role="listbox" aria-labelledby={labelId}
      className={cn('overflow-y-auto rounded-field border p-1.5 shadow-2xl', light ? 'border-light-outline bg-white text-light-on-surface' : 'border-ice-blue/50 bg-dark-surface-container-high text-on-lapis')}
      style={{ position: 'fixed', zIndex: 70, transform: position.upwards ? 'translateY(-100%)' : undefined, top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }}>
      {choices.map((choice, index) => <div key={`${choice.value}-${index}`}>
        {choice.group && (index === 0 || choices[index - 1].group !== choice.group) ? <div className={cn('px-3 pb-1 pt-2 font-label text-label-sm', light ? 'text-light-on-surface-variant' : 'text-ice-blue')}>{choice.group}</div> : null}
        <div id={`${listId}-${index}`} role="option" aria-selected={choice.value === selectedValue} aria-disabled={choice.disabled || undefined}
          data-value={choice.value} data-index={index} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => !choice.disabled && setActive(index)} onClick={() => choose(index)}
          className={cn('flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 font-body text-body-md',
            choice.disabled && 'cursor-not-allowed opacity-50', light ? (active === index ? 'bg-lake/10 text-lake' : 'hover:bg-lake/10') : (active === index ? 'bg-white/15 text-white' : 'hover:bg-white/10'),
            choice.value === selectedValue && (light ? 'font-semibold text-lake' : 'font-semibold text-sky-accent'))}>
          <span>{choice.label}</span>{choice.value === selectedValue ? <Check className="size-4 shrink-0" aria-hidden /> : null}
        </div>
      </div>)}
    </div>, document.body)}
  </div>;
});
