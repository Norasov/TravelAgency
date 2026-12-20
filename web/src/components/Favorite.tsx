import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSaved, type SavedKind } from '@/lib/saved';

export function Favorite({ type, id, title }: { type: SavedKind; id: string; title: string }) {
  const { t } = useTranslation();
  const saved = useSaved((s) => s[type].includes(id));
  const toggle = useSaved((s) => s.toggle);
  return (
    <button
      type="button"
      aria-label={t('lake.saved') + ' · ' + title}
      aria-pressed={saved}
      className="favorite relative z-10 grid size-11 shrink-0 place-items-center rounded-full border border-white/20 bg-lapis/80 text-white hover:text-sky-accent aria-pressed:text-sky-accent"
      onClick={() => toggle(type, id)}
    >
      <Heart size={21} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}
