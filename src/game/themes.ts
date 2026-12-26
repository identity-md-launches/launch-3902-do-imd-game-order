import type { ThemeId } from "./types";
export interface Sky { top: string; low: string; sun: string; power: number; fill: string; ground: string; fillPower: number }
export interface Theme {
  grass: string[]; patch: string[]; sand: string; rock: string[]; high: string; road: string; seabed: string; water: string;
  leaves: string[]; pine: string[]; bare: string; stone: string[]; tuft: string[]; bloom: string[];
  mix: { round: number; pine: number; bare: number };
  /** Sky from full night (first) to full day (last). */
  sky: Sky[];
}
const night: Sky = { top: "#15122f", low: "#4a3568", sun: "#8f8fe0", power: 1.0, fill: "#7a78c8", ground: "#3a2a4a", fillPower: 1.5 };
export const themes: Record<ThemeId, Theme> = {
  heather: {
    grass: ["#94a04a", "#a3a850", "#8a9a4e"], patch: ["#b0689a", "#a35a90", "#bd7aa6"], sand: "#ecca94", rock: ["#85707e", "#957f8a"], high: "#c4b0b8", road: "#dcb37a", seabed: "#79bfae", water: "#2a97a0",
    leaves: ["#e0702c", "#efa03c", "#c44a30"], pine: ["#3f7a62", "#4f8a60"], bare: "#8a6a5a", stone: ["#a0909c", "#8f8090"], tuft: ["#c9b45a", "#b0689a", "#7f9446"], bloom: ["#f7e6c4", "#ffb0d0", "#ffd84a"],
    mix: { round: 0.62, pine: 0.3, bare: 0.08 },
    sky: [night, { top: "#4a3a80", low: "#f07a72", sun: "#ff8a5a", power: 2.2, fill: "#b08ac0", ground: "#6a4a5a", fillPower: 1.5 }, { top: "#5a90cc", low: "#ffc684", sun: "#ffc27a", power: 3.0, fill: "#c8c8e0", ground: "#8a7058", fillPower: 1.5 }, { top: "#4fb0dc", low: "#fce9c4", sun: "#fff0cf", power: 3.1, fill: "#d4e8f4", ground: "#9a8a60", fillPower: 1.6 }],
  },
  frost: {
    grass: ["#e6eef6", "#dbe7f2", "#eef4f9"], patch: ["#b8d2e4", "#a8c6dc", "#c6dcea"], sand: "#b9b4bc", rock: ["#6a7c98", "#7d90aa"], high: "#ffffff", road: "#a8a0b4", seabed: "#6ea6bc", water: "#2c73a4",
    leaves: ["#e8f2f8", "#b8dce0", "#f4c8d4"], pine: ["#2f7478", "#3c8684", "#26606c"], bare: "#6a5a72", stone: ["#8fa4bc", "#7a8ea8"], tuft: ["#9ac0d4", "#d8e8f2", "#7ab0b8"], bloom: ["#e8425a", "#9ff5ff", "#ffffff"],
    mix: { round: 0.12, pine: 0.76, bare: 0.12 },
    sky: [night, { top: "#44468e", low: "#e88aa8", sun: "#ff9a9a", power: 2.0, fill: "#a8a0d8", ground: "#6a6a90", fillPower: 1.4 }, { top: "#6a9ad4", low: "#ffd4c4", sun: "#ffd2a8", power: 2.4, fill: "#c0d0ec", ground: "#8a90b0", fillPower: 1.3 }, { top: "#5aa8e0", low: "#e4f3fa", sun: "#fff4e0", power: 2.4, fill: "#d0e4f8", ground: "#94a4bc", fillPower: 1.35 }],
  },
  ember: {
    grass: ["#7a5a54", "#86625a", "#6e524e"], patch: ["#b0503a", "#a04634", "#c4643e"], sand: "#5a4a54", rock: ["#4a3c4a", "#564656"], high: "#7a6470", road: "#cf9f74", seabed: "#3f7f86", water: "#1f8890",
    leaves: ["#e8482f", "#f58a34", "#c03048"], pine: ["#5a4a5e", "#4c4056"], bare: "#3c2c36", stone: ["#5e4c5a", "#4a3a48"], tuft: ["#f0a040", "#d8603a", "#8a7058"], bloom: ["#ffd84a", "#ff7a3c", "#ffb0a0"],
    mix: { round: 0.5, pine: 0.15, bare: 0.35 },
    sky: [night, { top: "#4a2a5a", low: "#f0583c", sun: "#ff6a3c", power: 2.4, fill: "#b880a0", ground: "#7a3a3a", fillPower: 1.7 }, { top: "#7a78a8", low: "#ffae78", sun: "#ffb070", power: 3.2, fill: "#d8c0c8", ground: "#9a6a50", fillPower: 1.8 }, { top: "#6aa8c4", low: "#fbdcb4", sun: "#ffe8c4", power: 3.4, fill: "#e0dce0", ground: "#a88060", fillPower: 1.9 }],
  },
};
