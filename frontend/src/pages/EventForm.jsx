import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { STATUS_OPTIONS } from "@/lib/status";

export default function EventForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = !!id;

  const [form, setForm] = useState({
    name: "",
    date: "",
    location: "",
    description: "",
    cover_url: "",
    status: "upcoming",
  });
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;
    (async () => {
      try {
        const { data } = await api.get(`/events/${id}`);
        setForm({
          name: data.name,
          date: data.date?.slice(0, 10) || "",
          location: data.location,
          description: data.description || "",
          cover_url: data.cover_url || "",
          status: data.status,
        });
      } catch (e) {
        toast.error("Erro ao carregar evento");
        navigate("/events");
      } finally {
        setLoading(false);
      }
    })();
  }, [id, editing, navigate]);

  const onChange = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/events/${id}`, form);
        toast.success("Evento atualizado");
      } else {
        const { data } = await api.post("/events", form);
        toast.success("Evento criado!");
        navigate(`/events/${data.id}`);
        return;
      }
      navigate("/events");
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <AppShell>
        <div className="text-zinc-400">Carregando...</div>
      </AppShell>
    );

  return (
    <AppShell>
      <button
        onClick={() => navigate(-1)}
        data-testid="event-form-back"
        className="flex items-center gap-2 text-zinc-400 hover:text-white font-mono-tech text-xs uppercase tracking-wider"
      >
        <ArrowLeft size={14} /> Voltar
      </button>

      <div className="mt-3 reveal">
        <div className="font-mono-tech text-xs uppercase tracking-[0.3em] text-[#8A2BE2]">
          {editing ? "Edição" : "Novo Evento"}
        </div>
        <h1 className="font-display font-bold text-4xl sm:text-5xl text-white mt-2">
          {editing ? "Editar evento" : "Criar evento"}
        </h1>
      </div>

      <form
        onSubmit={onSubmit}
        className="mt-6 jt-card rounded-2xl p-6 md:p-8 max-w-3xl reveal reveal-delay-1"
        data-testid="event-form"
      >
        <div className="grid md:grid-cols-2 gap-5">
          <div className="md:col-span-2">
            <Label className="font-mono-tech text-xs uppercase text-zinc-400">Nome do evento *</Label>
            <Input
              required
              value={form.name}
              onChange={onChange("name")}
              data-testid="event-input-name"
              placeholder="Ex: Festival 360 Verão"
              className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]"
            />
          </div>
          <div>
            <Label className="font-mono-tech text-xs uppercase text-zinc-400">Data *</Label>
            <Input
              required
              type="date"
              value={form.date}
              onChange={onChange("date")}
              data-testid="event-input-date"
              className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]"
            />
          </div>
          <div>
            <Label className="font-mono-tech text-xs uppercase text-zinc-400">Local *</Label>
            <Input
              required
              value={form.location}
              onChange={onChange("location")}
              data-testid="event-input-location"
              placeholder="Cidade, estado"
              className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]"
            />
          </div>
          <div className="md:col-span-2">
            <Label className="font-mono-tech text-xs uppercase text-zinc-400">Imagem de capa (URL)</Label>
            <Input
              value={form.cover_url}
              onChange={onChange("cover_url")}
              data-testid="event-input-cover"
              placeholder="https://..."
              className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]"
            />
          </div>
          <div className="md:col-span-2">
            <Label className="font-mono-tech text-xs uppercase text-zinc-400">Descrição</Label>
            <Textarea
              value={form.description}
              onChange={onChange("description")}
              data-testid="event-input-description"
              placeholder="Detalhes do evento..."
              rows={4}
              className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF] resize-none"
            />
          </div>
          <div className="md:col-span-2">
            <Label className="font-mono-tech text-xs uppercase text-zinc-400">Status</Label>
            <div className="mt-2 flex gap-2 flex-wrap" data-testid="event-status-group">
              {STATUS_OPTIONS.map((s) => (
                <button
                  type="button"
                  key={s.value}
                  onClick={() => setForm((p) => ({ ...p, status: s.value }))}
                  data-testid={`event-status-${s.value}`}
                  className={`px-4 py-2 rounded-lg font-mono-tech text-xs uppercase tracking-wider transition-all ${
                    form.status === s.value
                      ? "bg-[#6A00FF] text-white neon-glow"
                      : "bg-white/5 text-zinc-400 hover:text-white border border-[#6A00FF]/20"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-7 flex gap-3 justify-end">
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate(-1)}
            data-testid="event-form-cancel"
            className="text-zinc-400 hover:text-white hover:bg-white/5"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={saving}
            data-testid="event-form-submit"
            className="bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display uppercase tracking-wider neon-glow"
          >
            <Save size={16} className="mr-1.5" />
            {saving ? "Salvando..." : editing ? "Salvar alterações" : "Criar evento"}
          </Button>
        </div>
      </form>
    </AppShell>
  );
}
