/** Шаг «Бронь за три шага» (11.3): панель white/10, номер Unbounded ice-blue. */
export function StepCard({ number, title, text }: { number: number; title: string; text: string }) {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border border-white/20 bg-white/10 p-6">
      <span className="font-headline text-headline-lg text-ice-blue tabular-nums" aria-hidden>
        {number}
      </span>
      <h3 className="break-words font-title text-title-lg text-on-lapis">{title}</h3>
      <p className="font-body text-body-md text-light-on-primary-container">{text}</p>
    </li>
  );
}
