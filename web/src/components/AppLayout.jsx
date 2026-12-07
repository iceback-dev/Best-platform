import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Wordmark, IconHome, IconUsers, IconBox, IconInvoice, IconChart, IconSpark, IconStore,
  IconWallet, IconShield, IconSearch, IconBell, IconUser, IconMenu, IconClose, IconSun,
  IconMoon, IconBook, IconChat, IconMegaphone, IconImage, IconVerified,
} from './Icons';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { get, post } from '../lib/api';

const GROUPS = [
  {
    title: 'Workspace',
    links: [
      ['/app', 'Dashboard', IconHome, true],
      ['/app/customers', 'Customers', IconUsers],
      ['/app/products', 'Products & stock', IconBox],
      ['/app/invoices', 'Invoices', IconInvoice],
      ['/app/reports', 'Reports', IconChart],
    ],
  },
  {
    title: 'Growth',
    links: [
      ['/app/ai', 'ICEBACK SMART AI', IconSpark],
      ['/app/social', 'Social feed', IconChat],
      ['/app/marketplace', 'My marketplace', IconStore],
      ['/app/academy', 'Academy', IconBook],
    ],
  },
  {
    title: 'Marketing',
    links: [
      ['/app/profile', 'My profile', IconUser],
      ['/app/ads', 'Advertising', IconMegaphone],
      ['/app/studio', 'Ad studio', IconImage],
      ['/app/verification', 'Verification', IconVerified],
    ],
  },
  {
    title: 'Account',
    links: [
      ['/app/billing', 'Billing & plan', IconWallet],
      ['/app/security', 'Security', IconShield],
      ['/app/settings', 'Settings', IconUser],
    ],
  },
];

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'IB';
}

