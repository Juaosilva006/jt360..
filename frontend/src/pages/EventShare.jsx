import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { Logo } from "@/components/Logo";
import { Video360Player } from "@/components/Video360Player";
import { Calendar, MapPin, Video, Share2 } from "lucide-react";
import { toast } from "sonner";
import { statusLabel } from "@/lib/status";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export default function EventShare() {
  const { token } = useParams();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await axios.get(`${API}/share/${token}`);
        setEvent(data);
      } catch {
        setError("Link inválido ou expirado.");
      }
    })();
  }, [token]);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: event?.name || "JT 360", url });
      } catch (err) {
        // User cancelled or share unsupported — fall back silently
        if (err?.name !== "AbortError") {
          console.error("Share failed:", err);
        }
      }
    } else {
      navigator.clipboard.writeText(url);
      toast.success("Link copiado!");
    }
  };

  if (error)
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center grain">
        <Logo size={80} />
        <h1 className="font-display text-3xl text-white mt-5">Link indisponível</h1>
        <p className="text-zinc-400 mt-2">{error}</p>
        <a href="/" className="mt-6 text-[#8A2BE2] font-mono-tech text-xs uppercase tracking-wider hover:text-white" data-testid="share-home-link">
          Voltar ao início
        </a>
      </div>
    );

  if (!event)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Logo size={72} />
      </div>
    );

  return (
    <div className="min-h-screen relative grain">
      <header className="px-5 py-4 flex items-center justify-between pt-safe">
        <Logo size={44} withWordmark />
        <a
          href="/"
          className="font-mono-tech text-[10px] uppercase tracking-[0.3em] text-zinc-400 hover:text-white"
          data-testid="share-back-home"
        >
          jt360.app
        </a>
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-16">
        <div
          className="rounded-3xl overflow-hidden h-64 md:h-96 relative reveal"
          style={{
            background: event.cover_url
              ? `linear-gradient(180deg, rgba(13,13,13,0.1), rgba(13,13,13,0.9)), url(${event.cover_url}) center/cover`
              : "linear-gradient(135deg, #2B0038 0%, #6A00FF 100%)",
          }}
        >
          <div className="absolute bottom-6 left-6 right-6">
            <span
              className="inline-block text-[10px] font-mono-tech uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#6A00FF]/80 text-white border border-white/20"
              data-testid="share-event-status"
            >
              {statusLabel(event.status)}
            </span>
            <h1 className="font-display font-bold text-4xl md:text-6xl text-white mt-3" data-testid="share-event-name">
              {event.name}
            </h1>
          </div>
        </div>

        <div className="mt-6 grid md:grid-cols-2 gap-4 reveal reveal-delay-1">
          <div className="jt-card rounded-2xl p-5 flex items-center gap-3">
            <Calendar size={18} className="text-[#8A2BE2]" />
            <div>
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">Data</div>
              <div className="text-white">{new Date(event.date).toLocaleDateString("pt-BR")}</div>
            </div>
          </div>
          <div className="jt-card rounded-2xl p-5 flex items-center gap-3">
            <MapPin size={18} className="text-[#8A2BE2]" />
            <div>
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">Local</div>
              <div className="text-white" data-testid="share-event-location">{event.location}</div>
            </div>
          </div>
        </div>

        {event.description && (
          <div className="mt-4 jt-card rounded-2xl p-6 reveal reveal-delay-2">
            <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[#8A2BE2]">Sobre o evento</h3>
            <p className="mt-2 text-zinc-200 leading-relaxed" data-testid="share-event-description">
              {event.description}
            </p>
          </div>
        )}

        {event.recordings && event.recordings.length > 0 && (
          <div className="mt-4 reveal reveal-delay-3" data-testid="share-recordings">
            <h3 className="font-mono-tech text-xs uppercase tracking-wider text-[#8A2BE2] mb-3">
              Gravações ({event.recordings.length})
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {event.recordings.map((r) => (
                <div key={r.id} className="jt-card rounded-2xl overflow-hidden">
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
                  <div className="p-3">
                    <div className="font-display text-sm text-white truncate">{r.title}</div>
                    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500 mt-1">
                      {new Date(r.created_at).toLocaleString("pt-BR")}
                    </div>
                    <div className="mt-3 pt-3 border-t border-[#6A00FF]/15 flex items-center gap-3">
                      <img src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=2&bgcolor=160024&color=ffffff&data=${encodeURIComponent(`${BACKEND_URL}${r.url}`)}`} alt="QR" className="w-16 h-16 rounded-lg border border-[#6A00FF]/30" />
                      <a href={`${BACKEND_URL}${r.url}`} download className="text-xs font-mono-tech uppercase tracking-wider text-[#C8A2FF] hover:text-white">⬇ Baixar vídeo</a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 jt-card rounded-2xl p-8 text-center reveal reveal-delay-3">
          <Video size={28} className="mx-auto text-[#8A2BE2]" />
          <h3 className="font-display text-xl text-white mt-3">Conteúdo 360°</h3>
          <p className="text-sm text-zinc-400 mt-1">
            {event.recordings?.length ? "Vídeos imersivos em breve com player 360°." : "As mídias deste evento serão liberadas em breve."}
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center">
          <button
            onClick={share}
            data-testid="share-action-btn"
            className="px-5 h-11 rounded-full bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display uppercase tracking-wider neon-glow inline-flex items-center gap-2"
          >
            <Share2 size={16} /> Compartilhar
          </button>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.3em] text-zinc-500 mt-6">
            Powered by JT 360
          </p>
        </div>
      </main>
    </div>
  );
}
