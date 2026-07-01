import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { api, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Mail, Shield, User as UserIcon, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ email: "", name: "", password: "", admin: false });
  const [creating, setCreating] = useState(false);

  const loadUsers = async () => {
    if (!user?.admin) return;
    try {
      const { data } = await api.get("/users");
      setUsers(data);
    } catch (err) {
      console.error("Failed to load users:", err);
      toast.error("Falha ao carregar usuários");
    }
  };

  useEffect(() => {
    loadUsers();
  }, [user]);

  const createUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post("/auth/register", form);
      toast.success("Usuário criado");
      setForm({ email: "", name: "", password: "", admin: false });
      loadUsers();
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail) || "Erro");
    } finally {
      setCreating(false);
    }
  };

  return (
    <AppShell>
      <div className="reveal">
        <div className="font-mono-tech text-xs uppercase tracking-[0.3em] text-[#8A2BE2]">Conta</div>
        <h1 className="font-display font-bold text-4xl sm:text-5xl text-white mt-2">Perfil</h1>
      </div>

      <div className="mt-6 jt-card rounded-2xl p-6 reveal reveal-delay-1" data-testid="profile-card">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-display font-bold text-white bg-gradient-to-br from-[#6A00FF] to-[#2B0038] neon-glow">
            {user?.name?.[0]?.toUpperCase() || "?"}
          </div>
          <div>
            <div className="font-display text-2xl text-white" data-testid="profile-name">{user?.name}</div>
            <div className="text-zinc-400 text-sm flex items-center gap-1.5" data-testid="profile-email">
              <Mail size={13} /> {user?.email}
            </div>
            <div className="mt-1">
              <span
                className="text-[10px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  background: user?.admin ? "rgba(106,0,255,0.25)" : "rgba(255,255,255,0.05)",
                  color: user?.admin ? "#C8A2FF" : "#a1a1aa",
                  border: "1px solid rgba(106,0,255,0.3)",
                }}
                data-testid="profile-role"
              >
                {user?.admin ? "ADMIN" : "USUÁRIO"}
              </span>
            </div>
          </div>
        </div>

        <Button
          onClick={() => { logout(); navigate("/login"); }}
          data-testid="profile-logout-btn"
          variant="ghost"
          className="mt-6 text-red-300 hover:text-red-200 hover:bg-red-500/10 border border-red-500/20"
        >
          <LogOut size={16} className="mr-2" /> Sair da conta
        </Button>
      </div>

      {user?.admin && (
        <>
          <div className="mt-10 reveal reveal-delay-2">
            <div className="flex items-center gap-2">
              <Shield size={16} className="text-[#8A2BE2]" />
              <h2 className="font-display text-2xl text-white uppercase">Gerenciar usuários</h2>
            </div>
          </div>

          <form onSubmit={createUser} className="mt-4 jt-card rounded-2xl p-6 reveal reveal-delay-2" data-testid="create-user-form">
            <h3 className="font-display text-lg text-white">Novo usuário</h3>
            <div className="grid md:grid-cols-2 gap-4 mt-4">
              <div>
                <Label className="font-mono-tech text-xs uppercase text-zinc-400">Nome</Label>
                <Input required value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} data-testid="new-user-name" className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]" />
              </div>
              <div>
                <Label className="font-mono-tech text-xs uppercase text-zinc-400">Email</Label>
                <Input required type="email" value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} data-testid="new-user-email" className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]" />
              </div>
              <div>
                <Label className="font-mono-tech text-xs uppercase text-zinc-400">Senha</Label>
                <Input required type="password" minLength={6} value={form.password} onChange={(e) => setForm((s) => ({ ...s, password: e.target.value }))} data-testid="new-user-password" className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF]" />
              </div>
              <div className="flex items-end gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={form.admin}
                    onCheckedChange={(v) => setForm((s) => ({ ...s, admin: !!v }))}
                    data-testid="new-user-admin"
                    className="border-[#6A00FF]/50 data-[state=checked]:bg-[#6A00FF]"
                  />
                  <span className="text-sm text-zinc-300">Conceder acesso admin</span>
                </label>
              </div>
            </div>
            <Button type="submit" disabled={creating} data-testid="create-user-submit" className="mt-5 bg-[#6A00FF] hover:bg-[#7A1AFF] font-display uppercase tracking-wider neon-glow">
              <Plus size={16} className="mr-1.5" /> {creating ? "Criando..." : "Criar usuário"}
            </Button>
          </form>

          <div className="mt-6 jt-card rounded-2xl p-6 reveal reveal-delay-3" data-testid="users-list">
            <h3 className="font-display text-lg text-white">Usuários ({users.length})</h3>
            <div className="mt-4 divide-y divide-[#6A00FF]/10">
              {users.map((u) => (
                <div key={u.id} className="py-3 flex items-center justify-between" data-testid={`user-row-${u.id}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#6A00FF]/20 border border-[#6A00FF]/40 flex items-center justify-center">
                      <UserIcon size={14} className="text-white" />
                    </div>
                    <div>
                      <div className="text-white text-sm">{u.name}</div>
                      <div className="text-zinc-500 text-xs">{u.email}</div>
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-mono-tech uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{
                      background: u.admin ? "rgba(106,0,255,0.25)" : "rgba(255,255,255,0.05)",
                      color: u.admin ? "#C8A2FF" : "#a1a1aa",
                      border: "1px solid rgba(106,0,255,0.3)",
                    }}
                  >
                    {u.admin ? "ADMIN" : "USUÁRIO"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
