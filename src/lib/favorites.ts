import { create } from "zustand";
import { persist } from "zustand/middleware";

// Products a visitor marked with the heart; kept on this device only.
type FavState = { ids: string[]; toggle: (id: string) => void };

export const useFavorites = create<FavState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id] })),
    }),
    { name: "fpi-favorites" },
  ),
);
