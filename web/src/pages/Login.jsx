import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Wordmark, IconArrow, IconCheck, IconSun, IconMoon, IconShield } from '../components/Icons';
import { useTheme } from '../lib/ui';

export default function Login() {
  const { user, login, loading } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to={location.state?.from || '/app'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from || '/app', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <aside className="auth-aside">
        <Link to="/"><Wordmark size={38} /></Link>
        <div>
          <h2 style={{ fontSize: '1.9rem' }}>Welcome back.</h2>
          <p className="lead" style={{ marginTop: '0.8rem' }}>
            Your customers, stock, invoices and AI assistant are exactly where you left them.
          </p>
          <ul className="plan-features" style={{ marginTop: '1.5rem' }}>
            <li><IconCheck />One login for all fifteen divisions</li>
            <li><IconCheck />Works on phone, tablet and desktop</li>
            <li><IconCheck />Installable as an Android app (PWA)</li>
          </ul>
        </div>
        <div className="notice notice-info">
          <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
          <span className="small">Demo login: <b>demo@iceback.co.zw</b> / <b>Demo1234</b></span>
        </div>
      </aside>

      <main className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <div className="row-between">
            <div>
              <h1 style={{ fontSize: '1.7rem' }}>Sign in</h1>
              <p className="small muted">Use your ICEBACK account.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-icon" onClick={toggle} aria-label="Toggle theme">
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
          </div>

          {error ? <div className="form-error" role="alert">{error}</div> : null}

          <label className="field">
            <span className="label">Email address</span>
            <input className="input" type="email" autoComplete="email" required value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@business.co.zw" />
          </label>
          <label className="field">
            <span className="label">Password</span>
            <input className="input" type="password" autoComplete="current-password" required value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
          </label>

          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="small muted center">
            New to ICEBACK? <Link to="/register" style={{ color: '#9dc0ff', fontWeight: 700 }}>Create a free account <IconArrow width="13" height="13" style={{ display: 'inline', verticalAlign: '-2px' }} /></Link>
          </p>
          <p className="tiny muted center">Need help? Call +263 78 837 7887</p>
        </form>
      </main>
    </div>
  );
}
