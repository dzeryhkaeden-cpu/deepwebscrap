import { create } from 'zustand';
import type { ToastVariant } from '@/components/molecules';

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  /** Durée d'auto-dismiss en ms ; 0 désactive la fermeture automatique. */
  duration: number;
}

export interface ToastInput {
  id?: string;
  variant?: ToastVariant;
  title: string;
  description?: string;
  duration?: number;
}

export interface ToastState {
  toasts: ToastMessage[];
  /** Nombre maximal de notifications conservées (les plus anciennes sortent). */
  maxVisible: number;
  pushToast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
  setMaxVisible: (max: number) => void;
}

let sequence = 0;

/** Réinitialise le compteur d'identifiants (tests déterministes). */
export function resetToastCounter(): void {
  sequence = 0;
}

const DEFAULT_DURATION = 5000;

/** File de notifications UI (aucun contenu métier, uniquement de l'affichage). */
export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  maxVisible: 4,

  pushToast: (input) => {
    const id = input.id ?? `toast-${(sequence += 1)}`;
    const toast: ToastMessage = {
      id,
      variant: input.variant ?? 'info',
      title: input.title,
      description: input.description,
      duration: input.duration ?? DEFAULT_DURATION,
    };

    set((state) => ({
      toasts: [...state.toasts.filter((entry) => entry.id !== id), toast].slice(
        -Math.max(1, state.maxVisible),
      ),
    }));

    return id;
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((entry) => entry.id !== id) })),

  clearToasts: () => set({ toasts: [] }),

  setMaxVisible: (max) =>
    set((state) => ({
      maxVisible: Math.max(1, max),
      toasts: state.toasts.slice(-Math.max(1, max)),
    })),
}));
