import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Wordmark, IconMenu, IconClose, IconSun, IconMoon, IconPhone } from './Icons';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';

const LINKS = [
  ['/divisions', 'Divisions'],
  ['/marketplace', 'Marketplace'],
  ['/pricing', 'Pricing'],
  ['/jobs', 'Jobs'],
  ['/academy', 'Academy'],
  ['/contact', 'Contact'],
];

export default function PublicLayout({ children }) {
  const { user, loading } = useAuth();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <div className="page">
      <header className="nav">
        <div className="container nav-inner">
          <Link to="/" aria-label="ICEBACK TECHNOLOGIES home"><Wordmark /></Link>
          <nav className="nav-links" aria-label="Main">
            {LINKS.map(([to, label]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="nav-actions">
            <button className="btn btn-ghost btn-icon nav-theme" onClick={toggle} aria-label="Toggle colour theme" title="Toggle theme">
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
            {!loading && user ? (
              <Link to="/app" className="btn btn-primary btn-sm">Open workspace</Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Start free</Link>
              </>
            )}
            <button className="btn btn-ghost btn-icon nav-toggle" onClick={() => setOpen((v) => !v)} aria-label="Toggle menu" aria-expanded={open}>
              {open ? <IconClose /> : <IconMenu />}
            </button>
          </div>
        </div>
        {open ? (
          <div className="container">
            <div className="mobile-menu">
              {LINKS.map(([to, label]) => (
                <NavLink key={to} to={to} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>{label}</NavLink>
              ))}
              <NavLink to="/about" className="nav-link">About</NavLink>
              <NavLink to="/help" className="nav-link">Help centre</NavLink>
            </div>
          </div>
        ) : null}
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-col">
              <Wordmark />
              <p className="small" style={{ marginTop: '0.8rem', maxWidth: '34ch' }}>
                Technology that moves businesses forward. Built in Zimbabwe for Africa and the world.
              </p>
              <a href="tel:+263788377887" className="small" style={{ marginTop: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <IconPhone width="15" height="15" /> +263 78 837 7887
              </a>
            </div>
            <div className="footer-col">
              <h4>Products</h4>
              <Link to="/divisions/business-cloud">Business Cloud</Link>
              <Link to="/divisions/smart-ai">Smart AI</Link>
              <Link to="/marketplace">Marketplace</Link>
              <Link to="/divisions/pay">ICEBACK Pay</Link>
              <Link to="/divisions/track">Track</Link>
            </div>
            <div className="footer-col">
              <h4>Company</h4>
              <Link to="/about">About</Link>
              <Link to="/divisions">All divisions</Link>
              <Link to="/pricing">Pricing</Link>
              <Link to="/jobs">Jobs</Link>
              <Link to="/academy">Academy</Link>
            </div>
            <div className="footer-col">
              <h4>Support</h4>
              <Link to="/help">Help centre</Link>
              <Link to="/contact">Contact us</Link>
              <Link to="/privacy">Privacy policy</Link>
              <Link to="/terms">Terms &amp; conditions</Link>
              <a href="https://wa.me/263788377887" target="_blank" rel="noreferrer">WhatsApp us</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} ICEBACK TECHNOLOGIES. All rights reserved.</span>
            <span>Harare, Zimbabwe · Serving Africa and the world</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
