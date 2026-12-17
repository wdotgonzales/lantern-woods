"use client";
import { useState } from "react";
import { Leaf, Pause, Play, RotateCcw, Settings2 } from "lucide-react";
import { Durations, MODES, Mode, Sync } from "@/lib/config";

type Props = {
  mode: Mode; onMode: (m: Mode) => void; remainingText: string; progress: number;
  running: boolean; onToggle: () => void; onReset: () => void;
  task: string; onTask: (t: string) => void; sessionsToday: number;
  durations: Durations; onDuration: (m: Mode, mins: number) => void;
  sync: Sync; onSync: (s: Sync) => void;
};
const R = 128, C = 2 * Math.PI * R;

export default function TimerPanel(p: Props) {
  const [open, setOpen] = useState(false);
  const slots = Math.max(4, Math.ceil(Math.max(p.sessionsToday, 1) / 4) * 4);
  const toggles: [keyof Sync, string][] = [
    ["autoPlay", "Start the soundscape when a focus session starts"],
    ["soften", "Lower the volume during breaks"],
    ["lightBreaks", "Switch to light rain during breaks"],
  ];
  return (
    <section className="flex flex-col items-center gap-7">
      <h1 className="font-display text-xl tracking-wide text-fern">Lantern Woods</h1>

      <div role="tablist" className="flex gap-1 rounded-full bg-sage p-1">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={p.mode === m.id} onClick={() => p.onMode(m.id)}
            className={`rounded-full px-4 py-1.5 text-sm transition-colors ${p.mode === m.id ? "bg-fern text-moss" : "text-parchment/70 hover:text-parchment"}`}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="relative h-[280px] w-[280px]">
        <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="140" cy="140" r={R} fill="none" stroke="#1a221d" strokeWidth="6" />
          <circle cx="140" cy="140" r={R} fill="none" stroke="#6b9080" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, Math.max(0, p.progress)))}
            style={{ transition: "stroke-dashoffset .3s linear", filter: p.running ? "drop-shadow(0 0 8px rgba(107,144,128,.7))" : "none" }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-6xl tabular-nums" aria-live="off">{p.remainingText}</span>
          <span className="mt-1 text-sm text-parchment/60">{p.running ? "In session" : "Ready"}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={p.onReset} aria-label="Reset timer" className="rounded-full bg-sage p-3 text-parchment/70 hover:text-parchment"><RotateCcw size={18} /></button>
        <button onClick={p.onToggle} className="flex items-center gap-2 rounded-full bg-fern px-8 py-3 font-medium text-moss hover:brightness-110">
          {p.running ? <Pause size={18} /> : <Play size={18} />}{p.running ? "Pause" : "Start"}
        </button>
        <button onClick={() => setOpen(!open)} aria-label="Timer settings" aria-expanded={open}
          className="rounded-full bg-sage p-3 text-parchment/70 hover:text-parchment"><Settings2 size={18} /></button>
      </div>

      <input value={p.task} onChange={(e) => p.onTask(e.target.value)} placeholder="What are you working on?" maxLength={80}
        className="w-full max-w-sm rounded-xl border border-fern/20 bg-sage px-4 py-2.5 text-center placeholder:text-parchment/40 focus:border-fern focus:outline-none" />

      <div className="flex flex-col items-center gap-1" aria-label={`${p.sessionsToday} focus sessions completed today`}>
        <div className="flex gap-2">
          {Array.from({ length: slots }, (_, i) => (
            <Leaf key={i} size={18} className={i < p.sessionsToday ? "text-fern drop-shadow-[0_0_6px_rgba(107,144,128,.9)]" : "text-parchment/20"} fill={i < p.sessionsToday ? "currentColor" : "none"} />
          ))}
        </div>
        <span className="text-xs text-parchment/50">{p.sessionsToday} focus {p.sessionsToday === 1 ? "session" : "sessions"} today</span>
      </div>

      {open && (
        <div className="w-full max-w-sm space-y-4 rounded-2xl bg-sage p-5">
          <div className="grid grid-cols-3 gap-3">
            {MODES.map((m) => (
              <label key={m.id} className="flex flex-col gap-1 text-xs text-parchment/60">{m.label} (min)
                <input type="number" min={1} max={120} value={p.durations[m.id]}
                  onChange={(e) => p.onDuration(m.id, Math.min(120, Math.max(1, Number(e.target.value) || 1)))}
                  className="rounded-lg border border-fern/20 bg-moss px-2 py-1.5 text-base text-parchment" />
              </label>
            ))}
          </div>
          {toggles.map(([k, label]) => (
            <label key={k} className="flex items-center gap-3 text-sm">
              <input type="checkbox" checked={p.sync[k]} onChange={(e) => p.onSync({ ...p.sync, [k]: e.target.checked })} className="h-4 w-4 accent-fern" />
              {label}
            </label>
          ))}
          <p className="text-xs text-parchment/40">Space starts or pauses the timer. M mutes the sound.</p>
        </div>
      )}
    </section>
  );
}
