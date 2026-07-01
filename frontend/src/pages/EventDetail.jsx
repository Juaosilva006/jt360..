import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { Video360Player } from "@/components/Video360Player";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Pencil, Share2, Calendar, MapPin, Video, Copy, Check, ExternalLink, Trash2, Play, Circle, QrCode, Download } from "lucide-react";
import { toast } from "sonner";
import { statusLabel } from "@/lib/status";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [copied, setCopied] = useState(false);
  const [recordings, setRecordings] = useState([]);

  const loadRecordings = async () => {
    try {
      const { data } = await api.get(`/events/${id}/recordings`);
      setRecordings(data);
    } catch (err) {
      console.error("Failed to load recordings:", err);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/events/${id}`);
        setEvent(data);
        await loadRecordings();
      } catch {
        toast.error("Evento não encontrado");
        navigate("/events");
      }
    })();
  }, [id, navigate]);

  const deleteRec = async (recId) => {
    try {
      await api.delete(`/events/${id}/recordings/${recId}`);
      setRecordings((r) => r.filter((x) => x.id !== recId));
      toast.success("Gravação removida");
    } catch {
      toast.error("Erro ao remover");
    }
  };

  if (!event)
    return (
      <AppShell>
        <div className="text-zinc-400">Carregando...</div>
      </AppShell>
    );

  const shareUrl = `${window.location.origin}/s/${event.share_token}`;

  const copy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <AppShell>
      <button
        onClick={() => navigate(-1)}
        data-testid="event-detail-back"
        className="flex items-center gap-2 text-zinc-400 hover:text-white font-mono-tech text-xs uppercase tracking-wider"
      >
        <ArrowLeft size={14} /> Voltar
      </button>

      <div
        className="mt-4 rounded-2xl overflow-hidden h-56 md:h-72 relative reveal"
        style={{
          background: event.cover_url
            ? `linear-gradient(180deg, rgba(13,13,13,0.1), rgba(13,13,13,0.85)), url(${event.cover_url}) center/cover`
            : "linear-gradient(135deg, #2B0038 0%, #6A00FF 100%)",
        }}
      >
        <div className="absolute bottom-5 left-5 right-5">
          <span
            className="inline-block text-[10px] font-mono-tech uppercase tracking-wider px-2.5 py-1 rounded-full"
            style={{
              background: event.status === "live" ? "rgba(255,46,99,0.85)" : "rgba(106,0,255,0.7)",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.25)",
            }}
            data-testid="event-detail-status"
          >
            {statusLabel(event.status)}
          </span>
          <h1
            className="font-display font-bold text-3xl sm:text-5xl text-white mt-3 leading-tight"
            data-testid="event-detail-name"
          >
            {event.name}
          </h1>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mt-6 reveal reveal-delay-1">
        <div className="jt-card rounded-2xl p-5 md:col-span-2">
          <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[#8A2BE2]">Detalhes</h3>
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-3 text-zinc-200">
              <Calendar size={16} className="text-[#8A2BE2]" />
              <span data-testid="event-detail-date">{new Date(event.date).toLocaleDateString("pt-BR")}</span>
            </div>
            <div className="flex items-center gap-3 text-zinc-200">
              <MapPin size={16} className="text-[#8A2BE2]" />
              <span data-testid="event-detail-location">{event.location}</span>
            </div>
          </div>
          {event.description && (
            <div className="mt-5">
              <h4 className="font-mono-tech text-xs uppercase tracking-wider text-[#8A2BE2] mb-2">Descrição</h4>
              <p className="text-zinc-300 leading-relaxed" data-testid="event-detail-description">{event.description}</p>
            </div>
          )}
        </div>

        <div className="jt-card rounded-2xl p-5">
          <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[#8A2BE2]">Compartilhar</h3>
          <p className="text-xs text-zinc-400 mt-1">Qualquer pessoa com o link pode visualizar.</p>
          <div className="mt-3 flex items-center gap-2 bg-[#0D0D0D] border border-[#6A00FF]/25 rounded-lg px-3 py-2">
            <Share2 size={14} className="text-[#8A2BE2] shrink-0" />
            <input
              readOnly
              value={shareUrl}
              data-testid="event-share-url"
              className="flex-1 bg-transparent text-xs text-zinc-300 outline-none truncate"
            />
            <button
              onClick={copy}
              data-testid="event-share-copy-btn"
              className="text-zinc-400 hover:text-white"
              aria-label="Copiar"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            </button>
          </div>
          <a
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
            data-testid="event-share-open-btn"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-[#C8A2FF] hover:text-white"
          >
            Abrir página pública <ExternalLink size={12} />
          </a>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 reveal reveal-delay-2">
        <Button
          onClick={() => navigate(`/events/${event.id}/record`)}
          data-testid="event-detail-record-btn"
          className="bg-red-500 hover:bg-red-600 text-white font-display uppercase tracking-wider"
        >
          <Circle size={14} fill="currentColor" className="mr-1.5" /> Gravar vídeo
        </Button>
        <Button
          onClick={() => navigate(`/events/${event.id}/edit`)}
          data-testid="event-detail-edit-btn"
          className="bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display uppercase tracking-wider neon-glow"
        >
          <Pencil size={16} className="mr-1.5" /> Editar
        </Button>
        <Button
          variant="ghost"
          onClick={copy}
          data-testid="event-detail-share-btn"
          className="border border-[#6A00FF]/30 text-white hover:bg-white/5"
        >
          <Share2 size={16} className="mr-1.5" /> Copiar link
        </Button>
      </div>

      <div className="mt-8 reveal reveal-delay-3" data-testid="recordings-section">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl text-white uppercase tracking-wide">Gravações</h2>
          <span className="font-mono-tech text-xs text-zinc-500 uppercase tracking-wider">
            {recordings.length} {recordings.length === 1 ? "vídeo" : "vídeos"}
          </span>
        </div>
        {recordings.length === 0 ? (
          <div className="jt-card rounded-2xl p-8 text-center">
            <Video size={28} className="mx-auto text-[#8A2BE2]" />
            <h3 className="font-display text-xl text-white mt-3">Nenhuma gravação ainda</h3>
            <p className="text-sm text-zinc-400 mt-1">Capture o primeiro momento deste evento.</p>
            <Button
              onClick={() => navigate(`/events/${event.id}/record`)}
              data-testid="recordings-empty-record-btn"
              className="mt-4 bg-red-500 hover:bg-red-600 font-display uppercase tracking-wider"
            >
              <Circle size={14} fill="currentColor" className="mr-1.5" /> Iniciar gravação
            </Button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {recordings.map((r) => (
              <div key={r.id} className="jt-card jt-card-hover rounded-2xl overflow-hidden" data-testid={`recording-${r.id}`}>
                {r.is_360 ? (
                  <Video360Player src={`${BACKEND_URL}${r.url}`} />
                ) : (
                  <video
                    src={`${BACKEND_URL}${r.url}`}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full aspect-video bg-black"
                  />
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-display text-base text-white truncate">{r.title}</div>
                      <div className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500 mt-1">
                        {new Date(r.created_at).toLocaleString("pt-BR")}
                        {r.duration_ms ? ` • ${Math.round(r.duration_ms / 1000)}s` : ""}
                        {` • ${(r.size_bytes / (1024 * 1024)).toFixed(1)} MB`}
                        {r.is_360 ? " • 360°" : ""}
                      </div>
                    </div>
                    <button
                      onClick={() => deleteRec(r.id)}
                      data-testid={`recording-delete-${r.id}`}
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20 shrink-0"
                      aria-label="Excluir"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {/* QR + download */}
                  <div className="mt-3 pt-3 border-t border-[#6A00FF]/15 flex items-center gap-3">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=2&bgcolor=160024&color=ffffff&data=${encodeURIComponent(`${BACKEND_URL}${r.url}`)}`}
                      alt="QR Code"
                      className="w-20 h-20 rounded-lg border border-[#6A00FF]/30"
                      data-testid={`recording-qr-${r.id}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8A2BE2]">
                        <QrCode size={11} className="inline mr-1" /> Scan para baixar
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">Aponte a câmera do celular para baixar o vídeo direto.</p>
                      <a
                        href={`${BACKEND_URL}${r.url}`}
                        download={`${(r.title || "jt360").replace(/[^a-z0-9-_]/gi, "_")}.${(r.content_type || "").includes("mp4") ? "mp4" : "webm"}`}
                        data-testid={`recording-download-${r.id}`}
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-mono-tech uppercase tracking-wider text-[#C8A2FF] hover:text-white"
                      >
                        <Download size={11} /> Baixar agora
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 jt-card rounded-2xl p-8 text-center reveal reveal-delay-3">
        <Video size={28} className="mx-auto text-[#8A2BE2]" />
        <h3 className="font-display text-lg text-white mt-3">Em breve: player 360°</h3>
        <p className="text-sm text-zinc-400 mt-1 max-w-md mx-auto">
          Suporte a visualização imersiva 360° para vídeos gravados com câmeras especiais.
        </p>
      </div>
    </AppShell>
  );
}
