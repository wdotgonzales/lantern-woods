import { LayerId } from "./audioEngine";

export type Mode = "focus" | "short" | "long";
export type Mix = Record<LayerId, number>;
export type Durations = Record<Mode, number>; // minutes
export type Sync = { autoPlay: boolean; soften: boolean; lightBreaks: boolean };
export type Scene = { id: string; name: string; mix: Mix };

export const MODES: { id: Mode; label: string }[] = [
  { id: "focus", label: "Focus" }, { id: "short", label: "Short break" }, { id: "long", label: "Long break" },
];
export const DEFAULT_DURATIONS: Durations = { focus: 25, short: 5, long: 15 };
export const DEFAULT_SYNC: Sync = { autoPlay: true, soften: true, lightBreaks: false };

const mix = (p: Partial<Mix>): Mix => ({ rain: 0, thunder: 0, wind: 0, fire: 0, creek: 0, lofi: 0, beats: 0, dream: 0, ...p });
export const EMPTY_MIX = mix({});
export const LIGHT_BREAK = mix({ rain: 35, creek: 15 });
export const SCENES: Scene[] = [
  { id: "cabin", name: "Rainy Cabin", mix: mix({ rain: 70, thunder: 30, fire: 45, lofi: 25 }) },
  { id: "forest", name: "Deep Forest", mix: mix({ wind: 55, creek: 45, rain: 15 }) },
  { id: "campfire", name: "Midnight Campfire", mix: mix({ fire: 75, wind: 20, lofi: 30 }) },
  { id: "lofi-chill", name: "Lofi Chill", mix: mix({ beats: 65, rain: 15, lofi: 20 }) },
  { id: "lofi-sleep", name: "Lofi Sleep", mix: mix({ dream: 70, rain: 25, wind: 10 }) },
  { id: "silence", name: "Reset / Silence", mix: EMPTY_MIX },
];
export const LAYER_LABELS: Record<LayerId, string> = {
  rain: "Light rain", thunder: "Distant thunder", wind: "Forest wind", fire: "Campfire", creek: "Flowing creek", lofi: "Lo-fi pad & vinyl", beats: "Lofi beats", dream: "Lofi sleep music",
};
