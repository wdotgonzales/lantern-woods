"use client";
import { useRef, useState } from "react";
import { CloudLightning, CloudRain, Flame, Headphones, Moon, Music, Pause, Play, Save, Volume2, VolumeX, Waves, Wind, X } from "lucide-react";
import { LAYER_IDS, LayerId } from "@/lib/audioEngine";
import { EMPTY_MIX, LAYER_LABELS, Mix, SCENES, Scene } from "@/lib/config";

const ICONS: Record<LayerId, typeof Wind> = { rain: CloudRain, thunder: CloudLightning, wind: Wind, fire: Flame, creek: Waves, lofi: Music, beats: Headphones, dream: Moon };

type Props = {
  mix: Mix; onMix: (m: Mix) => void; playing: boolean; onPlay: () => void;
  volume: number; onVolume: (v: number) => void; muted: boolean; onMute: () => void;
  presets: Scene[]; onPresets: (p: Scene[]) => void;
};

export default function Mixer(p: Props) {
  const [name, setName] = useState("");
  const last = useRef<Partial<Record<LayerId, number>>>({});
  const apply = (mix: Mix) => { p.onMix({ ...EMPTY_MIX, ...mix }); if (!p.playing) p.onPlay(); };
  const toggleLayer = (id: LayerId) => {
    if (p.mix[id] > 0) { last.current[id] = p.mix[id]; p.onMix({ ...p.mix, [id]: 0 }); }
    else { p.onMix({ ...p.mix, [id]: last.current[id] || 50 }); if (!p.playing) p.onPlay(); }
  };
  const save = () => {
    const n = name.trim(); if (!n) return;
    p.onPresets([...p.presets, { id: `c-${Date.now()}`, name: n, mix: { ...p.mix } }]); setName("");
  };
  const chip = "rounded-full border border-fern/30 px-3 py-1.5 text-sm text-parchment/80 hover:border-fern hover:text-parchment";

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-sage p-4">
        <button onClick={p.onPlay} aria-label={p.playing ? "Pause soundscape" : "Play soundscape"}
          className="flex items-center gap-2 rounded-full bg-fern px-5 py-2.5 font-medium text-moss hover:brightness-110">
          {p.playing ? <Pause size={18} /> : <Play size={18} />}{p.playing ? "Pause sound" : "Play sound"}
        </button>
        <button onClick={p.onMute} aria-label={p.muted ? "Unmute" : "Mute"} aria-pressed={p.muted} className="text-parchment/70 hover:text-parchment">
          {p.muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        <input type="range" min={0} max={100} value={p.volume} onChange={(e) => p.onVolume(Number(e.target.value))}
          aria-label="Master volume" className="min-w-[140px] flex-1" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {SCENES.map((s) => <button key={s.id} className={chip} onClick={() => apply(s.mix)}>{s.name}</button>)}
        {p.presets.map((s) => (
          <span key={s.id} className={`${chip} flex items-center gap-2`}>
            <button onClick={() => apply(s.mix)}>{s.name}</button>
            <button onClick={() => p.onPresets(p.presets.filter((x) => x.id !== s.id))} aria-label={`Delete ${s.name}`}><X size={14} /></button>
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {LAYER_IDS.map((id) => {
          const Icon = ICONS[id]; const v = p.mix[id]; const on = v > 0;
          return (
            <div key={id} className={`rounded-2xl border p-4 transition-colors ${on ? "border-fern/60 bg-sage shadow-[0_0_24px_rgba(107,144,128,.15)]" : "border-transparent bg-sage/60"}`}>
              <div className="mb-3 flex items-center justify-between">
                <button onClick={() => toggleLayer(id)} aria-pressed={on} aria-label={`${on ? "Turn off" : "Turn on"} ${LAYER_LABELS[id]}`}
                  className={`rounded-full p-2 ${on ? "bg-fern text-moss" : "bg-moss text-parchment/60"}`}><Icon size={18} /></button>
                <span className="text-xs tabular-nums text-parchment/50">{v}%</span>
              </div>
              <div className="mb-2 text-sm">{LAYER_LABELS[id]}</div>
              <input type="range" min={0} max={100} value={v} aria-label={`${LAYER_LABELS[id]} volume`}
                onChange={(e) => { const n = Number(e.target.value); p.onMix({ ...p.mix, [id]: n }); if (n > 0 && !p.playing) p.onPlay(); }} />
            </div>
          );
        })}
      </div>

      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} maxLength={30}
          placeholder="Name this mix" className="flex-1 rounded-xl border border-fern/20 bg-sage px-4 py-2 placeholder:text-parchment/40 focus:border-fern focus:outline-none" />
        <button onClick={save} className={`${chip} flex items-center gap-2`}><Save size={16} />Save mix</button>
      </div>
    </section>
  );
}
