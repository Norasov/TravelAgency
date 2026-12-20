import { useState } from 'react';
import { Mountain } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * Фото с ленивой загрузкой (ТЗ 7.1). Если фото нет или оно не открылось, на его месте —
 * спокойная заглушка в цветах полосы, а не «битая картинка».
 * sizes — ширина фото на странице для srcset загруженных фото; по умолчанию — карточка в сетке.
 */
export function Photo({ src, alt, className, eager, sizes = '30vw' }: { src?: string | null; alt: string; className?: string; eager?: boolean; sizes?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className={cn('flex items-center justify-center bg-gradient-to-br from-lake to-lapis', className)}>
        <Mountain className="size-12 text-ice-blue/60" strokeWidth={1.5} aria-hidden />
      </div>
    );
  }
  // Б-1: у загруженного фото рядом лежат варианты -400 и -800.
  const up = /^(\/uploads\/[0-9a-f]{32}-)1600\.webp$/.exec(src)?.[1];
  const srcSet = up && `${up}400.webp 400w,${up}800.webp 800w,${src} 1600w`;
  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={up && sizes}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
    />
  );
}
