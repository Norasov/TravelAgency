import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Обёртка широких таблиц кабинетов: таблица прокручивается внутри своего блока, а не вся страница (ТЗ 1.2).
 * Блок получает фокус с клавиатуры, чтобы его можно было прокрутить стрелками.
 */
export function TableScroll({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn('relative max-w-full overflow-x-auto rounded-lg border border-dark-outline-variant', className)}
    >
      {children}
    </div>
  );
}
