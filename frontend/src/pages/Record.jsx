import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { api, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft, Circle, Square, Camera, RefreshCw, UploadCloud, Trash2, Mic, MicOff, Music, X,
} from "lucide-react";
import { toast } from "sonner";

const OUTRO_MS = 3000;
const DURATION_OPTIONS = [5, 8, 15, 30];

function createDefaultBeat(ctx, durationSec) {
  // Synth upbeat loop: kick + hi-hat + bass + lead arpeggio (royalty-free by design)
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const buffer = ctx.createBuffer(2, len, sr);
  const bpm = 124;
  const beatLen = 60 / bpm;
  const bassNotes = [146.83, 146.83, 110.0, 130.81]; // D3, D3, A2, C3
  const arpNotes = [293.66, 369.99, 440.0, 587.33]; // D4, F#4, A4, D5
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const beatIdx = Math.floor(t / beatLen);
      const bp = (t / beatLen) % 1;
      let s = 0;
      // Kick (every beat)
      if (bp < 0.15) {
        s += Math.sin(2 * Math.PI * 55 * bp * 50) * Math.exp(-bp * 22) * 0.55;
      }
      // Hi-hat on the 'and' of each beat
      if (bp > 0.48 && bp < 0.6) {
        s += (Math.random() - 0.5) * Math.exp(-(bp - 0.5) * 80) * 0.18;
      }
      // Bass
      const bf = bassNotes[beatIdx % 4];
      s += Math.sin(2 * Math.PI * bf * t) * Math.exp(-bp * 1.6) * 0.22;
      // Lead arpeggio (16th notes)
      const aIdx = Math.floor(t * 4) % 4;
      const af = arpNotes[aIdx];
      const ap = (t * 4) % 1;
      s += Math.sin(2 * Math.PI * af * t) * Math.exp(-ap * 5) * 0.12;
      data[i] = Math.max(-0.9, Math.min(0.9, s));
    }
  }
  return buffer;
}

function pickMime() {
  const c = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  for (const m of c) if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m;
  return "";
}
const fmt = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;

