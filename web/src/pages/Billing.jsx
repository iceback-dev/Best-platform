import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { date, money, number } from '../lib/format';
import { Badge, Empty, ErrorBox, LoadingBlock, Modal, PageHead, Progress, Stat } from '../components/UI';
import Icon from '../components/Icon';

export default function Billing() {
  const { company, plan, usage, refresh } = useAuth();
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [addons, setAddons] = useState([]);
  const [methods, setMethods] = useState(null);
  const [sub, setSub] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [cycle, setCycle] = useState('monthly');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api('/billing/plans'), api('/billing/addons'), api('/billing/methods'), api('/billing/subscription')])
      .then(([p, a, m, s]) => {
        setPlans(p.items); setAddons(a.items); setMethods(m); setSub(s);
      })
      .catch(setError);
  }, [tick]);

  const subscribe = async (code) => {
    if (!window.confirm(`Switch this workspace to the ${code} plan?`)) return;
    setBusy(true);
    try {
      const res = await api('/billing/subscribe', { method: 'POST', body: { plan_code: code, cycle } });
      if (res.ok) {
        toast.success('Plan updated.');
        await refresh();
        setTick((t) => t + 1);
      } else {
        setPending({ payment: res.payment, checkout_url: res.checkout_url, label: `Plan: ${code} (${cycle})` });
        setTick((t) => t + 1);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const buyAddon = async (addon) => {
    setBusy(true);
    try {
      const res = await api(`/billing/addons/${addon.code}/purchase`, { method: 'POST' });
      setPending({ payment: res.payment, label: addon.name });
      setTick((t) => t + 1);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />;
  if (!sub) return <LoadingBlock />;

  const limits = plan?.limits || {};
  const payments = sub.payments || [];

  return (
    <div>
      <PageHead
        title="Plan & billing"
        subtitle="Every payment below is a real record. Paid plans activate only after verification."
        actions={<Badge tone="purple">{plan?.name} plan</Badge>}
      />

      <div className="grid three mb">
        <Stat label="Current plan" value={plan?.name} foot={plan?.subscription?.current_period_end ? `renews ${date(plan.subscription.current_period_end)}` : 'free plan, no renewal'} icon="layers" accent />
        <Stat label="Verified payments" value={money(payments.filter((p) => p.status === 'verified').reduce((s, p) => s + Number(p.amount), 0))} foot={`${payments.length} record(s)`} icon="wallet" />
        <Stat label="AI questions this month" value={`${number(usage?.ai_month || 0)} / ${number(limits.ai_monthly)}`} foot="resets monthly" icon="sparkles" />
      </div>

      <div className="card mb">
        <div className="card-title"><h3>Included capacity</h3></div>
        <div className="grid two">
          {[['Customers', usage?.customers, limits.customers], ['Products', usage?.products, limits.products], ['Invoices this month', usage?.invoices_month, limits.invoices_month], ['Team members', usage?.members, limits.members]].map(([label, used, max]) => (
            <div key={label}>
              <div className="row between small"><span>{label}</span><span className="muted">{number(used)} / {number(max)}</span></div>
              <Progress value={used} max={max} tone={used / Math.max(max, 1) > 0.85 ? 'amber' : 'blue'} />
            </div>
          ))}
        </div>
      </div>

      <div className="row between wrap mb">
        <h3>Change plan</h3>
        <div className="row">
          <button className={`chip ${cycle === 'monthly' ? 'active' : ''}`} onClick={() => setCycle('monthly')}>Monthly</button>
          <button className={`chip ${cycle === 'yearly' ? 'active' : ''}`} onClick={() => setCycle('yearly')}>Yearly</button>
        </div>
      </div>
      <div className="grid three">
        {plans.map((p) => (
          <div key={p.code} className={`price-card ${plan?.code === p.code ? 'featured' : ''}`}>
            <div className="row between">
              <strong>{p.name}</strong>
              {plan?.code === p.code && <Badge tone="green">current</Badge>}
            </div>
            <div className="price">
              {p.custom_pricing ? 'Custom' : Number(cycle === 'yearly' ? p.price_yearly : p.price_monthly) === 0 ? 'Free' : money(cycle === 'yearly' ? p.price_yearly : p.price_monthly)}
              {!p.custom_pricing && Number(p.price_monthly) > 0 && <span className="small muted"> /{cycle === 'yearly' ? 'yr' : 'mo'}</span>}
            </div>
            <ul>{(p.features || []).slice(0, 5).map((f) => <li key={f}>{f}</li>)}</ul>
            <button
              className={`btn ${plan?.code === p.code ? '' : 'btn-primary'} btn-block`}
              disabled={busy || plan?.code === p.code}
              onClick={() => subscribe(p.code)}
            >
              {plan?.code === p.code ? 'Current plan' : p.custom_pricing ? 'Request a quote' : 'Switch plan'}
            </button>
          </div>
        ))}
      </div>

      <h3 className="mt-lg mb">Add-ons</h3>
      <div className="grid auto">
        {addons.map((a) => (
          <div key={a.code} className="card tight">
            <div className="row between"><strong className="small">{a.name}</strong><span className="badge neutral">{a.billing === 'recurring' ? 'recurring' : 'one-time'}</span></div>
            <p className="tiny muted mt">{a.description}</p>
            <div className="row between mt">
              <strong>{money(a.price)}</strong>
              <button className="btn btn-sm" disabled={busy} onClick={() => buyAddon(a)}>Buy</button>
            </div>
          </div>
        ))}
      </div>

      <div className="card mt-lg">
        <div className="card-title"><h3>Payment methods</h3><span className="tiny muted">status from the platform configuration</span></div>
        <div className="row wrap">
          {(methods?.items || []).map((m) => (
            <span key={m.code} className="row small" style={{ gap: 6 }}>
              {m.name} <Badge>{m.status === 'NOT_CONNECTED' ? 'not connected' : m.status.toLowerCase()}</Badge>
            </span>
          ))}
        </div>
        {methods?.instructions && <p className="small mt">{methods.instructions}</p>}
        <p className="tiny muted mt">
          {methods?.card_gateway_connected
            ? 'Card payments are handled by the connected gateway. Manual records are still verified by an administrator.'
            : 'No card gateway is connected yet. Manual payments are recorded with a unique reference and confirmed by an administrator against the platform account.'}
        </p>
      </div>

      <div className="card mt">
        <div className="card-title"><h3>Payment history</h3></div>
        {payments.length === 0 ? (
          <Empty icon="wallet" title="No payments yet" text="Subscription and add-on payments appear here with their verification status." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Reference</th><th>Type</th><th className="right">Amount</th><th>Status</th><th>Created</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td><strong className="small">{p.reference}</strong></td>
                    <td><Badge tone="neutral">{p.kind}</Badge></td>
                    <td className="num">{money(p.amount)}</td>
                    <td><Badge>{p.status}</Badge></td>
                    <td className="muted small">{date(p.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!pending} title="Complete your payment" onClose={() => setPending(null)}>
        {pending && (
          <>
            <div className="alert warn mb">
              <Icon name="wallet" size={16} />
              <div className="small">
                {pending.checkout_url
                  ? 'Finish the card payment in the secure checkout window. Your plan activates from the gateway callback.'
                  : 'Your record is saved as pending. Pay using the platform details and quote this reference. An administrator verifies it before activation.'}
              </div>
            </div>
            <div className="kv">
              <dt>For</dt><dd>{pending.label}</dd>
              <dt>Reference</dt><dd><strong>{pending.payment.reference}</strong></dd>
              <dt>Amount</dt><dd>{money(pending.payment.amount)}</dd>
              <dt>Status</dt><dd><Badge>{pending.payment.status}</Badge></dd>
            </div>
            {pending.checkout_url && (
              <a className="btn btn-primary mt" href={pending.checkout_url} target="_blank" rel="noreferrer">Open secure checkout</a>
            )}
            <p className="tiny muted mt">
              Nothing is activated from a screenshot. If you paid by mobile money or bank transfer, keep the
              confirmation message — support may ask for it during verification.
            </p>
          </>
        )}
      </Modal>
    </div>
  );
}
