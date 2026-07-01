import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, MapPin, Calendar, Share2, Trash2, Pencil, Video } from "lucide-react";
import { toast } from "sonner";
import { statusLabel } from "@/lib/status";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const STATUSES = [
  { v: "all", label: "Todos" },
  { v: "upcoming", label: "Próximos" },
  { v: "live", label: "Ao vivo" },
  { v: "completed", label: "Concluídos" },
];

export default function Events() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [toDelete, setToDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/events");
      setEvents(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shareLink = (token) => {
    const url = `${window.location.origin}/s/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copiado!", { description: url });
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await api.delete(`/events/${toDelete.id}`);
      toast.success("Evento excluído");
      setEvents((prev) => prev.filter((e) => e.id !== toDelete.id));
    } catch (e) {
      toast.error("Erro ao excluir");
    } finally {
      setToDelete(null);
    }
  };

  const filtered = events.filter((e) => {
    const matchQ = !q || e.name.toLowerCase().includes(q.toLowerCase()) || e.location.toLowerCase().includes(q.toLowerCase());
    const matchF = filter === "all" || e.status === filter;
    return matchQ && matchF;
  });

  return (
    <AppShell>
      <div className="flex items-end justify-between flex-wrap gap-4 reveal">
        <div>
          <div className="font-mono-tech text-xs uppercase tracking-[0.3em] text-[#8A2BE2]">Coleção</div>
          <h1 className="font-display font-bold text-4xl sm:text-5xl text-white mt-2">Eventos</h1>
          <p className="text-zinc-400 mt-2">Gerencie todos os seus eventos 360°.</p>
        </div>
        <Button
          data-testid="events-create-btn"
          onClick={() => navigate("/events/new")}
          className="h-12 px-5 bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display uppercase tracking-wider neon-glow"
        >
          <Plus size={18} className="mr-1.5" /> Novo Evento
        </Button>
      </div>

      {/* Search + filter */}
      <div className="mt-6 jt-card rounded-2xl p-4 flex flex-col md:flex-row gap-3 reveal reveal-delay-1">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou local..."
            data-testid="events-search-input"
            className="pl-9 bg-[#0D0D0D] border-[#6A00FF]/25 text-white focus-visible:ring-[#6A00FF]"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {STATUSES.map((s) => (
            <button
              key={s.v}
              onClick={() => setFilter(s.v)}
              data-testid={`events-filter-${s.v}`}
              className={`px-4 py-2 rounded-lg font-mono-tech text-xs uppercase tracking-wider whitespace-nowrap transition-all ${
                filter === s.v
                  ? "bg-[#6A00FF] text-white neon-glow"
                  : "bg-white/5 text-zinc-400 hover:text-white border border-[#6A00FF]/20"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="text-zinc-500 mt-8 text-sm">Carregando...</div>
      ) : filtered.length === 0 ? (
        <div className="jt-card rounded-2xl p-12 mt-8 text-center reveal reveal-delay-2">
          <Video size={36} className="mx-auto text-[#8A2BE2]" />
          <h3 className="font-display text-2xl text-white mt-3">Nenhum evento encontrado</h3>
          <p className="text-zinc-400 text-sm mt-1">Ajuste os filtros ou crie um novo evento.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6" data-testid="events-grid">
          {filtered.map((ev, i) => (
            <div
              key={ev.id}
              className="jt-card jt-card-hover rounded-2xl overflow-hidden reveal"
              style={{ animationDelay: `${80 * (i % 6)}ms` }}
              data-testid={`event-card-${ev.id}`}
            >
              <div
                className="h-32 relative cursor-pointer"
                onClick={() => navigate(`/events/${ev.id}`)}
                style={{
                  background: ev.cover_url
                    ? `linear-gradient(180deg, rgba(13,13,13,0.1), rgba(13,13,13,0.7)), url(${ev.cover_url}) center/cover`
                    : "linear-gradient(135deg, #2B0038 0%, #6A00FF 100%)",
                }}
              >
                <div className="absolute top-3 left-3">
                  <span
                    className="text-[10px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{
                      background: ev.status === "live" ? "rgba(255,46,99,0.85)" : "rgba(13,13,13,0.7)",
                      color: "#fff",
                      border: "1px solid rgba(255,255,255,0.2)",
                    }}
                  >
                    {statusLabel(ev.status)}
                  </span>
                </div>
                <div className="absolute top-3 right-3 text-white/80">
                  <Video size={16} />
                </div>
              </div>
              <div className="p-4">
                <button
                  onClick={() => navigate(`/events/${ev.id}`)}
                  className="font-display font-bold text-lg text-white text-left hover:text-[#C8A2FF] transition-colors"
                  data-testid={`event-name-${ev.id}`}
                >
                  {ev.name}
                </button>
                <div className="flex items-center gap-3 mt-2 text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} /> {new Date(ev.date).toLocaleDateString("pt-BR")}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin size={12} /> {ev.location}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#6A00FF]/15">
                  <button
                    onClick={() => shareLink(ev.share_token)}
                    data-testid={`event-share-${ev.id}`}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#6A00FF]/15 hover:bg-[#6A00FF]/30 text-white text-xs font-mono-tech uppercase tracking-wider border border-[#6A00FF]/30"
                  >
                    <Share2 size={13} /> Compartilhar
                  </button>
                  <button
                    onClick={() => navigate(`/events/${ev.id}/edit`)}
                    data-testid={`event-edit-${ev.id}`}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
                    aria-label="Editar"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => setToDelete(ev)}
                    data-testid={`event-delete-${ev.id}`}
                    className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20"
                    aria-label="Excluir"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="bg-[#160024] border border-[#6A00FF]/30 text-white" data-testid="delete-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display">Excluir evento?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              Esta ação não pode ser desfeita. O evento &ldquo;{toDelete?.name}&rdquo; será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent border-[#6A00FF]/30 text-white hover:bg-white/5" data-testid="delete-cancel-btn">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-500 hover:bg-red-600" data-testid="delete-confirm-btn">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
