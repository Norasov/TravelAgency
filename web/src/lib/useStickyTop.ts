import { useEffect, useState } from 'react';

/**
 * Отступ для position: sticky. Если блок ниже окна, он прилипает нижним краем, а не верхним:
 * иначе кнопка внизу высокого блока (например, «Забронировать») не видна, пока не докрутишь до конца страницы.
 * Возвращает callback-ref (блок может появиться позже, после загрузки данных) и значение top.
 */
export function useStickyTop<T extends HTMLElement>(preferred = 96, gap = 24) {
  const [el, setEl] = useState<T | null>(null);
  const [top, setTop] = useState(preferred);
  useEffect(() => {
    if (!el) return;
    const measure = () => setTop(Math.min(preferred, window.innerHeight - el.offsetHeight - gap));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [el, preferred, gap]);
  return [setEl, top] as const;
}
