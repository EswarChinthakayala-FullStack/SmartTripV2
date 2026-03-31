import React from "react";

/*
  SmartTripAI — Filled Logo Mark
  ────────────────────────────────
  Solid filled icon inspired by Claude's logomark style.
  Concept: A filled circle containing a bold compass-pin hybrid —
  a sharp north arrow tapering into a teardrop location pin base,
  flanked by two subtle sweep arcs. Heavy, readable at any size,
  professional, and immediately communicates "navigation + AI travel."
*/

const Logo = ({
  size = 32,
  animated = true,
  showText = false,
  textSize = "sm",
  variant = "default", // "default" | "light" | "dark" | "flat"
  className = "",
}) => {
  const palettes = {
    default: { bg: "#d97757", mark: "#ffffff",     sub: "rgba(255,255,255,0.30)", text: "#1a1816" },
    light:   { bg: "#faf8f0", mark: "#d97757",     sub: "rgba(217,119,87,0.25)", text: "#1a1816" },
    dark:    { bg: "#1a1816", mark: "#d97757",     sub: "rgba(217,119,87,0.22)", text: "#f0ede6" },
    flat:    { bg: "transparent", mark: "#d97757", sub: "rgba(217,119,87,0.22)", text: "#1a1816" },
  };

  const p = palettes[variant] || palettes.default;
  const textSizeMap = { xs: "text-[11px]", sm: "text-[13px]", md: "text-[16px]", lg: "text-[22px]" };

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">

          {/* Filled background */}
          {variant !== "flat" && <circle cx="50" cy="50" r="50" fill={p.bg} />}

          {/* Inner guide ring */}
          <circle cx="50" cy="50" r="36" stroke={p.sub} strokeWidth="1.5" fill="none" />

          {/* Cardinal dots */}
          <circle cx="50" cy="14"  r="2.8" fill={p.mark} opacity="1"    style={animated ? { animation: "lgFade 0.3s 0.1s both" } : {}} />
          <circle cx="86" cy="50"  r="2"   fill={p.mark} opacity="0.35" style={animated ? { animation: "lgFade 0.3s 0.15s both" } : {}} />
          <circle cx="50" cy="86"  r="2"   fill={p.mark} opacity="0.35" style={animated ? { animation: "lgFade 0.3s 0.15s both" } : {}} />
          <circle cx="14" cy="50"  r="2"   fill={p.mark} opacity="0.35" style={animated ? { animation: "lgFade 0.3s 0.15s both" } : {}} />

          {/*
            Hero: compass-arrow + location-pin hybrid
            Sharp arrowhead at top → body widens then tapers → rounded pin tip at bottom
          */}
          <path
            d="M50 18 L63 46 C63 46 58 43 58 50 C58 58 55 63 54 69 C53 73 51.5 77 50 79 C48.5 77 47 73 46 69 C45 63 42 58 42 50 C42 43 37 46 37 46 Z"
            fill={p.mark}
            style={animated ? { animation: "lgMark 0.55s 0.2s cubic-bezier(0.34,1.56,0.64,1) both" } : {}}
          />

          {/* Left sweep arc */}
          <path d="M21 40 Q33 27 42 38" stroke={p.sub} strokeWidth="2.5" strokeLinecap="round" fill="none"
            style={animated ? { animation: "lgArc 0.4s 0.55s both" } : {}} />

          {/* Right sweep arc */}
          <path d="M58 38 Q67 27 79 40" stroke={p.sub} strokeWidth="2.5" strokeLinecap="round" fill="none"
            style={animated ? { animation: "lgArc 0.4s 0.65s both" } : {}} />

          {/* Centre pivot ring */}
          <circle cx="50" cy="50" r="5"
            fill={variant === "flat" || variant === "light" ? "#faf8f0" : p.bg}
            style={animated ? { animation: "lgFade 0.3s 0.3s both" } : {}} />
          <circle cx="50" cy="50" r="2.2"
            fill={p.mark} opacity="0.65"
            style={animated ? { animation: "lgFade 0.3s 0.38s both" } : {}} />
        </svg>

        {/* Glow shadow */}
        {variant === "default" && (
          <div className="absolute inset-0 rounded-full -z-10"
            style={{ boxShadow: "0 4px 18px rgba(217,119,87,0.45), 0 1px 4px rgba(217,119,87,0.25)" }} />
        )}

        <style>{`
          @keyframes lgMark {
            from { opacity:0; transform: translateY(8px) scale(0.88); transform-origin:50% 50%; }
            to   { opacity:1; transform: translateY(0) scale(1); }
          }
          @keyframes lgArc {
            from { opacity:0; stroke-dasharray:44; stroke-dashoffset:44; }
            to   { opacity:1; stroke-dasharray:44; stroke-dashoffset:0; }
          }
          @keyframes lgFade {
            from { opacity:0; }
            to   { opacity:1; }
          }
        `}</style>
      </div>

        
    </div>
  );
};

export default Logo;