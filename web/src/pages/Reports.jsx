import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { money, number } from '../lib/format';
import { ErrorBox, LoadingBlock, PageHead, Stat } from '../components/UI';
import { Bars, Donut, TrendChart } from '../components/Charts';

export default function Reports() {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [range, setRange] = useState({ from: monthAgo, to: today });
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setError(null);
    api(`/business/reports?from=${range.from}&to=${range.to}`).then(setData).catch(setError);
  }, [range]);

  return (
    <div>
      <PageHead
        title="Reports"
        subtitle="Every figure below is calculated from records in this workspace."
        actions={(
          <div className="row">
            <input className="input" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            <span className="muted small">to</span>
            <input className="input" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
          </div>
        )}
      />

      {error ? <ErrorBox error={error} /> : !data ? <LoadingBlock /> : (
        <div className="stack">
          <div className="grid four">
            <Stat label="Paid sales" value={money(data.totals.sales)} icon="receipt" />
            <Stat label="Paid invoices" value={money(data.totals.invoiced_paid)} icon="file" />
            <Stat label="Expenses" value={money(data.totals.expenses)} icon="wallet" />
            <Stat label="Profit" value={money(data.totals.profit)} foot="Sales + paid invoices − expenses" accent icon="chart" />
          </div>

          <div className="card">
            <div className="card-title"><h3>Daily cash movement</h3><span className="tiny muted">{data.from} → {data.to}</span></div>
            {data.daily.length === 0 ? (
              <p className="small muted">No activity in this range.</p>
            ) : (
              <TrendChart
                data={data.daily.map((d) => ({ label: d.day.slice(5), sales: Number(d.sales), expenses: Number(d.expenses) }))}
                series={[{ key: 'sales', name: 'Sales', color: '#2f7bff' }, { key: 'expenses', name: 'Expenses', color: '#8b5cf6' }]}
              />
            )}
          </div>

          <div className="grid two">
            <div className="card">
              <div className="card-title"><h3>Top items by revenue</h3></div>
              {data.topProducts.length === 0 ? (
                <p className="small muted">No paid sales in this period.</p>
              ) : (
                <>
                  <Bars
                    data={data.topProducts.map((p) => ({ label: p.description.slice(0, 16), revenue: Number(p.revenue) }))}
                    series={[{ key: 'revenue', name: 'Revenue', color: '#2f7bff' }]}
                  />
                  <div className="table-wrap mt">
                    <table className="table">
                      <thead><tr><th>Item</th><th className="right">Qty</th><th className="right">Revenue</th></tr></thead>
                      <tbody>
                        {data.topProducts.map((p) => (
                          <tr key={p.description}><td>{p.description}</td><td className="num">{number(p.qty)}</td><td className="num">{money(p.revenue)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
            <div className="card">
              <div className="card-title"><h3>Where the money went</h3></div>
              {data.expenseBreakdown.length === 0 ? (
                <p className="small muted">No expenses in this period.</p>
              ) : (
                <Donut data={data.expenseBreakdown.map((e) => ({ name: e.category, value: Number(e.total) }))} />
              )}
              <div className="row between mt"><span className="small muted">Outstanding invoices</span><strong>{money(data.totals.outstanding)}</strong></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
