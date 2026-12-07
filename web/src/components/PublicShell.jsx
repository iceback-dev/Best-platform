import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth';

const LINKS = [
  { to: '/divisions', label: 'Divisions' },
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/jobs', label: 'Jobs' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
  { to: '/help', label: 'Help' },
];

export default function PublicShell({ children }) {
  const { user, loading } = useAuth();

  return (
    <div className="site">
      <nav className="site-nav">
        <Link to="/" className="brand">
          <img src="/logo.svg" alt="ICEBACK logo" />
          <div>
            <div className="brand-name">ICEBACK</div>
            <div className="brand-sub">Technologies</div>
          </div>
        </Link>
        <div className="links">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'active' : '')}>{l.label}</NavLink>
          ))}
        </div>
        <div className="nav-actions">
          {loading ? null : user ? (
            <Link to="/app/dashboard" className="btn btn-primary btn-sm">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get started</Link>
            </>
          )}
        </div>
      </nav>

      {children}

      <footer className="site-foot">
        <div className="cols">
          <div>
            <div className="row" style={{ marginBottom: 10 }}>
              <img src="/logo.svg" alt="" style={{ width: 30, height: 30, borderRadius: 9 }} />
              <strong style={{ color: 'var(--text)' }}>ICEBACK TECHNOLOGIES</strong>
            </div>
            <p style={{ maxWidth: 300 }}>Technology that moves businesses forward. Built in Zimbabwe for Africa and the world.</p>
          </div>
          <div>
            <div className="bold" style={{ color: 'var(--text)', marginBottom: 8 }}>Platform</div>
            <Link to="/divisions/business_cloud">Business Cloud</Link>
            <Link to="/divisions/smart_ai">SMART AI</Link>
            <Link to="/marketplace">Marketplace</Link>
            <Link to="/jobs">Jobs</Link>
            <Link to="/pricing">Pricing</Link>
          </div>
          <div>
            <div className="bold" style={{ color: 'var(--text)', marginBottom: 8 }}>Company</div>
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/help">Help centre</Link>
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/terms">Terms &amp; conditions</Link>
          </div>
          <div>
            <div className="bold" style={{ color: 'var(--text)', marginBottom: 8 }}>Trust</div>
            <Link to="/about#security">Security</Link>
            <Link to="/about#status">Integration status</Link>
            <Link to="/terms#refunds">Refunds &amp; disputes</Link>
          </div>
        </div>
        <div className="legal">
          <span>© {new Date().getFullYear()} ICEBACK TECHNOLOGIES. All rights reserved.</span>
          <span>Harare, Zimbabwe · Worldwide</span>
        </div>
      </footer>
    </div>
  );
}
