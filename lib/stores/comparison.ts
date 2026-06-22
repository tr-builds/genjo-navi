import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MAX_COMPARISON = 5;

type ComparisonState = {
  selectedIds: string[];
  hasHydrated: boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  setHydrated: (b: boolean) => void;
};

export const useComparisonStore = create<ComparisonState>()(
  persist(
    (set) => ({
      selectedIds: [],
      hasHydrated: false,
      toggle: (id) =>
        set((state) => {
          if (state.selectedIds.includes(id)) {
            return { selectedIds: state.selectedIds.filter((s) => s !== id) };
          }
          if (state.selectedIds.length >= MAX_COMPARISON) {
            return state;
          }
          return { selectedIds: [...state.selectedIds, id] };
        }),
      remove: (id) =>
        set((state) => ({
          selectedIds: state.selectedIds.filter((s) => s !== id),
        })),
      clear: () => set({ selectedIds: [] }),
      setHydrated: (b) => set({ hasHydrated: b }),
    }),
    {
      name: "genjo-navi:comparison",
      partialize: (state) => ({ selectedIds: state.selectedIds }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);

export const useSelectedIds = () =>
  useComparisonStore((s) => s.selectedIds);

export const useIsSelected = (id: string) =>
  useComparisonStore((s) => s.selectedIds.includes(id));

export const useSelectedCount = () =>
  useComparisonStore((s) => s.selectedIds.length);

export const useCanAddMore = () =>
  useComparisonStore((s) => s.selectedIds.length < MAX_COMPARISON);
