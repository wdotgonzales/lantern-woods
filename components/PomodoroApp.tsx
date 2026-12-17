"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { engine } from "@/lib/audioEngine";
import {
  DEFAULT_DURATIONS, DEFAULT_SYNC, EMPTY_MIX, LIGHT_BREAK, MODES, Durations, Mix, Mode, Scene, Sync,
} from "@/lib/config";
import TimerPanel from "./TimerPanel";
import Mixer from "./Mixer";

const KEY = "lantern-woods:v1";
const today = () => new Date().toLocaleDateString("en-CA");
const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export default function PomodoroApp() {
  const [ready, setReady] = useState(false);
  const [durations, setDurations] = useState<Durations>(DEFAULT_DURATIONS);
  const [mode, setMode] = useState<Mode>("focus");
  const [remaining, setRemaining] = useState(DEFAULT_DURATIONS.focus * 60000);
  const [running, setRunning] = useState(false);
  const [mix, setMix] = useState<Mix>(EMPTY_MIX);
  const [volume, setVolume] = useState(70);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [presets, setPresets] = useState<Scene[]>([]);
  const [sessions, setSessions] = useState<Record<string, number>>({});
  const [sync, setSync] = useState<Sync>(DEFAULT_SYNC);
  const [task, setTask] = useState("");
  const endAt = useRef(0);
  const focusMix = useRef<Mix | null>(null);

  // Load once on the client (avoids SSR/hydration mismatch).
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (s.durations) { setDurations({ ...DEFAULT_DURATIONS, ...s.durations }); setRemaining((s.durations.focus ?? 25) * 60000); }
      if (s.mix) setMix({ ...EMPTY_MIX, ...s.mix });
      if (typeof s.volume === "number") setVolume(s.volume);
      if (typeof s.muted === "boolean") setMuted(s.muted);
      if (Array.isArray(s.presets)) setPresets(s.presets);
      if (s.sessions) setSessions(s.sessions);
      if (s.sync) setSync({ ...DEFAULT_SYNC, ...s.sync });
      if (typeof s.task === "string") setTask(s.task);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify({ durations, mix, volume, muted, presets, sessions, sync, task })); } catch {}
  }, [ready, durations, mix, volume, muted, presets, sessions, sync, task]);

  // Push audio state to the engine.
  useEffect(() => { engine.setLevels(mix); }, [mix]);
  useEffect(() => { engine.setMaster(volume, muted); }, [volume, muted]);

  const play = useCallback(async () => {
    try { await engine.play(); setPlaying(true); } catch { setPlaying(false); }
  }, []);
  const pause = useCallback(() => { engine.pause(); setPlaying(false); }, []);

  // Phase-based audio behavior (softer or lighter sound during breaks).
  useEffect(() => {
    if (!ready) return;
    engine.setDuck(mode !== "focus" && sync.soften);
    if (!sync.lightBreaks) return;
    if (mode !== "focus") { if (!focusMix.current) focusMix.current = mix; setMix(LIGHT_BREAK); }
    else if (focusMix.current) { setMix(focusMix.current); focusMix.current = null; }
  }, [mode, ready, sync.soften, sync.lightBreaks]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drift-proof timer: always derive the time left from a target timestamp.
  const completeRef = useRef(() => {});
  completeRef.current = () => {
    setRunning(false);
    engine.chime();
    let next: Mode = "focus";
    if (mode === "focus") {
      const n = (sessions[today()] || 0) + 1;
      setSessions({ ...sessions, [today()]: n });
      next = n % 4 === 0 ? "long" : "short";
    }
    setMode(next); setRemaining(durations[next] * 60000);
  };
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = endAt.current - Date.now();
      if (left <= 0) completeRef.current(); else setRemaining(left);
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  const toggle = () => {
    if (running) { setRunning(false); return; }
    endAt.current = Date.now() + remaining;
    setRunning(true);
    if (mode === "focus" && sync.autoPlay && !playing) play();
  };
  const reset = () => { setRunning(false); setRemaining(durations[mode] * 60000); };
  const changeMode = (m: Mode) => { setRunning(false); setMode(m); setRemaining(durations[m] * 60000); };
  const changeDuration = (m: Mode, mins: number) => {
    const d = { ...durations, [m]: mins }; setDurations(d);
    if (m === mode && !running) setRemaining(mins * 60000);
  };

  // Title + shortcuts.
  useEffect(() => {
    if (ready) document.title = `${fmt(remaining)} • ${MODES.find((m) => m.id === mode)!.label}`;
  }, [ready, remaining, mode]);
  const actions = useRef({ toggle, mute: () => {} });
  actions.current = { toggle, mute: () => setMuted((m) => !m) };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || e.metaKey || e.ctrlKey) return;
      if (e.code === "Space") { e.preventDefault(); actions.current.toggle(); }
      else if (e.key.toLowerCase() === "m") actions.current.mute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const total = durations[mode] * 60000;
  return (
    <>
      <div className="glow" data-level={running && mode === "focus" ? "focus" : playing ? "audio" : "idle"} />
      <main className="mx-auto flex max-w-4xl flex-col gap-10 px-5 py-10 sm:py-14">
        <TimerPanel
          mode={mode} onMode={changeMode} remainingText={fmt(remaining)} progress={1 - remaining / total}
          running={running} onToggle={toggle} onReset={reset}
          task={task} onTask={setTask} sessionsToday={sessions[today()] || 0}
          durations={durations} onDuration={changeDuration} sync={sync} onSync={setSync}
        />
        <Mixer
          mix={mix} onMix={setMix} playing={playing} onPlay={playing ? pause : play}
          volume={volume} onVolume={setVolume} muted={muted} onMute={() => setMuted(!muted)}
          presets={presets} onPresets={setPresets}
        />
      </main>
    </>
  );
}
