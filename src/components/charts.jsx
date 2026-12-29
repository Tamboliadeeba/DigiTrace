import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const COLORS = ['#F5C84C', '#27C5F5', '#A9D8FF', '#1769AA', '#FFFFFF'];
const tip = { contentStyle: { background: '#0B2345', border: '1px solid #27C5F5', borderRadius: 8 }, itemStyle: { color: '#fff' }, labelStyle: { color: '#A9D8FF' } };
const axis = { stroke: '#A9D8FF', fontSize: 11, tickLine: false };

export function Lines({ data, x, keys, height = 220 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: -18, right: 8, top: 8 }}>
        <CartesianGrid stroke="#1769AA44" />
        <XAxis dataKey={x} {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tip} />
        {keys.map(([key, name], i) => <Area key={key} dataKey={key} name={name} stroke={['#27C5F5', '#F5C84C'][i]} fill={['#27C5F5', '#F5C84C'][i]} fillOpacity={0.15} strokeWidth={2} dot isAnimationActive={false} />)}
      </AreaChart>
    </ResponsiveContainer>
  );
}
export function Bars({ data, x, y, height = 180, horizontal }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 10 : -18, right: 8 }}>
        {horizontal ? <><XAxis type="number" {...axis} allowDecimals={false} /><YAxis type="category" dataKey={x} width={150} {...axis} /></>
          : <><XAxis dataKey={x} {...axis} /><YAxis {...axis} /></>}
        <Tooltip {...tip} cursor={{ fill: '#27C5F511' }} />
        <Bar dataKey={y} fill="#27C5F5" radius={3} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
export function Donut({ data, center }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="donut">
      <div>
        <PieChart width={170} height={170}>
          <Pie data={total ? data : [{ value: 1 }]} dataKey="value" innerRadius={55} outerRadius={80} stroke="none" isAnimationActive={false}>
            {(total ? data : [0]).map((_, i) => <Cell key={i} fill={total ? COLORS[i % 5] : '#1769AA55'} />)}
          </Pie>
          {total > 0 && <Tooltip {...tip} />}
        </PieChart>
        <strong>{center ?? total}</strong>
      </div>
      <ul>{data.map((d, i) => <li key={d.name}><i style={{ background: COLORS[i % 5] }} />{d.name}<b>{total ? Math.round((d.value / total) * 100) : 0}%</b></li>)}</ul>
    </div>
  );
}
