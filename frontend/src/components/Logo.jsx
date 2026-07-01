import React from "react";

export const Logo = ({ size = 56, withWordmark = false, className = "" }) => {
  return (
    <div className={`flex items-center gap-3 ${className}`} data-testid="brand-logo">
      <div
        className="relative shrink-0"
        style={{ width: size, height: size }}
        aria-label="JT 360 logo"
      >
        <div
          className="absolute inset-0 rounded-full ring-spin-slow"
          style={{
            background:
              "conic-gradient(from 90deg, rgba(138,43,226,0) 0deg, rgba(138,43,226,0.9) 90deg, rgba(106,0,255,0.9) 200deg, rgba(43,0,56,0) 360deg)",
            WebkitMask:
              "radial-gradient(closest-side, transparent calc(50% - 3px), #000 calc(50% - 3px))",
            mask: "radial-gradient(closest-side, transparent calc(50% - 3px), #000 calc(50% - 3px))",
            filter: "drop-shadow(0 0 8px rgba(138,43,226,0.55))",
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            width: size * 0.16,
            height: size * 0.16,
            top: 0,
            right: size * 0.1,
            background: "#8A2BE2",
            boxShadow: "0 0 12px #8A2BE2",
          }}
        />
        <div
          className="absolute inset-0 flex items-center justify-center font-display font-bold italic"
          style={{ fontSize: size * 0.42, lineHeight: 1, letterSpacing: "-0.04em" }}
        >
          <span className="text-white" style={{ textShadow: "0 0 8px rgba(255,255,255,0.35)" }}>JT</span>
        </div>
        <div
          className="absolute left-0 right-0 text-center font-display font-semibold text-white"
          style={{
            bottom: size * 0.1,
            fontSize: size * 0.18,
            letterSpacing: "0.08em",
          }}
        >
          360
        </div>
      </div>
      {withWordmark && (
        <div className="leading-tight">
          <div className="font-display font-bold text-2xl tracking-wide text-white">JT 360</div>
          <div className="font-mono-tech text-[10px] text-[#8A2BE2] uppercase">Grave. Edite. Compartilhe.</div>
        </div>
      )}
    </div>
  );
};
