import { cn } from '@/lib/cn';

/** Заглушка той же формы, что карточка, пока данные грузятся (ТЗ 6.4). */
export function CardSkeleton({ photoClass = 'h-56' }: { photoClass?: string }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest" aria-hidden>
      <div className={cn('skeleton', photoClass)} />
      <div className="flex flex-col gap-3 p-5">
        <div className="skeleton h-6 w-4/5 rounded-sm" />
        <div className="skeleton h-4 w-3/5 rounded-sm" />
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-light-outline-variant p-5">
        <div className="skeleton h-5 w-28 rounded-sm" />
        <div className="skeleton h-6 w-24 rounded-full" />
      </div>
    </div>
  );
}
