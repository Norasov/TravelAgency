import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Общая «коробка» поля из 11.3: 56 px, радиус 14 px, white/10, рамка white/25, фокус — 2 px sky-accent и свечение. */
export function fieldShellClass(invalid?: boolean, className?: string) {
  return cn(
    'relative flex h-14 items-center gap-3 rounded-field border bg-white/10 px-4',
    'transition-[border-color,box-shadow] duration-state-change ease-state-change',
    // Вторая линия рамки — тенью, чтобы фокус не сдвигал содержимое на 1 px.
    'focus-within:border-sky-accent focus-within:shadow-[inset_0_0_0_1px_#38C6D9,0_0_16px_rgba(56,198,217,0.35)]',
    invalid ? 'border-ice-blue border-dashed' : 'border-white/25',
    className,
  );
}

export const inputClass =
  'w-full min-w-0 bg-transparent p-0 font-body text-body-md text-on-lapis placeholder:text-white/80 outline-none border-0 focus:outline-none';

/** Ошибка без красного (11.1, 11.3): иконка и текст под полем. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 font-body text-body-sm text-sky-light" role="alert">
      <Info className="mt-0.5 size-4 shrink-0 text-ice-blue" strokeWidth={2} aria-hidden />
      {message}
    </p>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: ReactNode;
  error?: string;
  shellClassName?: string;
}

/** Поле с подписью внутри над значением и иконкой ice-blue слева. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon, error, className, shellClassName, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  return (
    <div className={className}>
      <label htmlFor={inputId} className={fieldShellClass(Boolean(error), shellClassName)}>
        {icon && <span className="flex shrink-0 text-ice-blue [&_svg]:size-5">{icon}</span>}
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="mb-1 font-label text-label-sm leading-none text-sky-light">{label}</span>
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={inputClass}
            {...rest}
          />
        </span>
      </label>
      <FieldError id={errorId} message={error} />
    </div>
  );
});
