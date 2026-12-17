import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary';
type Size = 'md' | 'lg';

/** Кнопки из 11.3: основная sky-accent, вторичная white/10 с рамкой white/20; высота 48 или 56 px, радиус 14 px. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-field font-label text-label-lg whitespace-nowrap',
    'transition-[opacity,background-color] duration-state-change ease-state-change',
    'disabled:cursor-not-allowed disabled:opacity-60',
    size === 'md' ? 'min-h-[48px] px-5 py-2' : 'h-14 px-6',
    variant === 'primary'
      ? 'bg-sky-accent text-on-sky-accent hover:opacity-90'
      : 'border border-white/20 bg-white/10 text-on-lapis hover:bg-white/15',
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
});

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  size?: Size;
}

export function ButtonLink({ variant = 'primary', size = 'md', className, ...rest }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, typeof className === 'string' ? className : undefined)} {...rest} />;
}
