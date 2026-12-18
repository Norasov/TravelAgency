import { useEffect } from 'react';
import { Check } from 'lucide-react';
import { create } from 'zustand';

/** Короткое уведомление об успехе внизу экрана с текстом message из ответа (ТЗ 6.4). */
const useToastStore = create<{ text: string | null; id: number }>(() => ({ text: null, id: 0 }));

export const toast = (text: string) => useToastStore.setState((s) => ({ text, id: s.id + 1 }));

export function Toaster() {
  const { text, id } = useToastStore();
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(() => useToastStore.setState({ text: null }), 4000);
    return () => clearTimeout(timer);
  }, [text, id]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
      {text ? (
        <p
          key={id}
          className="flex items-center gap-3 rounded-field border border-sky-accent/60 bg-dark-surface-container-high px-5 py-3 font-label text-label-lg text-dark-on-surface shadow-lg"
        >
          <Check className="size-5 text-sky-accent" strokeWidth={2.5} aria-hidden />
          {text}
        </p>
      ) : null}
    </div>
  );
}
