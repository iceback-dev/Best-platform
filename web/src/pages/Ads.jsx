import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { date, money, number, daysLeft } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead, Stat } from '../components/UI';
import Uploader from '../components/Uploader';
import Icon from '../components/Icon';

const PLACEMENTS = [
  { value: 'home', label: 'Website homepage' },
  { value: 'feed', label: 'Content feed' },
  { value: 'marketplace', label: 'Marketplace' },
  { value: 'directory', label: 'Business directory' },
  { value: 'search', label: 'Sponsored search' },
];

export default function Ads() {
  const { company } = useAuth();
  const toast = useToast();
  const [packages, setPackages] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [form, setForm] = useState({
    name: '', headline: '', body: '', image_url: '', destination_url: '', placement: 'home', package_code: '', start_date: '',
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    api('/ads/packages').then((d) => setPackages(d.items)).catch(() => {});
  }, []);

  useEffect(() => {
    setError(null);
    api('/ads/campaigns').then(setData).catch(setError);
  }, [tick]);

  const selectedPackage = packages.find((p) => p.code === form.package_code);
  const allowedPlacements = selectedPackage ? PLACEMENTS.filter((p) => selectedPackage.placements.includes(p.value)) : PLACEMENTS;

  const startCreate = () => {
    setForm({
      name: '', headline: '', body: '', image_url: '', destination_url: '',
      placement: 'home', package_code: packages[0]?.code || '', start_date: new Date().toISOString().slice(0, 10),
    });
    setFormError(null);
    setOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const res = await api('/ads/campaigns', { method: 'POST', body: { ...form, company_id: company?.id } });
      setOpen(false);
      setTick((t) => t + 1);
      if (res.payment) {
        setPaymentInfo({ payment: res.payment, pack: res.package, campaign: res.item });
      } else {
        toast.success('Campaign submitted for review.');
      }
    } catch (err) {
      setFormError(err);
    } finally {
      setBusy(false);
    }
  };

  const renew = async (campaign) => {
    if (!window.confirm('Renew this campaign? A new payment record will be created for the same package.')) return;
    try {
      const res = await api(`/ads/campaigns/${campaign.id}/renew`, { method: 'POST' });
      setPaymentInfo({ payment: res.payment, pack: packages.find((p) => p.code === campaign.package_code), campaign });
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  const openReport = async (campaign) => {
    try {
      setReport(await api(`/ads/campaigns/${campaign.id}/report`));
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead
        title="Advertising manager"
        subtitle="Create real campaigns. Impressions and clicks are only counted when the platform records them."
        actions={<button className="btn btn-primary" onClick={startCreate}><Icon name="plus" size={16} /> New campaign</button>}
      />

      {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} /> : !data ? <LoadingBlock /> : (
        <div className="stack">
          <div className="grid four">
            <Stat label="Campaigns" value={number(data.items.length)} foot="all time" icon="megaphone" />
            <Stat label="Active now" value={number(data.items.filter((c) => c.status === 'active').length)} icon="play" accent />
            <Stat label="Verified spend" value={money(data.totals.spend)} foot="packages on active/expired campaigns" icon="wallet" />
            <Stat label="Clicks / impressions" value={`${number(data.totals.clicks)} / ${number(data.totals.impressions)}`} foot={`CTR ${data.totals.ctr}%`} icon="chart" />
          </div>

          {data.items.length === 0 ? (
            <div className="card">
              <Empty
                icon="megaphone"
                title="No campaigns yet"
                text="Choose a package, upload your creative and submit it for review. Nothing runs until the payment is verified and an administrator approves it."
                action={<button className="btn btn-primary btn-sm" onClick={startCreate}>Create campaign</button>}
              />
            </div>
          ) : (
            <div className="card tight">
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Campaign</th><th>Package</th><th>Placement</th><th>Runs</th>
                      <th className="right">Impressions</th><th className="right">Clicks</th>
                      <th>Status</th><th className="right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((c) => {
                      const left = daysLeft(c.end_date);
                      return (
                        <tr key={c.id}>
                          <td>
                            <strong className="small">{c.name}</strong>
                            <div className="tiny muted truncate" style={{ maxWidth: 220 }}>{c.headline}</div>
                          </td>
                          <td className="small">{c.package_name}<div className="tiny muted">{money(c.package_price)}</div></td>
                          <td className="small">{c.placement}</td>
                          <td className="tiny muted">
                            {date(c.start_date)} → {date(c.end_date)}
                            {c.status === 'active' && left !== null && <div>{left <= 0 ? 'ends today' : `${left} day(s) left`}</div>}
                          </td>
                          <td className="num">{number(c.impressions)}</td>
                          <td className="num">{number(c.clicks)}</td>
                          <td>
                            <Badge>{c.status}</Badge>
                            {c.payment_status && <div className="tiny muted">payment: {c.payment_status}</div>}
                          </td>
                          <td>
                            <div className="actions">
                              <button className="btn btn-sm" onClick={() => openReport(c)} aria-label="Report"><Icon name="chart" size={14} /></button>
                              {['expired', 'active', 'paused'].includes(c.status) && (
                                <button className="btn btn-sm" onClick={() => renew(c)}>Renew</button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-title"><h3>Advertising packages</h3><span className="tiny muted">prices set by the platform administrator</span></div>
            <div className="grid auto">
              {packages.map((p) => (
                <div key={p.code} className="card tight flat">
                  <div className="row between"><strong className="small">{p.name}</strong><strong>{money(p.price)}</strong></div>
                  <p className="tiny muted mt">{p.description}</p>
                  <div className="tiny muted mt">{p.duration_days} days · {p.campaign_limit} live campaign(s)</div>
                  <div className="row wrap mt" style={{ gap: 4 }}>
                    {p.placements.map((pl) => <span key={pl} className="badge neutral">{pl}</span>)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={open}
        title="Create advertising campaign"
        wide
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="ad-form" disabled={busy}>{busy ? 'Submitting…' : 'Submit campaign'}</button>
          </>
        )}
      >
        <form id="ad-form" onSubmit={submit}>
          {formError && <div className="alert error mb">{formError.message}</div>}
          <div className="form-grid">
            <Field label="Campaign name *"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Winter sale" /></Field>
            <Field label="Package *">
              <select
                className="select"
                required
                value={form.package_code}
                onChange={(e) => {
                  const pack = packages.find((p) => p.code === e.target.value);
                  setForm({ ...form, package_code: e.target.value, placement: pack?.placements?.[0] || 'home' });
                }}
              >
                <option value="">Choose a package</option>
                {packages.map((p) => <option key={p.code} value={p.code}>{p.name} — {money(p.price)} / {p.duration_days} days</option>)}
              </select>
            </Field>
            <Field label="Headline *" className="full"><input className="input" required maxLength={120} value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} /></Field>
            <Field label="Description" className="full"><textarea className="textarea" rows={2} maxLength={400} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
            <Field label="Placement">
              <select className="select" value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value })}>
                {allowedPlacements.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </Field>
            <Field label="Start date"><input className="input" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
            <Field label="Destination link" className="full" hint="Where a click should go. Use a full https:// address or an internal path like /marketplace/12.">
              <input className="input" value={form.destination_url} onChange={(e) => setForm({ ...form, destination_url: e.target.value })} />
            </Field>
            <Field label="Creative image" className="full" hint="Shown in the placement. Upload a real poster — nothing is generated for you.">
              <Uploader value={form.image_url} onChange={(url) => setForm({ ...form, image_url: url })} label="Upload poster" />
            </Field>
          </div>
          {selectedPackage && (
            <div className="alert info mt">
              <Icon name="megaphone" size={16} />
              <div className="small">
                This campaign costs <strong>{money(selectedPackage.price)}</strong> for {selectedPackage.duration_days} days and
                will run until <strong>{new Date(new Date(form.start_date || Date.now()).getTime() + selectedPackage.duration_days * 864e5).toISOString().slice(0, 10)}</strong>.
                It only starts after the payment is verified and the creative is approved.
              </div>
            </div>
          )}
        </form>
      </Modal>

      <Modal open={!!paymentInfo} title="Payment required before review" onClose={() => setPaymentInfo(null)}>
        {paymentInfo && (
          <>
            <div className="alert warn mb">
              <Icon name="wallet" size={16} />
              <div className="small">
                Your campaign is saved but <strong>not running</strong>. Pay {money(paymentInfo.payment.amount)} using the
                platform payment details and quote the reference below. An administrator verifies the payment, then the
                creative goes for approval.
              </div>
            </div>
            <div className="kv">
              <dt>Reference</dt><dd><strong>{paymentInfo.payment.reference}</strong></dd>
              <dt>Amount</dt><dd>{money(paymentInfo.payment.amount)}</dd>
              <dt>Status</dt><dd><Badge>{paymentInfo.payment.status}</Badge></dd>
              <dt>Campaign</dt><dd>{paymentInfo.campaign?.name}</dd>
            </div>
            <p className="tiny muted mt">
              ICEBACK never activates an advertisement from an uploaded screenshot. Payments are confirmed from the
              gateway callback or by an administrator against the platform bank/mobile-money record.
            </p>
          </>
        )}
      </Modal>

      <Modal open={!!report} title={report ? `Report — ${report.campaign.name}` : ''} onClose={() => setReport(null)} wide>
        {report && (
          <>
            <div className="grid three mb">
              <Stat label="Impressions" value={number(report.daily.reduce((s, d) => s + d.impressions, 0))} />
              <Stat label="Clicks" value={number(report.daily.reduce((s, d) => s + d.clicks, 0))} />
              <Stat label="Status" value={<Badge>{report.campaign.status}</Badge>} />
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Day</th><th className="right">Impressions</th><th className="right">Clicks</th></tr></thead>
                <tbody>
                  {report.daily.map((d) => (
                    <tr key={d.day}><td>{d.day}</td><td className="num">{d.impressions}</td><td className="num">{d.clicks}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="tiny muted mt">Only events recorded by the platform are counted. There are no estimated or simulated numbers.</p>
          </>
        )}
      </Modal>
    </div>
  );
}
