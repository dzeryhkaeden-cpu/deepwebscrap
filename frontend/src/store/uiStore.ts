import { create } from 'zustand';

export interface UiState {
  /** Navigation latérale repliée (icônes seules). */
  sidebarCollapsed: boolean;
  /** Palette de commandes ouverte (raccourci Ctrl+K). */
  paletteOpen: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setPaletteOpen: (open: boolean) => void;
  togglePalette: () => void;
  closePalette: () => void;
}

/** État purement visuel partagé entre les organismes (aucune donnée métier). */
export const useUiStore = create<UiState>()((set) => ({
  sidebarCollapsed: false,
  paletteOpen: false,
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  togglePalette: () => set((state) => ({ paletteOpen: !state.paletteOpen })),
  closePalette: () => set({ paletteOpen: false }),
}));
