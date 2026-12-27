// Illustration standing in for a client's inspiration photo on the home page example.
export function SampleNailsImage({ className }: { className?: string }) {
  const nails = [
    { x: 30, y: 62, h: 86, r: -14 },
    { x: 62, y: 38, h: 100, r: -5 },
    { x: 96, y: 30, h: 106, r: 2 },
    { x: 130, y: 40, h: 98, r: 9 },
    { x: 160, y: 72, h: 80, r: 17 },
  ];
  return (
    <svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label="איור של ציפורניים ארוכות בצורת אלמונד עם כרום ואבנים">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6eef1" />
          <stop offset="1" stopColor="#e9dbe1" />
        </linearGradient>
        <linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7e9ef" />
          <stop offset="0.45" stopColor="#c98fa9" />
          <stop offset="0.6" stopColor="#fbeff4" />
          <stop offset="1" stopColor="#9c1d5b" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#bg)" />
      {nails.map((n, i) => (
        <g key={i} transform={`rotate(${n.r} ${n.x + 14} ${n.y + n.h})`}>
          <rect x={n.x + 2} y={n.y + n.h - 30} width="24" height="80" rx="12" fill="#e7c9b5" />
          <path
            d={`M${n.x} ${n.y + n.h} L${n.x} ${n.y + 26} Q${n.x + 14} ${n.y - 6} ${n.x + 28} ${n.y + 26} L${n.x + 28} ${n.y + n.h} Z`}
            fill="url(#chrome)"
            stroke="#ffffff"
            strokeOpacity="0.6"
          />
          {(i === 1 || i === 3) && (
            <g fill="#ffffff" stroke="#c98fa9" strokeWidth="0.8">
              <circle cx={n.x + 14} cy={n.y + n.h - 18} r="3.2" />
              <circle cx={n.x + 14} cy={n.y + n.h - 28} r="2.2" />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}
