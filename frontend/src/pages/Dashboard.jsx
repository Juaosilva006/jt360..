import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { CalendarDays, CalendarClock, Radio, CheckCircle2, Plus, ArrowUpRight, Video, Share2, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { statusLabel } from "@/lib/status";

const StatCard = ({ icon: Icon, label, value, accent, testid }) => (
  <div className="jt-card jt-card-hover rounded-2xl p-5 reveal" data-testid={testid}>
    <div className="flex items-center justify-between">
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center"
        style={{ background: accent || "rgba(106,0,255,0.18)", border: "1px solid rgba(106,0,255,0.35)" }}
      >
        <Icon size={20} className="text-white" />
      </div>
      <ArrowUpRight size={16} className="text-zinc-500" />
    </div>
    <div className="mt-4 font-display text-4xl font-bold text-white tracking-tight">{value}</div>
    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-400 mt-1">{label}</div>
  </div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ total: 0, upcoming: 0, live: 0, completed: 0 });
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, e] = await Promise.all([
          api.get("/events/stats/summary"),
          api.get("/events"),
        ]);
        setStats(s.data);
        setRecent(e.data.slice(0, 4));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <AppShell>
      {/* Hero */}
      <section className="reveal">
        <div className="flex items-end justify-between flex-wrap gap-4">
          <div>
            <div className="font-mono-tech text-xs uppercase tracking-[0.3em] text-[#8A2BE2]">
              Painel JT 360
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-white mt-2">
              Olá, <span className="gradient-text">{user?.name?.split(" ")[0] || "Criador"}</span>
            </h1>
            <p className="text-zinc-400 mt-2 max-w-xl">
              Gerencie seus eventos 360°, organize mídias e compartilhe lembranças com um toque.
            </p>
          </div>
          <Button
            data-testid="dashboard-create-event-btn"
            onClick={() => navigate("/events/new")}
            className="h-12 px-5 bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display uppercase tracking-wider neon-glow"
          >
            <Plus size={18} className="mr-1.5" /> Novo Evento
          </Button>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8" data-testid="dashboard-stats">
        <StatCard icon={CalendarDays} label="Total" value={loading ? "–" : stats.total} testid="stat-total" />
        <StatCard icon={CalendarClock} label="Próximos" value={loading ? "–" : stats.upcoming} accent="rgba(138,43,226,0.18)" testid="stat-upcoming" />
        <StatCard icon={Radio} label="Ao vivo" value={loading ? "–" : stats.live} accent="rgba(255,46,99,0.15)" testid="stat-live" />
        <StatCard icon={CheckCircle2} label="Concluídos" value={loading ? "–" : stats.completed} accent="rgba(43,0,56,0.6)" testid="stat-completed" />
      </section>

      {/* Recent events */}
      <section className="mt-10 reveal reveal-delay-2">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl text-white uppercase tracking-wide">Eventos Recentes</h2>
          <button
            onClick={() => navigate("/events")}
            data-testid="dashboard-view-all-btn"
            className="text-sm text-[#8A2BE2] hover:text-white font-mono-tech uppercase tracking-wider"
          >
            Ver todos →
          </button>
        </div>
        {loading ? (
          <div className="text-zinc-500 text-sm">Carregando...</div>
        ) : recent.length === 0 ? (
          <div className="jt-card rounded-2xl p-10 text-center">
            <Logo size={80} className="mx-auto" />
            <h3 className="font-display text-2xl text-white mt-4">Nenhum evento ainda</h3>
            <p className="text-zinc-400 text-sm mt-1">Crie seu primeiro evento para começar.</p>
            <Button
              data-testid="empty-create-event-btn"
              onClick={() => navigate("/events/new")}
              className="mt-5 bg-[#6A00FF] hover:bg-[#7A1AFF] neon-glow font-display uppercase"
            >
              <Plus size={16} className="mr-1.5" /> Criar primeiro evento
            </Button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {recent.map((ev) => (
              <button
                key={ev.id}
                onClick={() => navigate(`/events/${ev.id}`)}
                data-testid={`recent-event-${ev.id}`}
                className="jt-card jt-card-hover rounded-2xl p-5 text-left"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{
                      background: ev.status === "live" ? "rgba(255,46,99,0.18)" : "rgba(106,0,255,0.18)",
                      color: ev.status === "live" ? "#ff4d7a" : "#C8A2FF",
                      border: "1px solid rgba(106,0,255,0.35)",
                    }}
                  >
                    {statusLabel(ev.status)}
                  </span>
                  <Video size={16} className="text-[#8A2BE2]" />
                </div>
                <div className="font-display font-bold text-xl text-white mt-3">{ev.name}</div>
                <div className="text-xs text-zinc-400 mt-1">{ev.location}</div>
                <div className="text-xs text-zinc-500 mt-2 font-mono-tech">
                  {new Date(ev.date).toLocaleDateString("pt-BR")}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Feature highlight */}
      <section className="mt-10 grid md:grid-cols-3 gap-4 reveal reveal-delay-3">
        {[
          { icon: Video, title: "Vídeos 360°", desc: "Suporte completo para captura imersiva" },
          { icon: Sparkles, title: "Edição rápida", desc: "Edite e organize em tempo real" },
          { icon: Share2, title: "Compartilhe fácil", desc: "Links únicos para cada evento" },
        ].map((f) => (
          <div key={f.title} className="jt-card jt-card-hover rounded-2xl p-5">
            <f.icon size={22} className="text-[#8A2BE2]" />
            <div className="font-display text-lg text-white mt-3">{f.title}</div>
            <div className="text-sm text-zinc-400 mt-1">{f.desc}</div>
          </div>
        ))}
      </section>
    </AppShell>
  );
}
