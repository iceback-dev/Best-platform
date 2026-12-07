import { useEffect, useState } from 'react';
import { get, post, dateLabel } from '../../lib/api';
import { useToast } from '../../lib/ui';
import { IconLock, IconShield } from '../../components/Icons';

const ACTION_LABEL = {
  'auth.login': 'Signed in',
  'auth.register': 'Created account',
  'auth.password.change': 'Changed password',
  'customer.create': 'Added a customer',
  'customer.delete': 'Deleted a customer',
  'product.create': 'Added a product',
  'invoice.create': 'Created an invoice',
  'invoice.status': 'Updated an invoice',
  'order.create': 'Placed an order',
  'listing.create': 'Created a listing',
  'subscription.change': 'Changed plan',
};

export default function Security() {
  const { ok, err } = useToast();
  const [activity, setActivity] = useState(null);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { get('/app/activity').then(setActivity).catch(() => setActivity([])); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.next !== form.confirm) { setError('The new passwords do not match.'); return; }
    setBusy(true);
    try {
      await post('/app/password', { current: form.current, next: form.next });
      setForm({ current: '', next: '', confirm: '' });
      ok('Password changed. Other devices have been signed out.');
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div>
        <span className="eyebrow">Account</span>
        <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Security</h1>
        <p className="small muted">Protect your account and review what has happened on it.</p>
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <form className="card stack" onSubmit={submit}>
          <div className="row" style={{ gap: '0.5rem' }}>
            <IconLock width="18" height="18" />
            <strong>Change password</strong>
          </div>
          {error ? <div className="form-error">{error}</div> : null}
          <label className="field"><span className="label">Current password</span><input className="input" type="password" required value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} autoComplete="current-password" /></label>
          <label className="field"><span className="label">New password</span><input className="input" type="password" required minLength={8} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} autoComplete="new-password" /></label>
          <label className="field"><span className="label">Confirm new password</span><input className="input" type="password" required minLength={8} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} autoComplete="new-password" /></label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Updating…' : 'Update password'}</button>
          <p className="form-note">Changing your password signs out every other device.</p>
        </form>

        <div className="stack">
          <div className="card">
            <div className="row" style={{ gap: '0.5rem', marginBottom: '0.5rem' }}>
              <IconShield width="18" height="18" />
              <strong>Two-factor authentication</strong>
            </div>
            <p className="small muted">
              Not enabled. Two-factor authentication requires an SMS or authenticator provider to be connected,
              and we do not show it as active until it genuinely is. Strong unique passwords are enforced in the meantime.
            </p>
          </div>

          <div className="card">
            <strong>Recent activity</strong>
            <div className="stack" style={{ marginTop: '0.7rem', gap: '0.45rem' }}>
              {!activity ? <span className="small muted">Loading…</span> : activity.length ? activity.slice(0, 12).map((a, i) => (
                <div key={i} className="row-between small" style={{ gap: '0.6rem' }}>
                  <span>{ACTION_LABEL[a.action] || a.action}</span>
                  <span className="tiny muted">{dateLabel(a.createdAt)}</span>
                </div>
              )) : <span className="small muted">No activity recorded yet.</span>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
