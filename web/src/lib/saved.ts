import { createStore, useStore, type StoreApi } from 'zustand';
import { useMe } from '@/api/auth';
import { persist } from 'zustand/middleware';

export type SavedKind = 'tours' | 'stays';
type Saved = { tours: string[]; stays: string[]; toggle: (type: SavedKind, id: string) => void };

function listingIds(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((id) => typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))]
    : [];
}

// Only public IDs are stored on this device. Prices and availability always come from the API.
function createSaved(userId: string) {
  return createStore<Saved>()(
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
        name: 'travelagency.saved.v2.' + userId,
        merge: (stored, current) => {
          const ids = stored as Partial<Saved> | null;
          return { ...current, tours: listingIds(ids?.tours), stays: listingIds(ids?.stays) };
        },
      },
    ),
  );
}

// The legacy browser-wide list has no owner. Never assign it to whoever signs in first.
const stores = new Map<string, StoreApi<Saved>>();
const empty = createStore<Saved>(() => ({ tours: [], stays: [], toggle: () => {} }));

export function useSaved() {
  const id = useMe().data?.id;
  let store = id ? stores.get(id) : empty;
  if (id && !store) {
    store = createSaved(id);
    stores.set(id, store);
  }
  return useStore(store ?? empty);
}
