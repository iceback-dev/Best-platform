import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Wordmark, IconCheck, IconSun, IconMoon, IconShield } from '../components/Icons';
import { useTheme } from '../lib/ui';

const INDUSTRIES = [
  ['retail', 'Shop / retail'], ['restaurant', 'Restaurant / food'], ['school', 'School / education'],
  ['construction', 'Construction'], ['transport', 'Transport / logistics'], ['cleaning', 'Cleaning'],
  ['repair', 'Repair / workshop'], ['services', 'Professional services'], ['creator', 'Creator / freelancer'],
  ['other', 'Other'],
];

export default function Register() {
  const { user, register, loading } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', company: '', industry: 'retail' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/app" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true);
    try {
      await register({ ...form, name: form.name.trim(), email: form.email.trim() });
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="auth-wrap">
      <aside className="auth-aside">
        <Link to="/"><Wordmark size={38} /></Link>
        <div>
          <h2 style={{ fontSize: '1.9rem' }}>Start free. Stay organised.</h2>
          <p className="lead" style={{ marginTop: '0.8rem' }}>
            One workspace for customers, stock, invoices and your AI assistant. No card needed.
          </p>
          <ul className="plan-features" style={{ marginTop: '1.5rem' }}>
            <li><IconCheck />Free forever plan — 50 customers, 50 products</li>
            <li><IconCheck />10 AI questions a day in 7 languages</li>
            <li><IconCheck />Upgrade only when you need more capacity</li>
          </ul>
        </div>
        <div className="notice notice-info">
          <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
          <span className="small">We never ask for your mobile-money PIN or card details.</span>
        </div>
      </aside>

      <main className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <div className="row-between">
            <div>
              <h1 style={{ fontSize: '1.7rem' }}>Create your account</h1>
              <p className="small muted">Free to start, in under a minute.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-icon" onClick={toggle} aria-label="Toggle theme">
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
          </div>

          {error ? <div className="form-error" role="alert">{error}</div> : null}

          <label className="field">
            <span className="label">Your name</span>
            <input className="input" required value={form.name} onChange={set('name')} placeholder="Tendai Moyo" autoComplete="name" />
          </label>
          <label className="field">
            <span className="label">Email address</span>
            <input className="input" type="email" required value={form.email} onChange={set('email')} placeholder="you@business.co.zw" autoComplete="email" />
          </label>
          <label className="field">
            <span className="label">Password</span>
            <input className="input" type="password" required minLength={8} value={form.password} onChange={set('password')} placeholder="At least 8 characters" autoComplete="new-password" />
          </label>
          <label className="field">
            <span className="label">Business name</span>
            <input className="input" value={form.company} onChange={set('company')} placeholder="Chiedza Traders" />
          </label>
          <label className="field">
            <span className="label">What does your business do?</span>
            <select className="select" value={form.industry} onChange={set('industry')}>
              {INDUSTRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>

          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? 'Creating your workspace…' : 'Create free account'}
          </button>

          <p className="small muted center">
            Already have an account? <Link to="/login" style={{ color: '#9dc0ff', fontWeight: 700 }}>Sign in</Link>
          </p>
          <p className="tiny muted center">
            By continuing you agree to our <Link to="/terms" style={{ textDecoration: 'underline' }}>terms</Link> and <Link to="/privacy" style={{ textDecoration: 'underline' }}>privacy policy</Link>.
          </p>
        </form>
      </main>
    </div>
  );
}
