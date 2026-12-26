export function ScenarioIllustration({ kind }: { kind?: string }) {
  if (kind === "library_desk" || !kind) {
    return (
      <svg
        viewBox="0 0 420 220"
        className="h-auto w-full max-w-md rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100"
        role="img"
        aria-label="Illustration of a campus library welcome desk with bookshelves and study tables"
      >
        {/* Floor */}
        <rect x="0" y="176" width="420" height="44" fill="#e2e8f0" />
        {/* Bookshelves background */}
        <rect x="30" y="34" width="90" height="142" rx="4" fill="#cbd5e1" />
        <rect x="38" y="46" width="74" height="22" rx="2" fill="#94a3b8" />
        <rect x="42" y="48" width="9" height="20" rx="1" fill="#1d4ed8" />
        <rect x="53" y="50" width="8" height="18" rx="1" fill="#3b82f6" />
        <rect x="63" y="48" width="11" height="20" rx="1" fill="#0f172a" />
        <rect x="76" y="52" width="10" height="16" rx="1" fill="#64748b" />
        <rect x="88" y="47" width="10" height="21" rx="1" fill="#1e40af" />

        <rect x="38" y="82" width="74" height="22" rx="2" fill="#94a3b8" />
        <rect x="42" y="85" width="12" height="19" rx="1" fill="#475569" />
        <rect x="56" y="84" width="9" height="20" rx="1" fill="#1d4ed8" />
        <rect x="67" y="87" width="11" height="17" rx="1" fill="#60a5fa" />
        <rect x="80" y="84" width="10" height="20" rx="1" fill="#334155" />

        <rect x="38" y="118" width="74" height="22" rx="2" fill="#94a3b8" />
        <rect x="44" y="121" width="10" height="19" rx="1" fill="#1e3a8a" />
        <rect x="56" y="120" width="12" height="20" rx="1" fill="#64748b" />
        <rect x="70" y="123" width="8" height="17" rx="1" fill="#2563eb" />

        {/* Arch window */}
        <path d="M295 140 V76 a42 42 0 0 1 84 0 v64 z" fill="#dbeafe" stroke="#94a3b8" strokeWidth="3" />
        <line x1="337" y1="34" x2="337" y2="140" stroke="#94a3b8" strokeWidth="2" />
        <line x1="295" y1="90" x2="379" y2="90" stroke="#94a3b8" strokeWidth="2" />

        {/* Welcome Desk */}
        <rect x="148" y="128" width="136" height="52" rx="6" fill="#0f172a" />
        <rect x="140" y="122" width="152" height="10" rx="4" fill="#1d4ed8" />
        <rect x="176" y="144" width="80" height="20" rx="3" fill="#1e293b" />
        <text x="216" y="158" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="600" fontFamily="sans-serif">
          LIBRARY DESK
        </text>

        {/* Guide figure */}
        <circle cx="216" cy="84" r="14" fill="#334155" />
        <path d="M192 122 c0 -18 11 -26 24 -26 s24 8 24 26" fill="#1e40af" />

        {/* Hanging lamp */}
        <line x1="216" y1="0" x2="216" y2="26" stroke="#475569" strokeWidth="2" />
        <path d="M196 36 a20 12 0 0 1 40 0 z" fill="#0f172a" />
        <ellipse cx="216" cy="36" rx="18" ry="4" fill="#fef08a" opacity="0.85" />

        {/* Signpost */}
        <rect x="158" y="96" width="22" height="26" rx="2" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
        <line x1="162" y1="104" x2="176" y2="104" stroke="#1d4ed8" strokeWidth="2" />
        <line x1="162" y1="110" x2="174" y2="110" stroke="#94a3b8" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 420 200"
      className="h-auto w-full max-w-md rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-blue-50"
      role="img"
      aria-label="Campus scene illustration"
    >
      <rect x="0" y="155" width="420" height="45" fill="#e2e8f0" />
      <rect x="110" y="65" width="200" height="90" rx="6" fill="#cbd5e1" />
      <polygon points="95,65 210,20 325,65" fill="#0f172a" />
      <rect x="188" y="105" width="44" height="50" rx="3" fill="#1d4ed8" />
    </svg>
  );
}

export function WaveformBars({ active, color = "bg-blue-600" }: { active: boolean; color?: string }) {
  const heights = [0.4, 0.75, 1, 0.6, 0.9, 0.5, 0.8, 0.45, 0.7];
  return (
    <div className="flex h-8 items-end justify-center gap-1" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={`w-1.5 rounded-full transition-all ${color} ${active ? "animate-sound-bar" : "opacity-35"}`}
          style={{
            height: `${Math.round(h * 100)}%`,
            animationDelay: `${i * 0.08}s`,
          }}
        />
      ))}
    </div>
  );
}
