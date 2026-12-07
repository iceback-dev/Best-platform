import { useCallback, useEffect, useState } from 'react';
import { get, patch, money, dateLabel } from '../../lib/api';
import { useToast, Spinner, Empty } from '../../lib/ui';
import { IconCheck, IconClose, IconShield, IconRefresh, IconMegaphone } from '../../components/Icons';

const TABS = [['verifications', 'Verifications'], ['ads', 'Advertising'], ['packages', 'Ad packages'], ['payments', 'Payments'], ['reports', 'Reports']];
const TONE = { pending: 'badge-warn', approved: 'badge-ok', active: 'badge-ok', rejected: 'badge-bad', suspended: 'badge-bad', expired: '', draft: '' };

export default function AdminGrowth() {
  const { ok, err } = useToast();
  const [tab, setTab] = useState('verifications');
  const [data, setData] = useState({});
  const [notes, setNotes] = useState({});
  const [months, setMonths] = useState({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async (which) => {
    const path = {
      verifications: '/admin/verifications', ads: '/admin/ads', packages: '/admin/ad-packages',
      payments: '/admin/payments', reports: '/admin/reports',
    }[which];
    try {
      const res = await get(path);
      setData((d) => ({ ...d, [which]: res }));
    } catch (e) { err(e.message); }
  }, [err]);

  useEffect(() => { load(tab); }, [tab, load]);

  const act = async (key, fn, message) => {
    setBusy(key);
    try {
      await fn();
      await load(tab);
      ok(message);
    } catch (e) { err(e.message); } finally { setBusy(''); }
  };

  const reviewVerification = (v, action) => act(`v-${v.id}`, () => patch(`/admin/verifications/${v.id}`, {
    action, note: notes[`v-${v.id}`] || '', months: Number(months[`v-${v.id}`] || 12),
  }), `Application ${action === 'approve' ? 'approved' : 'rejected'}.`);

  const reviewAd = (c, action) => act(`ad-${c.id}`, () => patch(`/admin/ads/${c.id}`, {
    action, note: notes[`ad-${c.id}`] || '',
  }), `Campaign ${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'suspended'}.`);

  const reviewPayment = (p, status) => act(`pay-${p.id}`, () => patch(`/admin/payments/${p.id}`, { status }), `Payment ${status}.`);

  const setReport = (r, status) => act(`rep-${r.id}`, () => patch(`/admin/reports/${r.id}`, { status }), `Report ${status}.`);

  return (
    <div className="stack">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
        <div className="row" style={{ gap: '0.5rem' }}><IconShield width="18" height="18" /><strong>Trust, advertising &amp; payments</strong></div>
        <button className="btn btn-ghost btn-sm" onClick={() => load(tab)}><IconRefresh width="14" height="14" /> Refresh</button>
      </div>

      <div className="chip-row">
        {TABS.map(([key, label]) => <button key={key} className={`chip${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>{label}</button>)}
      </div>

      {tab === 'verifications' ? (
        !data.verifications ? <Spinner /> : data.verifications.length ? (
          <div className="stack">
            {data.verifications.map((v) => (
              <div key={v.id} className="card">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem', alignItems: 'flex-start' }}>
                  <div>
                    <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong>{v.userName}</strong>
                      <span className={`badge ${TONE[v.status] || ''}`}>{v.status}</span>
                      <span className="badge badge-violet">{v.kind}</span>
                    </div>
                    <div className="tiny muted">{v.userEmail} · @{v.username || '—'} · submitted {dateLabel(v.submittedAt)}</div>
                    <div className="small" style={{ marginTop: 4 }}>
                      {v.businessName || v.fullName || '—'}
                      {v.registrationNumber ? ` · Reg ${v.registrationNumber}` : ''}
                    </div>
                  </div>
                  <div className="row" style={{ gap: '0.4rem' }}>
                    {v.document && v.document.startsWith('data:image') ? (
                      <a href={v.document} target="_blank" rel="noreferrer"><img src={v.document} alt="Verification document" style={{ width: 90, height: 66, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} /></a>
                    ) : v.document ? (
                      <a className="btn btn-ghost btn-sm" href={v.document} download={`verification-${v.id}.pdf`}>Download PDF</a>
                    ) : <span className="tiny muted">No document</span>}
                  </div>
                </div>
                {v.notes ? <p className="small muted" style={{ marginTop: '0.5rem' }}>{v.notes}</p> : null}
                {v.adminNote ? <p className="tiny muted" style={{ marginTop: 4 }}>Reviewer note: {v.adminNote}</p> : null}
                {v.status === 'pending' ? (
                  <div className="row-wrap" style={{ marginTop: '0.6rem' }}>
                    <input className="input" style={{ maxWidth: 320 }} placeholder="Reviewer note (required to reject)" value={notes[`v-${v.id}`] || ''} onChange={(e) => setNotes((n) => ({ ...n, [`v-${v.id}`]: e.target.value }))} />
                    <label className="field" style={{ maxWidth: 120 }}><span className="label">Months</span>
                      <input className="input" type="number" min="1" max="60" value={months[`v-${v.id}`] || 12} onChange={(e) => setMonths((m) => ({ ...m, [`v-${v.id}`]: e.target.value }))} />
                    </label>
                    <button className="btn btn-primary btn-sm" disabled={busy === `v-${v.id}`} onClick={() => reviewVerification(v, 'approve')}><IconCheck width="14" height="14" /> Approve</button>
                    <button className="btn btn-ghost btn-sm" disabled={busy === `v-${v.id}`} onClick={() => reviewVerification(v, 'reject')}><IconClose width="14" height="14" /> Reject</button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : <Empty title="No verification applications">Applicants will appear here for manual review.</Empty>
      ) : null}

      {tab === 'ads' ? (
        !data.ads ? <Spinner /> : data.ads.length ? (
          <div className="stack">
            {data.ads.map((c) => (
              <div key={c.id} className="card">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem', alignItems: 'flex-start' }}>
                  <div>
                    <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong>{c.name}</strong>
                      <span className={`badge ${TONE[c.status] || ''}`}>{c.status}</span>
                      <span className={`badge ${c.paymentStatus === 'confirmed' ? 'badge-ok' : c.paymentStatus === 'pending' ? 'badge-warn' : 'badge-bad'}`}>payment {c.paymentStatus}</span>
                      <span className="badge">{c.packageName}</span>
                    </div>
                    <div className="tiny muted">{c.advertiser?.name} · {c.advertiser?.email} · {dateLabel(c.startAt)} → {dateLabel(c.endAt)}</div>
                    <div className="small" style={{ marginTop: 4 }}>“{c.headline}” · {money(c.budget)} budget · {c.impressions} views · {c.clicks} clicks</div>
                  </div>
                  {c.creative ? <img src={c.creative} alt="" style={{ width: 96, height: 66, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} /> : <IconMegaphone width="22" height="22" className="muted" />}
                </div>
                {c.description ? <p className="tiny muted" style={{ marginTop: 4 }}>{c.description}</p> : null}
                {c.destination ? <p className="tiny muted mono" style={{ wordBreak: 'break-all' }}>{c.destination}</p> : null}
                {c.reviewNote ? <p className="tiny muted">Note: {c.reviewNote}</p> : null}
                {['pending', 'approved', 'active'].includes(c.status) ? (
                  <div className="row-wrap" style={{ marginTop: '0.6rem' }}>
                    <input className="input" style={{ maxWidth: 320 }} placeholder="Review note" value={notes[`ad-${c.id}`] || ''} onChange={(e) => setNotes((n) => ({ ...n, [`ad-${c.id}`]: e.target.value }))} />
                    <button className="btn btn-primary btn-sm" disabled={busy === `ad-${c.id}` || c.paymentStatus !== 'confirmed'} onClick={() => reviewAd(c, 'approve')}><IconCheck width="14" height="14" /> Approve</button>
                    <button className="btn btn-ghost btn-sm" disabled={busy === `ad-${c.id}`} onClick={() => reviewAd(c, 'reject')}><IconClose width="14" height="14" /> Reject</button>
                    {c.status === 'active' ? <button className="btn btn-ghost btn-sm" disabled={busy === `ad-${c.id}`} onClick={() => reviewAd(c, 'suspend')}>Suspend</button> : null}
                    {c.paymentStatus !== 'confirmed' ? <span className="tiny muted">Confirm the payment first.</span> : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : <Empty title="No advertising campaigns">Submitted campaigns will appear here for review.</Empty>
      ) : null}

      {tab === 'packages' ? (
        !data.packages ? <Spinner /> : (
          <div className="grid grid-2">
            {data.packages.map((p) => (
              <form
                key={p.code}
                className="card stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  act(`pkg-${p.code}`, () => patch(`/admin/ad-packages/${p.code}`, {
                    price: Number(fd.get('price')), days: Number(fd.get('days')),
                    campaignLimit: Number(fd.get('campaignLimit')), creativeLimit: Number(fd.get('creativeLimit')),
                    budgetMax: Number(fd.get('budgetMax')), cpc: Number(fd.get('cpc')),
                    active: fd.get('active') === 'on',
                  }), `${p.name} updated.`);
                }}
              >
                <div className="row-between"><strong>{p.name}</strong><span className="badge">{p.code}</span></div>
                <div className="grid grid-2" style={{ gap: '0.5rem' }}>
                  <label className="field"><span className="label">Price (USD)</span><input className="input" name="price" type="number" step="0.01" defaultValue={p.price} /></label>
                  <label className="field"><span className="label">Duration (days)</span><input className="input" name="days" type="number" defaultValue={p.days} /></label>
                  <label className="field"><span className="label">Campaign limit</span><input className="input" name="campaignLimit" type="number" defaultValue={p.campaignLimit} /></label>
                  <label className="field"><span className="label">Creative limit</span><input className="input" name="creativeLimit" type="number" defaultValue={p.creativeLimit} /></label>
                  <label className="field"><span className="label">Max budget</span><input className="input" name="budgetMax" type="number" step="0.01" defaultValue={p.budgetMax} /></label>
                  <label className="field"><span className="label">Cost per click</span><input className="input" name="cpc" type="number" step="0.01" defaultValue={p.cpc} /></label>
                </div>
                <div className="tiny muted">Placements: {p.placements.join(', ')}</div>
                <label className="row" style={{ gap: '0.45rem' }}><input type="checkbox" name="active" defaultChecked={p.active} /><span className="small">Available to advertisers</span></label>
                <button className="btn btn-ghost btn-sm" disabled={busy === `pkg-${p.code}`}>Save {p.name}</button>
              </form>
            ))}
          </div>
        )
      ) : null}

      {tab === 'payments' ? (
        !data.payments ? <Spinner /> : data.payments.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Account</th><th>For</th><th className="td-right">Amount</th><th>Status</th><th className="td-right">Action</th></tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="mono small">{p.reference}<div className="tiny muted">{dateLabel(p.createdAt)}</div></td>
                    <td className="small">{p.userName}<div className="tiny muted">{p.userEmail}</div></td>
                    <td className="small">{p.kind}<div className="tiny muted">{p.note || '—'}</div></td>
                    <td className="td-right mono small">{money(p.amount)}</td>
                    <td><span className={`badge ${p.status === 'confirmed' ? 'badge-ok' : p.status === 'pending' ? 'badge-warn' : 'badge-bad'}`}>{p.status}</span></td>
                    <td className="td-right">
                      {p.status === 'pending' ? (
                        <div className="row" style={{ justifyContent: 'flex-end', gap: '0.3rem' }}>
                          <button className="btn btn-ghost btn-sm" disabled={busy === `pay-${p.id}`} onClick={() => reviewPayment(p, 'confirmed')}><IconCheck width="13" height="13" /> Confirm</button>
                          <button className="btn btn-ghost btn-sm" disabled={busy === `pay-${p.id}`} onClick={() => reviewPayment(p, 'rejected')}>Reject</button>
                        </div>
                      ) : <span className="tiny muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No payments yet">Plan, advertising and manual payments appear here for confirmation.</Empty>
      ) : null}

      {tab === 'reports' ? (
        !data.reports ? <Spinner /> : data.reports.length ? (
          <div className="stack">
            {data.reports.map((r) => (
              <div key={r.id} className="card">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong className="small">{r.target_type} report · {r.reason}</strong>
                      <span className={`badge ${r.status === 'open' ? 'badge-warn' : 'badge-ok'}`}>{r.status}</span>
                    </div>
                    <div className="tiny muted">{r.reporter || 'anonymous'} · {dateLabel(r.created_at)} · target: {r.target_label || `#${r.target_id}`}</div>
                    {r.note ? <p className="small muted" style={{ marginTop: 4 }}>{r.note}</p> : null}
                  </div>
                  <div className="row" style={{ gap: '0.3rem' }}>
                    <button className="btn btn-ghost btn-sm" disabled={busy === `rep-${r.id}`} onClick={() => setReport(r, 'resolved')}>Resolve</button>
                    <button className="btn btn-ghost btn-sm" disabled={busy === `rep-${r.id}`} onClick={() => setReport(r, 'dismissed')}>Dismiss</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <Empty title="No reports">Reports about posts and profiles will appear here.</Empty>
      ) : null}
    </div>
  );
}
