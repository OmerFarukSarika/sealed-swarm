/** Each sealed run is a dot; the band is min–max, the bar is the mean, the flag is the real outcome. */
export function Distribution({
  probs,
  meanBps,
  outcome,
}: {
  probs: number[];
  meanBps: number | null;
  outcome: boolean | null;
}) {
  const W = 640;
  const H = 96;
  const pad = 24;
  const x = (bps: number) => pad + ((W - 2 * pad) * bps) / 10000;
  const min = probs.length ? Math.min(...probs) : null;
  const max = probs.length ? Math.max(...probs) : null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Distribution of sealed run probabilities">
      <line x1={x(0)} x2={x(10000)} y1={52} y2={52} stroke="var(--line)" strokeWidth={2} />
      {[0, 2500, 5000, 7500, 10000].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={47} y2={57} stroke="var(--line)" />
          <text x={x(t)} y={78} textAnchor="middle" fontSize={11} fill="var(--muted)" fontFamily="var(--font-plex-mono)">
            {t / 100}%
          </text>
        </g>
      ))}
      {min !== null && max !== null && (
        <rect x={x(min)} y={44} width={Math.max(2, x(max) - x(min))} height={16} rx={8} fill="var(--seal-soft)" />
      )}
      {probs.map((p, i) => (
        <circle key={i} cx={x(p)} cy={52} r={6} fill="var(--seal)" fillOpacity={0.85} stroke="var(--panel)" strokeWidth={2} />
      ))}
      {meanBps !== null && (
        <g>
          <line x1={x(meanBps)} x2={x(meanBps)} y1={30} y2={64} stroke="var(--ink)" strokeWidth={2} />
          <text x={x(meanBps)} y={24} textAnchor="middle" fontSize={12} fill="var(--ink)" fontFamily="var(--font-plex-mono)">
            mean {(meanBps / 100).toFixed(1)}%
          </text>
        </g>
      )}
      {outcome !== null && (
        <text x={x(outcome ? 10000 : 0)} y={94} textAnchor={outcome ? "end" : "start"} fontSize={11} fill="var(--ok)">
          outcome: {outcome ? "YES" : "NO"}
        </text>
      )}
    </svg>
  );
}
