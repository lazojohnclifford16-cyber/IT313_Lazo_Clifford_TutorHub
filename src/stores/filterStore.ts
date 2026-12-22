import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AllCategory } from '../types';

interface FilterState {
  search: string;
  category: AllCategory;
  setSearch: (search: string) => void;
  setCategory: (category: AllCategory) => void;
  reset: () => void;
}

/**
 * Search and category filter for the Sessions screen.
 * The chosen category is saved with AsyncStorage so it is restored on the next launch.
 */
export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      search: '',
      category: 'All',
      setSearch: (search) => set({ search }),
      setCategory: (category) => set({ category }),
      reset: () => set({ search: '', category: 'All' }),
    }),
    {
      name: 'tutorhub:filters',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ category: state.category }),
    },
  ),
);
