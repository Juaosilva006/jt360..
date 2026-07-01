import React, { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { toast } from "sonner";

export default function Login() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await login(email.trim(), password);
    setSubmitting(false);
    if (res.ok) {
      toast.success("Bem-vindo ao JT 360");
      navigate("/dashboard");
    } else {
      setError(res.error);
      toast.error(res.error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 relative grain">
      <div className="absolute inset-0 -z-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full" style={{ background: "radial-gradient(circle, rgba(106,0,255,0.35), transparent 70%)" }} />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full" style={{ background: "radial-gradient(circle, rgba(138,43,226,0.25), transparent 70%)" }} />
      </div>

      <div className="w-full max-w-md relative z-10 reveal">
        <div className="flex flex-col items-center mb-8">
          <Logo size={96} />
          <h1 className="font-display font-bold text-4xl mt-4 gradient-text uppercase tracking-wide">JT 360</h1>
          <p className="font-mono-tech text-[11px] text-[#8A2BE2] uppercase mt-1 tracking-[0.3em]">
            Grave. Edite. Compartilhe.
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="jt-card rounded-2xl p-7 reveal reveal-delay-1"
          data-testid="login-form"
        >
          <h2 className="font-display text-2xl text-white mb-1">Entrar</h2>
          <p className="text-sm text-zinc-400 mb-6">Acesse seu painel de eventos 360°</p>

          <div className="space-y-4">
            <div>
              <Label htmlFor="email" className="font-mono-tech text-xs uppercase text-zinc-400">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="voce@email.com"
                data-testid="login-email-input"
                className="mt-1.5 bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF] focus-visible:ring-offset-0 h-11"
              />
            </div>
            <div>
              <Label htmlFor="password" className="font-mono-tech text-xs uppercase text-zinc-400">Senha</Label>
              <div className="relative mt-1.5">
                <Input
                  id="password"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  data-testid="login-password-input"
                  className="bg-[#0D0D0D] border-[#6A00FF]/30 text-white focus-visible:ring-[#6A00FF] focus-visible:ring-offset-0 h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                  aria-label="Mostrar senha"
                  data-testid="login-toggle-password"
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div
              className="mt-4 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2"
              data-testid="login-error"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            data-testid="login-submit-btn"
            className="w-full mt-6 h-12 bg-[#6A00FF] hover:bg-[#7A1AFF] text-white font-display tracking-wide uppercase neon-glow group"
          >
            {submitting ? "Entrando..." : (
              <>
                Entrar <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </Button>

          <div className="mt-6 text-center text-xs text-zinc-500">
            Acesso restrito. Solicite credenciais ao admin.
          </div>
        </form>
      </div>
    </div>
  );
}
