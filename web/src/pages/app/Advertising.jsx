import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, post, patch, money, dateLabel } from '../../lib/api';
import { useToast, Spinner, Empty, Modal } from '../../lib/ui';
import { ImageInput } from '../../components/SocialBits';
import {
  IconMegaphone, IconCheck, IconClose, IconPlus, IconRefresh, IconWallet, IconShield, IconImage,
} from '../../components/Icons';

const STATUS_TONE = {
  active: 'badge-ok', pending: 'badge-warn', approved: 'badge-blue', draft: '', rejected: 'badge-bad',
  expired: '', suspended: 'badge-bad',
};
const PAY_TONE = { confirmed: 'badge-ok', pending: 'badge-warn', unpaid: '', rejected: 'badge-bad' };
const FILTERS = ['all', 'active', 'pending', 'draft', 'rejected', 'expired'];

function toLocalInput(value) {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(`${value.replace(' ', 'T')}Z`) : value;
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Advertising() {
  const { ok, err } = useToast();
  const [data, setData] = useState(null);
  const [packages, setPackages] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [providers, setProviders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const [mine, pkgData, providerList] = await Promise.all([
        get('/ads/mine'), get('/ad-packages'), get('/payments/providers'),
      ]);
      setData(mine);
      setPackages(pkgData.packages);
      setPlacements(pkgData.placements);
      setProviders(providerList);
    } catch (e) { err(e.message); }
  }, [err]);

  useEffect(() => { load(); }, [load]);

  const labelFor = useMemo(() => Object.fromEntries(placements.map((p) => [p.code, p.label])), [placements]);
  const packageByCode = useMemo(() => Object.fromEntries(packages.map((p) => [p.code, p])), [packages]);

  const openNew = (pkg) => {
    const start = new Date();
    const end = new Date(start.getTime() + pkg.days * 864e5);
    setEditing(null);
    setForm({
      packageCode: pkg.code, name: '', headline: '', description: '', destination: '', targetAudience: '',
      placements: pkg.placements.slice(0, 1), budget: Math.min(20, pkg.budgetMax),
      startAt: toLocalInput(start), endAt: toLocalInput(end), creative: null,
    });
    setOpen(true);
  };

  const openEdit = (campaign) => {
    setEditing(campaign);
    setForm({
      packageCode: campaign.packageCode, name: campaign.name, headline: campaign.headline,
      description: campaign.description, destination: campaign.destination, targetAudience: campaign.targetAudience,
      placements: campaign.placements, budget: campaign.budget,
      startAt: toLocalInput(campaign.startAt), endAt: toLocalInput(campaign.endAt), creative: campaign.creative,
    });
    setOpen(true);
  };

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const choosePackage = (code) => {
    const pkg = packageByCode[code];
    if (!pkg) return;
    const start = new Date();
    setForm((f) => ({
      ...f, packageCode: code, placements: pkg.placements.slice(0, 1),
      budget: Math.min(f.budget || 20, pkg.budgetMax), endAt: toLocalInput(new Date(start.getTime() + pkg.days * 864e5)),
    }));
  };

  const togglePlacement = (code) => {
    setForm((f) => ({
      ...f,
      placements: f.placements.includes(code) ? f.placements.filter((p) => p !== code) : [...f.placements, code],
    }));
  };

  const saveCampaign = async (e) => {
    e.preventDefault();
    setBusy('save');
    try {
      const payload = {
        ...form,
        startAt: form.startAt ? new Date(form.startAt).toISOString() : undefined,
        endAt: form.endAt ? new Date(form.endAt).toISOString() : undefined,
      };
      if (editing) await patch(`/ads/${editing.id}`, payload);
      else await post('/ads', payload);
      ok(editing ? 'Campaign updated.' : 'Draft campaign created.');
      setOpen(false);
      await load();
    } catch (error) { err(error.message); } finally { setBusy(''); }
  };

  const submitCampaign = async (campaign) => {
    setBusy(`submit-${campaign.id}`);
    try {
      const res = await post(`/ads/${campaign.id}/submit`);
      ok(res.note || 'Campaign submitted.');
      await load();
    } catch (error) { err(error.message); } finally { setBusy(''); }
  };

  if (!data) return <Spinner label="Loading advertising manager" />;

  const { summary, campaigns, payments, plan } = data;
  const pkg = form ? packageByCode[form.packageCode] : null;
  const shown = filter === 'all' ? campaigns : campaigns.filter((c) => c.status === filter);
  const activeLimit = plan.limits.ads_active;

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">ICEBACK Advertising</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Advertising manager</h1>
          <p className="small muted">Create campaigns, pay for a package and track real impressions and clicks.</p>
        </div>
        <div className="row-wrap">
          <Link to="/app/studio" className="btn btn-ghost btn-sm"><IconImage width="15" height="15" /> Ad studio</Link>
          <button className="btn btn-ghost btn-sm" onClick={load}><IconRefresh width="15" height="15" /> Refresh</button>
        </div>
      </div>

      <div className="notice notice-info">
        <IconShield width="17" height="17" style={{ flex: 'none', marginTop: 2 }} />
        <span className="small">
          Your <b>{plan.name}</b> plan allows <b>{activeLimit < 0 ? 'unlimited' : activeLimit}</b> active ad campaign(s).
          A campaign only goes live after its payment is confirmed and an administrator reviews the creative.
          Statistics below count only real events recorded by this platform — nothing is estimated.
        </span>
      </div>

      <div className="grid grid-4">
        {[
          ['Campaigns', summary.total], ['Active', summary.active], ['Pending review', summary.pending],
          ['Expired', summary.expired], ['Paid', money(summary.paid)], ['Budget remaining', money(summary.remaining)],
          ['Impressions', summary.impressions], ['Clicks', summary.clicks],
          ['Unique reach', summary.reach], ['Click-through rate', `${summary.ctr}%`],
        ].map(([label, value]) => (
          <div key={label} className="card kpi"><span className="kpi-label">{label}</span><span className="kpi-value">{value}</span></div>
        ))}
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
        <strong>Advertising packages</strong>
        <span className="tiny muted">Prices in USD · every package shows its exact expiry date before you pay.</span>
      </div>
      <div className="grid grid-3">
        {packages.map((p) => (
          <div key={p.code} className="card stack" style={{ gap: '0.5rem' }}>
            <div className="row-between">
              <strong>{p.name}</strong>
              <span className="badge badge-violet">{p.days} days</span>
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>${p.price}<span className="small muted"> / campaign</span></div>
            <ul className="plan-features">
              {p.features.map((f) => <li key={f}><IconCheck />{f}</li>)}
            </ul>
            <div className="tiny muted">
              Placements: {p.placements.map((c) => labelFor[c] || c).join(', ')}
            </div>
            <button className="btn btn-primary btn-sm btn-block" style={{ marginTop: 'auto' }} onClick={() => openNew(p)}>
              <IconPlus width="14" height="14" /> Create campaign
            </button>
          </div>
        ))}
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
        <strong>Your campaigns</strong>
        <div className="chip-row">
          {FILTERS.map((f) => <button key={f} className={`chip${filter === f ? ' active' : ''}`} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
      </div>

      {shown.length ? (
        <div className="stack">
          {shown.map((c) => (
            <div key={c.id} className="card">
              <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem', alignItems: 'flex-start' }}>
                <div>
                  <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{c.name}</strong>
                    <span className={`badge ${STATUS_TONE[c.status] || ''}`}>{c.status}</span>
                    <span className={`badge ${PAY_TONE[c.paymentStatus] || ''}`}>payment {c.paymentStatus}</span>
                    <span className="badge">{c.packageName}</span>
                  </div>
                  <div className="tiny muted" style={{ marginTop: 3 }}>
                    {dateLabel(c.startAt)} → {dateLabel(c.endAt)}
                    {c.daysLeft !== null && c.status === 'active' ? ` · ${c.daysLeft} days left` : ''}
                    {' · '}budget {money(c.budget)} · spend {money(c.spend)} · {money(c.budgetRemaining)} left
                  </div>
                </div>
                <div className="row" style={{ gap: '0.35rem' }}>
                  {['draft', 'rejected'].includes(c.status) ? (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>Edit</button>
                      <button className="btn btn-primary btn-sm" disabled={busy === `submit-${c.id}`} onClick={() => submitCampaign(c)}>
                        {busy === `submit-${c.id}` ? 'Submitting…' : 'Submit for review'}
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
              <div className="grid grid-4" style={{ marginTop: '0.7rem', gap: '0.5rem' }}>
                {[['Impressions', c.impressions], ['Clicks', c.clicks], ['Unique reach', c.reach], ['CTR', `${c.ctr}%`]].map(([l, v]) => (
                  <div key={l} className="card-flat" style={{ padding: '0.5rem 0.65rem', borderRadius: 10, background: 'var(--surface-2)' }}>
                    <div className="tiny muted">{l}</div><div style={{ fontWeight: 700 }}>{v}</div>
                  </div>
                ))}
              </div>
              <div className="tiny muted" style={{ marginTop: '0.55rem' }}>
                Headline: “{c.headline}” · Placements: {c.placements.map((p) => labelFor[p] || p).join(', ')}
                {c.destination ? ` · Link: ${c.destination}` : ''}
              </div>
              {c.reviewNote ? <p className="small" style={{ marginTop: '0.4rem', color: c.status === 'rejected' ? '#ffb3b5' : 'var(--text-soft)' }}>Reviewer note: {c.reviewNote}</p> : null}
            </div>
          ))}
        </div>
      ) : <Empty title="No campaigns here"><span>Create a campaign above. Drafts stay private until you submit them.</span></Empty>}

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="row" style={{ gap: '0.5rem' }}><IconWallet width="17" height="17" /><strong className="small">Payments</strong></div>
          {payments.length ? (
            <div className="stack" style={{ gap: '0.5rem', marginTop: '0.6rem' }}>
              {payments.map((p) => (
                <div key={p.id} className="row-between" style={{ gap: '0.5rem' }}>
                  <div>
                    <div className="small mono">{p.reference}</div>
                    <div className="tiny muted">{dateLabel(p.createdAt)} · {p.note || p.kind}</div>
                  </div>
                  <div className="row" style={{ gap: '0.4rem' }}>
                    <span className="small">{money(p.amount)}</span>
                    <span className={`badge ${PAY_TONE[p.status] || ''}`}>{p.status}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="small muted" style={{ marginTop: '0.5rem' }}>No advertising payments yet.</p>}
        </div>

        <div className="card">
          <strong className="small">Payment integrations</strong>
          <div className="stack" style={{ gap: '0.55rem', marginTop: '0.6rem' }}>
            {providers.map((p) => (
              <div key={p.code}>
                <div className="row-between">
                  <span className="small">{p.name}</span>
                  <span className={`badge ${p.connected ? 'badge-ok' : 'badge-bad'}`}>{p.connected ? 'CONNECTED' : 'NOT CONNECTED'}</span>
                </div>
                <div className="tiny muted">{p.note}</div>
              </div>
            ))}
          </div>
          <a href="tel:+263788377887" className="btn btn-ghost btn-sm btn-block" style={{ marginTop: '0.7rem' }}>Confirm a payment · +263 78 837 7887</a>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit campaign' : 'Create campaign'}>
        {form && pkg ? (
          <form className="stack" onSubmit={saveCampaign}>
            <div className="grid grid-2" style={{ gap: '0.6rem' }}>
              <label className="field"><span className="label">Package</span>
                <select className="select" value={form.packageCode} onChange={(e) => choosePackage(e.target.value)} disabled={!!editing}>
                  {packages.map((p) => <option key={p.code} value={p.code}>{p.name} — ${p.price} / {p.days} days</option>)}
                </select>
              </label>
              <label className="field"><span className="label">Campaign name</span>
                <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} required maxLength={120} />
              </label>
            </div>
            <label className="field"><span className="label">Headline</span>
              <input className="input" value={form.headline} onChange={(e) => set('headline', e.target.value)} required maxLength={120} placeholder="What should people see first?" />
            </label>
            <label className="field"><span className="label">Description</span>
              <textarea className="textarea" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={300} />
            </label>
            <div className="grid grid-2" style={{ gap: '0.6rem' }}>
              <label className="field"><span className="label">Destination link</span>
                <input className="input" value={form.destination} onChange={(e) => set('destination', e.target.value)} placeholder="https:// or tel:" maxLength={600} />
              </label>
              <label className="field"><span className="label">Target audience</span>
                <input className="input" value={form.targetAudience} onChange={(e) => set('targetAudience', e.target.value)} placeholder="e.g. Harare builders" maxLength={200} />
              </label>
            </div>
            <div className="field">
              <span className="label">Placements</span>
              <div className="row-wrap">
                {pkg.placements.map((code) => (
                  <button type="button" key={code} className={`chip${form.placements.includes(code) ? ' active' : ''}`} onClick={() => togglePlacement(code)}>
                    {labelFor[code] || code}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-3" style={{ gap: '0.6rem' }}>
              <label className="field"><span className="label">Budget (max ${pkg.budgetMax})</span>
                <input className="input" type="number" min="1" max={pkg.budgetMax} step="0.01" value={form.budget} onChange={(e) => set('budget', e.target.value)} required />
              </label>
              <label className="field"><span className="label">Starts</span>
                <input className="input" type="datetime-local" value={form.startAt} onChange={(e) => set('startAt', e.target.value)} required />
              </label>
              <label className="field"><span className="label">Ends (max {pkg.days} days)</span>
                <input className="input" type="datetime-local" value={form.endAt} onChange={(e) => set('endAt', e.target.value)} required />
              </label>
            </div>
            <ImageInput label="Poster / creative (optional)" value={form.creative} onChange={(v) => set('creative', v)} hint="Square or landscape images work best." />
            <div className="notice notice-info">
              <IconMegaphone width="16" height="16" style={{ flex: 'none', marginTop: 2 }} />
              <span className="small">
                Package price: <b>${pkg.price}</b>. On submit you get a payment reference; the campaign goes live only after that payment is confirmed and a human reviews the creative.
                Expiry: <b>{dateLabel(form.endAt)}</b>.
              </span>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : editing ? 'Save changes' : 'Save draft'}</button>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
