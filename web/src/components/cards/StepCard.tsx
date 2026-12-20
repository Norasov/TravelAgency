import { Compass, Banknote, ShieldCheck } from 'lucide-react';

export function StepCard({ number, title, text }: { number: number; title: string; text: string }) {
  const Icon = [Compass, Banknote, ShieldCheck][number - 1] ?? Compass;
  return (
    <li>
      <Icon size={27} strokeWidth={2.25} aria-hidden />
      <h3>{title}</h3>
      <p>{text}</p>
    </li>
  );
}
