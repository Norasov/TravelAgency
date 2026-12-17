import { useState } from 'react';
import { Mountain } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Фото с ленивой загрузкой (ТЗ 7.1). Если фото нет или оно не открылось, на его месте —
 * спокойная заглушка в цветах полосы, а не «битая картинка».
 */
export function Photo({ src, alt, className, eager }: { src?: string | null; alt: string; className?: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className={cn('flex items-center justify-center bg-gradient-to-br from-lake to-lapis', className)}>
        <Mountain className="size-12 text-ice-blue/60" strokeWidth={1.5} aria-hidden />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  );
}
