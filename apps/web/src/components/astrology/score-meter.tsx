/** A ring that fills to `value / max`, with the score in the middle. */
export function ScoreMeter({ value, max, label }: { value: number; max: number; label: string }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const r = 52;
  const circumference = 2 * Math.PI * r;
  // Below 18 of 36 is traditionally not recommended; 18–24 acceptable.
  const tone = ratio < 0.5 ? '#b91c1c' : ratio < 0.69 ? '#b45309' : '#15803d';
  return (
    <figure className="flex flex-col items-center" role="img" aria-label={label}>
      <svg width="140" height="140" viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={r} fill="none" stroke="hsl(var(--border) / 0.5)" strokeWidth="12" />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${circumference * ratio} ${circumference}`}
          transform="rotate(-90 70 70)"
        />
        <text x="70" y="68" textAnchor="middle" className="fill-foreground" style={{ font: '800 30px var(--font-display, serif)' }}>
          {value}
        </text>
        <text x="70" y="90" textAnchor="middle" style={{ font: '600 12px sans-serif', fill: '#6b7280' }}>
          / {max}
        </text>
      </svg>
      <figcaption className="mt-2 text-sm font-bold" style={{ color: tone }}>
        {label}
      </figcaption>
    </figure>
  );
}
