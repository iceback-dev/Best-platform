import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const PALETTE = ['#2f7bff', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444', '#14b8a6', '#e879f9'];

function tooltipStyle() {
  return {
    contentStyle: {
      background: 'var(--surface)',
      border: '1px solid var(--line)',
      borderRadius: 10,
      fontSize: 12,
      color: 'var(--text)',
    },
    labelStyle: { color: 'var(--muted)' },
  };
}

export function TrendChart({ data, xKey = 'label', series = [], height = 240, type = 'area' }) {
  const Chart = type === 'line' ? LineChart : AreaChart;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Chart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color || PALETTE[i]} stopOpacity={0.35} />
              <stop offset="100%" stopColor={s.color || PALETTE[i]} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
        <XAxis dataKey={xKey} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip {...tooltipStyle()} />
        {series.map((s, i) => (type === 'line' ? (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name || s.key} stroke={s.color || PALETTE[i]} strokeWidth={2} dot={false} />
        ) : (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name || s.key}
            stroke={s.color || PALETTE[i]}
            fill={`url(#grad-${s.key})`}
            strokeWidth={2}
          />
        )))}
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />}
      </Chart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, xKey = 'label', series = [], height = 240 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
        <XAxis dataKey={xKey} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip {...tooltipStyle()} />
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name || s.key} fill={s.color || PALETTE[i]} radius={[6, 6, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, nameKey = 'name', valueKey = 'value', height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="58%" outerRadius="85%" paddingAngle={2}>
          {data.map((entry, i) => <Cell key={entry[nameKey]} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip {...tooltipStyle()} />
        <Legend wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
