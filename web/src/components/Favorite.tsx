import { lazy, Suspense } from 'react';
import { useMe } from '@/api/auth';
import type { SavedKind } from '@/lib/saved';

const SavedHeart = lazy(() => import('./SavedHeart'));

export function Favorite(props: { type: SavedKind; id: string; title: string }) {
  const user = useMe().data;
  if (!user?.id) return null;
  return (
    <Suspense fallback={null}>
      <SavedHeart {...props} />
    </Suspense>
  );
}
