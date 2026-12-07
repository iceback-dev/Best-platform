import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import Icon from '../components/Icon';

const INDUSTRIES = [
  ['general', 'General business'], ['retail', 'Shop / retail'], ['restaurant', 'Restaurant / food'],
  ['school', 'School / education'], ['construction', 'Construction'], ['transport', 'Transport / logistics'],
  ['cleaning', 'Cleaning services'], ['repair', 'Repair services'], ['professional', 'Professional services'],
  ['technology', 'Technology'], ['agriculture', 'Agriculture'], ['creator', 'Creator / media'],
];

function Aside() {
  return (
    <aside className="auth-aside">
      <Link to="/" className="brand">
        <img src="/logo.svg" alt="" style={{ width: 36, height: 36, borderRadius: 10 }} />
        <div>
          <div className="brand-name">ICEBACK</div>
          <div className="brand-sub">Technologies</div>
        </div>
      </Link>
      <div>
        <h2 style={{ fontSize: '1.9rem' }}>Technology that moves businesses forward.</h2>
        <p className="muted mt">
          Your workspace, marketplace storefront, advertising and AI assistant in one account —
          with real records and server-enforced limits.
        </p>
        <div className="col mt-lg" style={{ gap: 10 }}>
          {['Free plan with a real workspace', 'Company-level data isolation', 'Integrations labelled honestly'].map((t) => (
            <div key={t} className="row small"><Icon name="check" size={16} /> {t}</div>
          ))}
        </div>
      </div>
      <p className="tiny muted">© {new Date().getFullYear()} ICEBACK TECHNOLOGIES · Harare, Zimbabwe</p>
    </aside>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(form.email, form.password);
      navigate('/app/dashboard');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <Aside />
      <div className="auth-form">
        <form className="auth-card" onSubmit={submit}>
          <div>
            <div className="eyebrow">Welcome back</div>
            <h1 style={{ fontSize: '1.8rem', marginTop: 6 }}>Sign in to ICEBACK</h1>
            <p className="muted small">Use the email and password for your account.</p>
          </div>
          {error && <div className="alert error">{error.message}</div>}
          <div className="field">
            <label>Email</label>
            <input className="input" name="email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="field">
            <label>Password</label>
            <input className="input" name="password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="small muted center">
            New to ICEBACK? <Link to="/register" className="link">Create an account</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', company_name: '', industry: 'general', country: 'ZW', account_type: 'personal',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(form);
      toast.success('Workspace created. Welcome to ICEBACK.');
      navigate('/app/dashboard');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <Aside />
      <div className="auth-form">
        <form className="auth-card" onSubmit={submit}>
          <div>
            <div className="eyebrow">Get started</div>
            <h1 style={{ fontSize: '1.8rem', marginTop: 6 }}>Create your account</h1>
            <p className="muted small">You get a real workspace on the Free plan — no card required.</p>
          </div>
          {error && <div className="alert error">{error.message}</div>}
          <div className="form-grid">
            <div className="field full">
              <label>Full name *</label>
              <input className="input" name="full_name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="field full">
              <label>Email *</label>
              <input className="input" name="email" type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="field full">
              <label>Password *</label>
              <input className="input" name="password" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <span className="hint">At least 8 characters.</span>
            </div>
            <div className="field full">
              <label>Workspace / business name</label>
              <input className="input" name="company_name" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="e.g. Kundai Hardware" />
            </div>
            <div className="field">
              <label>Industry</label>
              <select className="select" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}>
                {INDUSTRIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Profile type</label>
              <select className="select" value={form.account_type} onChange={(e) => setForm({ ...form, account_type: e.target.value })}>
                <option value="personal">Personal</option>
                <option value="creator">Creator</option>
                <option value="business">Business</option>
              </select>
            </div>
            <div className="field">
              <label>Country</label>
              <input className="input" name="country" maxLength={3} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })} />
            </div>
            <div className="field">
              <label>Currency</label>
              <input className="input" maxLength={3} value="USD" disabled />
            </div>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
          <p className="tiny muted">
            By creating an account you agree to the <Link className="link" to="/terms">terms</Link> and{' '}
            <Link className="link" to="/privacy">privacy policy</Link>.
          </p>
          <p className="small muted center">
            Already have an account? <Link to="/login" className="link">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
