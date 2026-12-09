import { create } from 'zustand';
import { createId } from '@jiemu/core';

export type ToastTone = 'default' | 'success' | 'error';
export type LeftPanelTab = 'path' | 'layers' | 'mindmaps';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface UIState {
  framesOpen: boolean;
  inspectorOpen: boolean;
  shortcutsOpen: boolean;
  panelTab: LeftPanelTab;
  toasts: Toast[];
  toggleFrames: () => void;
  toggleInspector: () => void;
  setFramesOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setPanelTab: (tab: LeftPanelTab) => void;
  pushToast: (toast: Omit<Toast, 'id'> & { duration?: number }) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  framesOpen: true,
  inspectorOpen: true,
  shortcutsOpen: false,
  panelTab: 'path',
  toasts: [],

  toggleFrames: () => set((state) => ({ framesOpen: !state.framesOpen })),
  toggleInspector: () => set((state) => ({ inspectorOpen: !state.inspectorOpen })),
  setFramesOpen: (framesOpen) => set({ framesOpen }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  setPanelTab: (panelTab) => set({ panelTab }),

  pushToast: (toast) => {
    const id = createId('toast');
    set((state) => ({
      toasts: [...state.toasts, { id, title: toast.title, description: toast.description, tone: toast.tone }].slice(-3),
    }));
    window.setTimeout(() => get().dismissToast(id), toast.duration ?? 4200);
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
}));
