import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type SavedKind = 'tours' | 'stays';
type Saved = { tours: string[]; stays: string[]; toggle: (type: SavedKind, id: string) => void };

function listingIds(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((id) => typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))]
    : [];
}

// Only public IDs are stored on this device. Prices and availability always come from the API.
export const useSaved = create<Saved>()(
  persist(
    (set) => ({
      tours: [],
      stays: [],
      toggle: (type, id) =>
        set((state) => ({
          [type]: state[type].includes(id) ? state[type].filter((item) => item !== id) : [id, ...state[type]],
        })),
    }),
    {
      name: 'travelagency.saved.v1',
      merge: (stored, current) => {
        const ids = stored as Partial<Saved> | null;
        return { ...current, tours: listingIds(ids?.tours), stays: listingIds(ids?.stays) };
      },
    },
  ),
);