export default function AppLayout() {
  const { user, company, logout, refresh } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menu, setMenu] = useState(null); // 'notif' | 'user' | 'search'
  const [notifications, setNotifications] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const searchTimer = useRef(null);

  useEffect(() => {
    setSidebarOpen(false);
    setMenu(null);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const loadNotifications = useCallback(async () => {
    try { setNotifications(await get('/app/notifications')); } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  useEffect(() => {
    if (!query.trim()) { setResults(null); return undefined; }
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      try { setResults(await get(`/app/search?q=${encodeURIComponent(query.trim())}`)); } catch { setResults(null); }
    }, 220);
    return () => clearTimeout(searchTimer.current);
  }, [query]);

  const unread = notifications.filter((n) => !n.read).length;
  const groups = useMemo(() => GROUPS, []);

  const markRead = async () => {
    try { await post('/app/notifications/read'); await loadNotifications(); } catch { /* ignore */ }
  };

  const signOut = async () => {
    await logout();
    navigate('/');
  };

  const goTo = (path) => { setMenu(null); setQuery(''); setResults(null); navigate(path); };

  return (
    <div className="app-shell">
      <div className={`sidebar-backdrop${sidebarOpen ? ' open' : ''}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Workspace navigation">
        <div className="row-between">
          <Link to="/"><Wordmark size={30} /></Link>
          <button className="btn btn-ghost btn-icon nav-toggle" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><IconClose /></button>
        </div>

        <div className="card" style={{ padding: '0.8rem 0.9rem' }}>
          <div className="tiny muted">Workspace</div>
          <div style={{ fontWeight: 800, marginTop: 2 }}>{company?.name || 'My workspace'}</div>
          <div className="tiny muted" style={{ marginTop: 2, textTransform: 'capitalize' }}>{company?.industry || 'business'} · {company?.role || 'owner'}</div>
        </div>

        <nav className="stack" style={{ gap: '0.35rem' }}>
          {groups.map((g) => (
            <div className="sidebar-group" key={g.title}>
              <div className="sidebar-title">{g.title}</div>
              {g.links.map(([to, label, Icon, end]) => (
                <NavLink
                  key={to}
                  to={to}
                  end={!!end}
                  className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}
                >
                  <Icon /> {label}
                </NavLink>
              ))}
            </div>
          ))}
          {user?.role === 'admin' ? (
            <div className="sidebar-group">
              <div className="sidebar-title">Administration</div>
              <NavLink to="/app/admin" className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}>
                <IconShield /> ICEBACK Super Admin
              </NavLink>
            </div>
          ) : null}
        </nav>

        <div className="side-foot stack">
          <div className="card" style={{ padding: '0.8rem 0.9rem' }}>
            <div className="tiny muted">Need help?</div>
            <a href="tel:+263788377887" className="small" style={{ fontWeight: 700 }}>+263 78 837 7887</a>
          </div>
          <Link to="/" className="side-link"><IconHome /> Public website</Link>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-top">
          <button className="btn btn-ghost btn-icon nav-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><IconMenu /></button>

          <div className="search-box" style={{ position: 'relative' }}>
            <IconSearch />
            <input
              className="input"
              placeholder="Search customers, products, invoices…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setMenu('search')}
              aria-label="Global search"
            />
            {menu === 'search' && results ? (
              <div className="menu-pop" style={{ width: 420, left: 0, right: 'auto' }}>
                {['customers', 'products', 'invoices'].map((key) => (
                  results[key]?.length ? (
                    <div key={key} style={{ padding: '0.3rem 0.2rem' }}>
                      <div className="sidebar-title" style={{ padding: '0.2rem 0.5rem' }}>{key}</div>
                      {results[key].map((r) => (
                        <button key={`${key}-${r.id}`} className="menu-item" style={{ width: '100%', background: 'none', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => goTo(r.href)}>
                          <span style={{ flex: 1 }}>{r.label}</span>
                          <span className="tiny muted">{r.meta}</span>
                        </button>
                      ))}
                    </div>
                  ) : null
                ))}
                {!results.customers?.length && !results.products?.length && !results.invoices?.length ? (
                  <div className="empty small" style={{ padding: '1.2rem' }}>No matches for “{query}”.</div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="row" style={{ marginLeft: 'auto', gap: '0.4rem' }}>
            <button className="btn btn-ghost btn-icon" onClick={toggle} aria-label="Toggle theme">
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>

            <div style={{ position: 'relative' }}>
              <button
                className="btn btn-ghost btn-icon"
                onClick={() => { setMenu(menu === 'notif' ? null : 'notif'); if (menu !== 'notif') loadNotifications(); }}
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
              >
                <IconBell />
                {unread ? (
                  <span style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: '50%', background: '#f2555a' }} />
                ) : null}
              </button>
              {menu === 'notif' ? (
                <div className="menu-pop">
                  <div className="row-between" style={{ padding: '0.3rem 0.4rem 0.5rem' }}>
                    <strong className="small">Notifications</strong>
                    {unread ? <button className="btn btn-ghost btn-sm" onClick={markRead}>Mark all read</button> : null}
                  </div>
                  {notifications.length ? notifications.map((n) => (
                    <div className="menu-item" key={n.id}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', marginTop: 7, background: n.read ? 'var(--border-strong)' : 'var(--blue)', flex: 'none' }} />
                      <div>
                        <div style={{ fontWeight: 700 }}>{n.title}</div>
                        <div className="tiny muted">{n.body}</div>
                      </div>
                    </div>
                  )) : <div className="empty small" style={{ padding: '1.2rem' }}>You are all caught up.</div>}
                </div>
              ) : null}
            </div>

            <div style={{ position: 'relative' }}>
              <button className="row" style={{ background: 'none', border: 0, cursor: 'pointer', gap: '0.5rem' }} onClick={() => setMenu(menu === 'user' ? null : 'user')} aria-label="Account menu">
                <span className="avatar" style={{ background: `linear-gradient(135deg, hsl(${user?.avatarHue || 230} 90% 58%), hsl(${(user?.avatarHue || 230) + 40} 90% 62%))` }}>
                  {initials(user?.name)}
                </span>
                <span className="small" style={{ fontWeight: 700, display: 'none' }}>{user?.name}</span>
              </button>
              {menu === 'user' ? (
                <div className="menu-pop" style={{ width: 240 }}>
                  <div style={{ padding: '0.5rem 0.6rem 0.7rem' }}>
                    <div style={{ fontWeight: 800 }}>{user?.name}</div>
                    <div className="tiny muted">{user?.email}</div>
                  </div>
                  <hr className="hr" style={{ margin: '0.2rem 0' }} />
                  <button className="menu-item" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => goTo('/app/settings')}>Profile &amp; settings</button>
                  <button className="menu-item" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => goTo('/app/billing')}>Billing &amp; plan</button>
                  <button className="menu-item" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => { refresh(); goTo('/app'); }}>Refresh workspace</button>
                  <hr className="hr" style={{ margin: '0.2rem 0' }} />
                  <button className="menu-item" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left', color: '#ff9a9d' }} onClick={signOut}>Sign out</button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {menu ? <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setMenu(null)} aria-hidden="true" /> : null}

        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
