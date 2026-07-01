import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, CalendarDays, User, LogOut, Plus } from "lucide-react";
import { Logo } from "@/components/Logo";
import { BottomNav } from "@/components/BottomNav";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

export const AppShell = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 md:left-0 border-r border-[#6A00FF]/15 px-5 py-6 z-30"
        style={{ background: "rgba(13,13,13,0.85)", backdropFilter: "blur(14px)" }}
      >
        <Logo size={64} withWordmark />
        <nav className="mt-10 flex-1 space-y-1">
          {[
            { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard", testid: "side-nav-dashboard" },
            { to: "/events", icon: CalendarDays, label: "Eventos", testid: "side-nav-events" },
            { to: "/events/new", icon: Plus, label: "Novo Evento", testid: "side-nav-create" },
            { to: "/profile", icon: User, label: "Perfil", testid: "side-nav-profile" },
          ].map(({ to, icon: Icon, label, testid }) => (
            <NavLink
              key={to}
              to={to}
              data-testid={testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg font-display tracking-wide uppercase text-sm transition-all duration-300 ${
                  isActive
                    ? "bg-[#6A00FF]/15 text-white border border-[#6A00FF]/40"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 jt-card rounded-xl p-3">
          <div className="text-xs font-mono-tech uppercase text-zinc-500 mb-1">Conectado</div>
          <div className="text-sm text-white truncate" data-testid="sidebar-user-email">{user?.email}</div>
          <div className="text-xs text-[#8A2BE2] mt-0.5">{user?.admin ? "ADMIN" : "USUÁRIO"}</div>
          <Button
            data-testid="logout-btn"
            onClick={handleLogout}
            variant="ghost"
            className="mt-3 w-full justify-start text-zinc-400 hover:text-white hover:bg-white/5"
          >
            <LogOut size={16} className="mr-2" /> Sair
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header
        className="md:hidden sticky top-0 z-30 pt-safe px-4 pb-3 flex items-center justify-between"
        style={{ background: "rgba(13,13,13,0.8)", backdropFilter: "blur(14px)", borderBottom: "1px solid rgba(106,0,255,0.2)" }}
      >
        <Logo size={40} withWordmark />
        <button
          data-testid="mobile-logout-btn"
          onClick={handleLogout}
          className="text-zinc-400 hover:text-white p-2 rounded-lg"
          aria-label="Sair"
        >
          <LogOut size={18} />
        </button>
      </header>

      <main className="flex-1 md:ml-64 pb-28 md:pb-10 relative grain">
        <div className="max-w-6xl mx-auto px-4 md:px-10 py-6 md:py-10 relative z-10">
          {children}
        </div>
      </main>

      <BottomNav />
    </div>
  );
};
