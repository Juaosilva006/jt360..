import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, CalendarDays, Plus, User } from "lucide-react";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/events", label: "Eventos", icon: CalendarDays, testid: "nav-events" },
  { to: "/events/new", label: "Criar", icon: Plus, primary: true, testid: "nav-create" },
  { to: "/profile", label: "Perfil", icon: User, testid: "nav-profile" },
];

export const BottomNav = () => {
  const { pathname } = useLocation();
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden pb-safe"
      style={{
        background: "rgba(13, 13, 13, 0.85)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        borderTop: "1px solid rgba(106, 0, 255, 0.25)",
      }}
      data-testid="bottom-nav"
    >
      <ul className="grid grid-cols-4 gap-1 px-2 pt-2">
        {items.map(({ to, label, icon: Icon, primary, testid }) => {
          const active = pathname === to || (to !== "/dashboard" && pathname.startsWith(to));
          return (
            <li key={to} className="flex">
              <NavLink
                to={to}
                data-testid={testid}
                className={`flex-1 flex flex-col items-center justify-center py-2 rounded-xl transition-all duration-300 ${
                  primary
                    ? "bg-gradient-to-b from-[#6A00FF] to-[#4A00B5] text-white -mt-6 mx-1 neon-glow"
                    : active
                    ? "text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Icon size={primary ? 22 : 20} strokeWidth={2.2} />
                <span className={`text-[10px] mt-1 font-mono-tech uppercase ${primary ? "font-bold" : ""}`}>
                  {label}
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
