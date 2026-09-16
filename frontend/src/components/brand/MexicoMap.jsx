const JALISCO =
  "M96,74 L104,70 L113,72 L120,68 L127,72 L126,80 L121,88 L113,93 L105,92 L99,86 Z";

const MEXICO =
  "M18,22 L26,30 L32,48 L38,58 L44,50 L48,40 L95,30 L140,26 L150,32 L152,42 " +
  "L146,50 L150,58 L162,56 L176,54 L188,56 L196,62 L190,70 L178,72 L168,70 " +
  "L150,78 L132,84 L112,88 L92,88 L72,84 L56,74 L44,64 L36,56 L28,44 L22,32 Z";

const DOTS = Array.from({ length: 90 }, (_, index) => {
  const row = Math.floor(index / 15);
  const col = index % 15;
  return { x: 12 + col * 13, y: 12 + row * 14 };
});

const MexicoMap = ({ className = "" }) => (
  <figure className={`relative m-0 ${className}`}>
    <svg
      viewBox="0 0 210 110"
      role="img"
      aria-label="Mapa de México con Jalisco resaltado"
      className="w-full h-auto"
    >
      <defs>
        <linearGradient id="brandLand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2f2a24" />
          <stop offset="100%" stopColor="#4a4238" />
        </linearGradient>
        <linearGradient id="brandJal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e0972a" />
          <stop offset="100%" stopColor="#c9750f" />
        </linearGradient>
        <radialGradient id="brandGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e0972a" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#e0972a" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g aria-hidden="true">
        {DOTS.map((dot) => (
          <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r="0.9" fill="#ffffff" opacity="0.07" />
        ))}
      </g>

      <path d={MEXICO} fill="url(#brandLand)" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="0.8" />
      <circle cx="112" cy="82" r="26" fill="url(#brandGlow)" aria-hidden="true" />
      <path
        d={JALISCO}
        fill="url(#brandJal)"
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="0.9"
      />
      <circle cx="112" cy="82" r="3.4" fill="#ffffff" />
      <circle cx="112" cy="82" r="6.5" fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="0.9" />
      <text
        x="112"
        y="104"
        textAnchor="middle"
        fill="#ffffff"
        fillOpacity="0.85"
        fontSize="7"
        fontWeight="700"
        letterSpacing="0.6"
      >
        JALISCO
      </text>
    </svg>
  </figure>
);

export default MexicoMap;
