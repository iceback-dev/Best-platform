const PAD = { top: 16, right: 12, bottom: 30, left: 44 };
const VIEW_W = 720;

export function BarChart({
  data = [],
  series = [
    { key: 'income', label: 'Income', color: '#3b7bff' },
    { key: 'expense', label: 'Expenses', color: '#a855f7' },
  ],
  height = 240,
}) {
  if (!data.length) {
    return <div className="empty small">No figures recorded yet. Record sales and expenses to see the trend.</div>;
  }
  const values = data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0));
  const max = Math.max(1, ...values);
  const innerW = VIEW_W - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const groupW = innerW / data.length;
  const barW = Math.max(4, Math.min(18, (groupW - 14) / series.length));
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${VIEW_W} ${height}`} role="img" aria-label="Monthly income and expenses">
        {ticks.map((t) => {
          const y = PAD.top + (height - PAD.top - PAD.bottom) * (1 - t);
          return (
            <g key={t}>
              <line x1={PAD.left} x2={VIEW_W - PAD.right} y1={y} y2={y} stroke="currentColor" strokeOpacity="0.09" />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize="10" fill="currentColor" fillOpacity="0.45">
                {Math.round(max * t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const gx = PAD.left + groupW * i + groupW / 2;
          return (
            <g key={d.month || i}>
              {series.map((s, si) => {
                const v = Number(d[s.key]) || 0;
                const h = (v / max) * innerH;
                const x = gx - (barW * series.length) / 2 + si * barW;
                return (
                  <rect
                    key={s.key}
                    className="bar"
                    x={x}
                    y={PAD.top + innerH - h}
                    width={Math.max(2, barW - 2)}
                    height={Math.max(1, h)}
                    rx={3}
                    fill={s.color}
                  >
                    <title>{`${s.label} ${d.month}: ${v.toFixed(2)}`}</title>
                  </rect>
                );
              })}
              <text x={gx} y={height - 8} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity="0.5">
                {String(d.month || '').slice(2)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="legend" style={{ marginTop: '0.4rem' }}>
        {series.map((s) => (
          <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>
        ))}
      </div>
    </div>
  );
}

export function DonutChart({ data = [], centerValue, centerLabel = '' }) {
  const total = data.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
  if (!total) return <div className="empty small">Nothing to show yet.</div>;
  const R = 70;
  const CIRC = 2 * Math.PI * R;
  let acc = 0;
  const segments = data.map((d) => {
    const v = Number(d.value) || 0;
    const seg = { ...d, dash: (v / total) * CIRC, offset: -(acc / total) * CIRC };
    acc += v;
    return seg;
  });
  return (
    <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
      <svg width={170} height={170} viewBox="0 0 200 200" role="img" aria-label="Breakdown">
        <circle cx="100" cy="100" r={R} fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="20" />
        {segments.map((s) => (
          <circle
            key={s.label}
            cx="100"
            cy="100"
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth="20"
            strokeDasharray={`${s.dash} ${CIRC}`}
            strokeDashoffset={s.offset}
            transform="rotate(-90 100 100)"
          >
            <title>{`${s.label}: ${Number(s.value) || 0}`}</title>
          </circle>
        ))}
      </svg>
      <div className="legend" style={{ marginTop: '0.4rem', flexDirection: 'column', gap: '0.3rem' }}>
        {data.map((d) => (
          <span key={d.label}>
            <i style={{ background: d.color }} />
            {d.label} — {Math.round(((Number(d.value) || 0) / total) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
}