export default function Record() {
  const { id } = useParams();
  const navigate = useNavigate();
  const liveRef = useRef(null);
  const previewRef = useRef(null);
  const canvasRef = useRef(null);
  const camStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const musicBufferRef = useRef(null);
  const musicSrcRef = useRef(null);
  const musicGainRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const rafRef = useRef(null);
  const timerRef = useRef(null);
  const stopAtRef = useRef(null);

  const [event, setEvent] = useState(null);
  const [permError, setPermError] = useState("");
  const [facing, setFacing] = useState("environment");
  const [audio, setAudio] = useState(false);
  const [status, setStatus] = useState("idle");
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState(null);
  const [title, setTitle] = useState("");
  const [musicName, setMusicName] = useState("");
  const [musicVol, setMusicVol] = useState(0.5);
  const [duration, setDuration] = useState(8); // seconds, total inc outro
  const [is360, setIs360] = useState(false);
  const [frameUrl, setFrameUrl] = useState("");
  const frameImgRef = useRef(null);

  const onPickFrame = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type !== "image/png") { toast.error("Apenas PNG é permitido"); return; }
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { frameImgRef.current = img; setFrameUrl(url); toast.success("Moldura carregada"); };
    img.src = url;
  };
  const clearFrame = () => { frameImgRef.current = null; if (frameUrl) URL.revokeObjectURL(frameUrl); setFrameUrl(""); };

  const saveDefaults = async () => {
    try {
      await api.put(`/events/${id}`, {
        rec_audio_default: audio,
        rec_music_volume: musicVol,
      });
      toast.success("Configurações salvas neste evento");
    } catch { toast.error("Falha ao salvar"); }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/events/${id}`);
        setEvent(data);
        if (typeof data.rec_audio_default === "boolean") setAudio(data.rec_audio_default);
        if (typeof data.rec_music_volume === "number") setMusicVol(data.rec_music_volume);
      } catch {
        toast.error("Evento não encontrado");
        navigate("/events");
      }
    })();
  }, [id, navigate]);

  const startCamera = async (f = facing, a = audio) => {
    setPermError("");
    try {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: f }, width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: a,
      });
      camStreamRef.current = stream;
      if (liveRef.current) {
        liveRef.current.srcObject = stream;
        liveRef.current.muted = true;
        await liveRef.current.play().catch(() => {});
      }
    } catch (err) {
      console.error(err);
      setPermError("Permissão negada ou câmera indisponível.");
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      cancelAnimationFrame(rafRef.current);
      clearInterval(timerRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  const switchCamera = async () => {
    const n = facing === "user" ? "environment" : "user";
    setFacing(n);
    await startCamera(n, audio);
  };
  const toggleAudio = async () => {
    const n = !audio;
    setAudio(n);
    await startCamera(facing, n);
  };

  const onPickMusic = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const ctx = audioCtxRef.current || new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = ctx;
      const buf = await f.arrayBuffer();
      musicBufferRef.current = await ctx.decodeAudioData(buf);
      setMusicName(f.name);
      toast.success(`Música carregada: ${f.name}`);
    } catch (err) {
      console.error(err);
      toast.error("Falha ao carregar áudio");
    }
  };
  const clearMusic = () => {
    musicBufferRef.current = null;
    setMusicName("");
  };

  const drawLowerThird = (ctx, w, h, t, remaining) => {
    // Show during last OUTRO_MS, fade in over 400ms
    if (remaining > OUTRO_MS) return;
    const p = Math.min(1, (OUTRO_MS - remaining) / 400);
    const barH = Math.round(h * 0.18);
    const y = h - barH;
    ctx.save();
    ctx.globalAlpha = p;
    // bg
    const grad = ctx.createLinearGradient(0, y, 0, h);
    grad.addColorStop(0, "rgba(13,13,13,0)");
    grad.addColorStop(0.4, "rgba(13,13,13,0.85)");
    grad.addColorStop(1, "rgba(13,13,13,0.95)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, w, barH);
    // neon line
    ctx.fillStyle = "#6A00FF";
    ctx.shadowColor = "#6A00FF";
    ctx.shadowBlur = 18;
    ctx.fillRect(0, y, w * p, 4);
    ctx.shadowBlur = 0;
    // text
    const pad = Math.round(w * 0.05);
    const nameSize = Math.round(h * 0.055);
    const subSize = Math.round(h * 0.028);
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 ${nameSize}px Rajdhani, Orbitron, sans-serif`;
    const evName = (event?.name || "JT 360").toUpperCase();
    ctx.fillText(evName, pad, y + barH * 0.55);
    ctx.fillStyle = "#C8A2FF";
    ctx.font = `600 ${subSize}px Orbitron, Rajdhani, monospace`;
    const dateStr = event?.date ? new Date(event.date).toLocaleDateString("pt-BR") : "";
    const loc = event?.location || "";
    ctx.fillText(`${dateStr}${loc ? "  •  " + loc : ""}`.toUpperCase(), pad, y + barH * 0.82);
    // brand mark top-right
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(h * 0.03)}px Orbitron, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText("JT 360", w - pad, y + barH * 0.4);
    ctx.restore();
  };

  const startRecording = async () => {
    if (!camStreamRef.current) return;
    const live = liveRef.current;
    const canvas = canvasRef.current;
    if (!live || !canvas) return;

    // Wait one frame to get dimensions
    await new Promise((r) => requestAnimationFrame(r));
    // Portrait canvas 720x1280
    const vw = 720;
    const vh = 1280;
    canvas.width = vw;
    canvas.height = vh;
    const ctx = canvas.getContext("2d");

    // Audio mixing: mic (if enabled) + music (if loaded) → destination
    const ac = audioCtxRef.current || new (window.AudioContext || window.webkitAudioContext)();
    audioCtxRef.current = ac;
    if (ac.state === "suspended") await ac.resume();
    const dest = ac.createMediaStreamDestination();

    const micTracks = camStreamRef.current.getAudioTracks();
    if (audio && micTracks.length > 0) {
      const micStream = new MediaStream([micTracks[0]]);
      const micSrc = ac.createMediaStreamSource(micStream);
      const micGain = ac.createGain();
      micGain.gain.value = 1.0;
      micSrc.connect(micGain).connect(dest);
    }

    let musicSrc = null;
    // Auto-edit: if no music loaded, synthesize default upbeat beat
    let activeBuffer = musicBufferRef.current;
    if (!activeBuffer) {
      activeBuffer = createDefaultBeat(ac, duration);
    }
    musicSrc = ac.createBufferSource();
    musicSrc.buffer = activeBuffer;
    musicSrc.loop = true;
    const g = ac.createGain();
    g.gain.value = musicBufferRef.current ? musicVol : 0.45;
    musicSrc.connect(g).connect(dest);
    musicSrc.start();
    musicSrcRef.current = musicSrc;
    musicGainRef.current = g;

    // Canvas video stream
    const canvasStream = canvas.captureStream(30);
    const finalStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);

    const startedAt = performance.now();
    stopAtRef.current = null;

    const draw = () => {
      const now = performance.now();
      // Draw camera with cover-fit into portrait canvas
      const sw = live.videoWidth || vh;
      const sh = live.videoHeight || vw;
      const sAspect = sw / sh;
      const cAspect = vw / vh;
      let dx = 0, dy = 0, dw = vw, dh = vh, sx = 0, sy = 0, srcW = sw, srcH = sh;
      if (sAspect > cAspect) {
        srcW = sh * cAspect; sx = (sw - srcW) / 2;
      } else {
        srcH = sw / cAspect; sy = (sh - srcH) / 2;
      }
      ctx.drawImage(live, sx, sy, srcW, srcH, dx, dy, dw, dh);
      // PNG frame overlay (stretched to fill)
      if (frameImgRef.current) {
        ctx.drawImage(frameImgRef.current, 0, 0, vw, vh);
      }
      // watermark
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 ${Math.round(vh * 0.022)}px Orbitron, sans-serif`;
      ctx.fillText("JT 360", Math.round(vw * 0.05), Math.round(vh * 0.04));
      ctx.restore();
      if (stopAtRef.current != null) {
        const rem = stopAtRef.current - now;
        drawLowerThird(ctx, vw, vh, now - startedAt, Math.max(0, rem));
        if (rem <= 0) {
          if (recorderRef.current?.state === "recording") recorderRef.current.stop();
          return;
        }
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);

    chunksRef.current = [];
    const mime = pickMime();
    try {
      recorderRef.current = new MediaRecorder(finalStream, mime ? { mimeType: mime } : undefined);
    } catch (err) {
      toast.error("Gravação não suportada neste navegador");
      cancelAnimationFrame(rafRef.current);
      return;
    }
    recorderRef.current.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorderRef.current.onstop = () => {
      cancelAnimationFrame(rafRef.current);
      clearInterval(timerRef.current);
      try { musicSrcRef.current?.stop(); } catch (e) { void e; }
      const type = recorderRef.current?.mimeType || mime || "video/webm";
      const b = new Blob(chunksRef.current, { type });
      setBlob(b);
      setStatus("preview");
      if (previewRef.current) previewRef.current.src = URL.createObjectURL(b);
    };
    recorderRef.current.start(1000);

    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed(performance.now() - startedAt), 200);
    setStatus("recording");
    // Auto-stop at (duration - outro) seconds → triggers 3s outro → total = duration
    const preOutroMs = Math.max(1000, duration * 1000 - OUTRO_MS);
    setTimeout(() => {
      if (stopAtRef.current == null && recorderRef.current?.state === "recording") {
        stopAtRef.current = performance.now() + OUTRO_MS;
        setStatus("outro");
      }
    }, preOutroMs);
  };

  const stopRecording = () => {
    // Trigger outro: keep recording for OUTRO_MS more with lower-third drawn
    if (stopAtRef.current == null && recorderRef.current?.state === "recording") {
      stopAtRef.current = performance.now() + OUTRO_MS;
      setStatus("outro");
    }
  };

  const discard = () => {
    setBlob(null);
    setTitle("");
    setElapsed(0);
    setStatus("idle");
    if (previewRef.current) {
      try { URL.revokeObjectURL(previewRef.current.src); } catch (e) { void e; }
      previewRef.current.src = "";
    }
  };

  const upload = async () => {
    if (!blob) return;
    setStatus("uploading");
    try {
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      const fd = new FormData();
      fd.append("file", blob, `recording-${Date.now()}.${ext}`);
      fd.append("duration_ms", String(Math.round(elapsed)));
      fd.append("title", title);
      fd.append("is_360", String(is360));
      await api.post(`/events/${id}/recordings`, fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Gravação enviada!");
      navigate(`/events/${id}`);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "Falha ao enviar");
      setStatus("preview");
    }
  };

  return (
    <AppShell>
      <button onClick={() => navigate(-1)} data-testid="recorder-back" className="flex items-center gap-2 text-zinc-400 hover:text-white font-mono-tech text-xs uppercase tracking-wider">
        <ArrowLeft size={14} /> Voltar
      </button>

      <div className="mt-3 reveal">
        <div className="font-mono-tech text-xs uppercase tracking-[0.3em] text-[#8A2BE2]">Gravação</div>
        <h1 className="font-display font-bold text-4xl sm:text-5xl text-white mt-2">{event?.name || "Evento"}</h1>
      </div>

      {permError && (
        <div data-testid="recorder-perm-error" className="mt-4 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{permError}</div>
      )}

      <div className="mt-5 reveal reveal-delay-1">
        <div className="relative rounded-2xl overflow-hidden border border-[#6A00FF]/25 bg-black mx-auto" style={{ aspectRatio: "9 / 16", maxHeight: "75vh", maxWidth: "min(100%, 42vh)" }} data-testid="recorder-stage">
          <video ref={liveRef} playsInline autoPlay muted className={`w-full h-full object-cover ${status === "preview" ? "hidden" : ""}`} data-testid="recorder-live-video" />
          <canvas ref={canvasRef} className="hidden" />
          <video ref={previewRef} controls playsInline className={`w-full h-full object-contain bg-black ${status === "preview" ? "" : "hidden"}`} data-testid="recorder-preview-video" />

          <div className="absolute top-3 left-3 flex items-center gap-2">
            {(status === "recording" || status === "outro") && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/85 text-white text-xs font-mono-tech uppercase tracking-wider" data-testid="recording-indicator">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" /> {status === "outro" ? "OUTRO" : "REC"}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur text-white text-xs font-mono-tech tabular-nums" data-testid="recording-elapsed">{fmt(elapsed)}</span>
            {musicName && status !== "preview" && (
              <span className="px-2.5 py-1 rounded-full bg-[#6A00FF]/40 backdrop-blur text-white text-xs font-mono-tech uppercase truncate max-w-[140px]" data-testid="music-chip" title={musicName}>
                <Music size={11} className="inline mr-1" /> {musicName.replace(/\.[^.]+$/, "")}
              </span>
            )}
          </div>

          {status !== "preview" && (
            <div className="absolute bottom-3 right-3 flex flex-col gap-2">
              <button onClick={switchCamera} className="p-2.5 rounded-full bg-black/55 backdrop-blur text-white hover:bg-black/80" aria-label="Trocar câmera" data-testid="recorder-switch-camera"><RefreshCw size={16} /></button>
              <button onClick={toggleAudio} className={`p-2.5 rounded-full backdrop-blur text-white ${audio ? "bg-black/55 hover:bg-black/80" : "bg-red-500/70"}`} aria-label="Microfone" data-testid="recorder-toggle-audio">{audio ? <Mic size={16} /> : <MicOff size={16} />}</button>
            </div>
          )}
        </div>

        {/* Settings panel (duration + 360) */}
        {status === "idle" && (
          <div className="mt-4 jt-card rounded-2xl p-4" data-testid="settings-panel">
            <div className="flex items-center gap-2 text-white mb-3">
              <span className="font-display uppercase tracking-wider text-sm">Duração & Formato</span>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <span className="font-mono-tech text-[10px] uppercase text-zinc-400 mr-1">Duração:</span>
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  data-testid={`duration-${d}s`}
                  className={`px-3 py-1.5 rounded-lg font-mono-tech text-xs uppercase tracking-wider transition-all ${
                    duration === d
                      ? "bg-[#6A00FF] text-white neon-glow"
                      : "bg-white/5 text-zinc-400 hover:text-white border border-[#6A00FF]/20"
                  }`}
                >
                  {d}s
                </button>
              ))}
              <span className="text-[11px] text-zinc-500 ml-2">(inclui 3s de outro)</span>
            </div>
            <label className="mt-3 flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={is360}
                onChange={(e) => setIs360(e.target.checked)}
                className="accent-[#6A00FF]"
                data-testid="is-360-checkbox"
              />
              <span className="text-sm text-zinc-300">
                Esta gravação é de uma <b>câmera 360°</b> (vai usar player imersivo)
              </span>
            </label>
          </div>
        )}

        {/* Music panel */}
        {status === "idle" && (
          <div className="mt-4 jt-card rounded-2xl p-4" data-testid="music-panel">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 text-white">
                <Music size={16} className="text-[#8A2BE2]" />
                <span className="font-display uppercase tracking-wider text-sm">Música de fundo</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6A00FF]/20 hover:bg-[#6A00FF]/35 border border-[#6A00FF]/40 text-white text-xs font-mono-tech uppercase tracking-wider cursor-pointer" data-testid="music-pick-btn">
                  <UploadCloud size={13} /> {musicName ? "Trocar" : "Escolher MP3"}
                  <input type="file" accept="audio/*" onChange={onPickMusic} className="hidden" data-testid="music-file-input" />
                </label>
                {musicName && (
                  <button onClick={clearMusic} data-testid="music-clear-btn" className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20" aria-label="Remover música"><X size={13} /></button>
                )}
              </div>
            </div>
            {musicName && (
              <div className="mt-3 flex items-center gap-3">
                <span className="text-xs text-zinc-300 truncate flex-1" data-testid="music-name">{musicName}</span>
                <label className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400">Vol</label>
                <input type="range" min="0" max="1" step="0.05" value={musicVol} onChange={(e) => setMusicVol(parseFloat(e.target.value))} className="w-32 accent-[#6A00FF]" data-testid="music-volume" />
                <span className="font-mono-tech text-xs text-white tabular-nums w-8 text-right">{Math.round(musicVol * 100)}%</span>
              </div>
            )}
            <p className="mt-3 text-[11px] text-zinc-500">
              💡 Sua música será mixada com o microfone (se ativado). Se não escolher, uma <b>trilha animada padrão</b> é adicionada. Duração total: <b>{duration}s</b> ({Math.max(1, duration - 3)}s + 3s de encerramento neon).
            </p>
          </div>
        )}

        {/* Frame PNG (idle only) */}
        {status === "idle" && (
          <div className="mt-3 jt-card rounded-2xl p-4" data-testid="frame-panel">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2 text-white">
                <Camera size={16} className="text-[#8A2BE2]" />
                <span className="font-display uppercase tracking-wider text-sm">Moldura (PNG)</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6A00FF]/20 hover:bg-[#6A00FF]/35 border border-[#6A00FF]/40 text-white text-xs font-mono-tech uppercase tracking-wider cursor-pointer" data-testid="frame-pick-btn">
                  <UploadCloud size={13} /> {frameUrl ? "Trocar" : "Escolher PNG"}
                  <input type="file" accept="image/png" onChange={onPickFrame} className="hidden" data-testid="frame-file-input" />
                </label>
                {frameUrl && (
                  <button onClick={clearFrame} data-testid="frame-clear-btn" className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20" aria-label="Remover moldura"><X size={13} /></button>
                )}
              </div>
            </div>
            {frameUrl && (
              <div className="mt-3 flex items-center gap-3">
                <img src={frameUrl} alt="moldura" className="h-12 rounded border border-[#6A00FF]/30 bg-black/30" />
                <span className="text-[11px] text-zinc-400">A moldura é aplicada em retrato 9:16 sobre o vídeo.</span>
              </div>
            )}
          </div>
        )}

        {/* Save defaults per event */}
        {status === "idle" && (
          <div className="mt-3 flex justify-end">
            <button onClick={saveDefaults} data-testid="save-defaults-btn" className="px-3 py-1.5 rounded-lg text-xs font-mono-tech uppercase tracking-wider bg-white/5 hover:bg-white/10 text-zinc-300 border border-[#6A00FF]/25">
              💾 Salvar config deste evento
            </button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
          {status === "idle" && (
            <Button onClick={startRecording} disabled={!!permError} data-testid="recorder-start-btn" className="h-16 w-16 rounded-full bg-red-500 hover:bg-red-600 text-white neon-glow p-0" aria-label="Iniciar gravação">
              <Circle size={20} fill="currentColor" />
            </Button>
          )}
          {(status === "recording" || status === "outro") && (
            <Button onClick={stopRecording} disabled={status === "outro"} data-testid="recorder-stop-btn" className="h-16 w-16 rounded-full bg-white hover:bg-zinc-100 text-red-600 p-0 disabled:opacity-50" aria-label="Parar">
              <Square size={22} fill="currentColor" />
            </Button>
          )}
          {status === "preview" && (
            <div className="w-full max-w-xl jt-card rounded-2xl p-5">
              <div className="flex items-center gap-2 text-emerald-300 text-sm"><Camera size={16} /> Gravação pronta para envio</div>
              <div className="mt-3">
                <Label className="font-mono-tech text-xs uppercase text-zinc-400">Título (opcional)</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} data-testid="recorder-title-input" placeholder="Ex: Abertura do evento" className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]" />
              </div>
              <div className="mt-4 flex flex-wrap gap-3 justify-end">
                <Button variant="ghost" onClick={discard} data-testid="recorder-discard-btn" className="text-red-300 hover:text-red-200 hover:bg-red-500/10 border border-red-500/20">
                  <Trash2 size={16} className="mr-1.5" /> Descartar
                </Button>
                <Button onClick={upload} data-testid="recorder-upload-btn" className="bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display uppercase tracking-wider neon-glow">
                  <UploadCloud size={16} className="mr-1.5" /> Enviar gravação
                </Button>
              </div>
            </div>
          )}
          {status === "uploading" && (<div className="font-mono-tech text-sm text-zinc-300" data-testid="recorder-uploading">Enviando gravação...</div>)}
        </div>
      </div>
    </AppShell>
  );
}
" && (<div className="font-mono-tech text-sm text-zinc-300" data-testid="recorder-uploading">Enviando gravação...</div>)}
        </div>
      </div>
    </AppShell>
  );
}
