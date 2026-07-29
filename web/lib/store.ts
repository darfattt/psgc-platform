"use client";
/**
 * Zustand store: the shared world + UI slices.
 * World mutations go through dispatch() → lib/sim.ts reduce(); UI slices (draft,
 * board ink, selection) never touch world data — board ink is annotation, not data.
 */
import { create } from "zustand";
import { createWorld, reduce, type WorldAction } from "./sim";
import type { BoardTool, Shape, World, Zone } from "./types";

export interface Draft {
  p: number | null;
  z: Zone | null;
  a: string | null;
}

export type BoardSel = { type: "p"; id: number } | { type: "z"; id: Zone } | null;

interface Store {
  world: World;
  running: boolean;
  toastMsg: string | null;
  // collector UI
  draft: Draft;
  // board UI (ink — not part of the world)
  tool: BoardTool;
  color: string;
  shapes: Shape[];
  posOver: Record<number, [number, number]>;
  sel: BoardSel;
  heatOn: boolean;

  dispatch: (a: WorldAction) => void;
  setRunning: (r: boolean) => void;
  toast: (m: string) => void;
  clearToast: () => void;
  setDraft: (d: Partial<Draft>) => void;
  clearDraft: () => void;
  setTool: (t: BoardTool) => void;
  setColor: (c: string) => void;
  addShape: (s: Shape) => void;
  undoShape: () => void;
  clearBoard: () => void;
  setPosOver: (n: number, xy: [number, number]) => void;
  setSel: (s: BoardSel) => void;
  setHeat: (on: boolean) => void;
  resetWorld: () => void;
}

export const useStore = create<Store>((set, get) => ({
  world: createWorld(42),
  running: false,
  toastMsg: null,
  draft: { p: null, z: null, a: null },
  tool: "select",
  color: "#1151ff",
  shapes: [],
  posOver: {},
  sel: null,
  heatOn: true,

  dispatch: (a) => {
    try {
      set({ world: reduce(get().world, a) });
    } catch (e) {
      set({ toastMsg: e instanceof Error ? e.message : String(e) });
    }
  },
  setRunning: (running) => set({ running }),
  toast: (toastMsg) => set({ toastMsg }),
  clearToast: () => set({ toastMsg: null }),
  setDraft: (d) => set({ draft: { ...get().draft, ...d } }),
  clearDraft: () => set({ draft: { p: null, z: null, a: null } }),
  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  addShape: (s) => set({ shapes: [...get().shapes, s] }),
  undoShape: () => set({ shapes: get().shapes.slice(0, -1) }),
  clearBoard: () => set({ shapes: [], posOver: {} }),
  setPosOver: (n, xy) => set({ posOver: { ...get().posOver, [n]: xy } }),
  setSel: (sel) => set({ sel }),
  setHeat: (heatOn) => set({ heatOn }),
  resetWorld: () =>
    set({
      world: createWorld(42), running: false, draft: { p: null, z: null, a: null },
      shapes: [], posOver: {}, sel: null,
    }),
}));
