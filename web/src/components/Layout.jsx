import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { api } from '../lib/api';
import { relative } from '../lib/format';
import Icon from './Icon';
import { Avatar } from './UI';

const GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: 'home' },
      { to: '/app/ai', label: 'SMART AI', icon: 'sparkles' },
      { to: '/app/feed', label: 'Feed & status', icon: 'message' },
    ],
  },
  {
    label: 'Business Cloud',
    items: [
      { to: '/app/customers', label: 'Customers', icon: 'users' },
      { to: '/app/products', label: 'Products', icon: 'box' },
      { to: '/app/sales', label: 'Sales', icon: 'receipt' },
      { to: '/app/invoices', label: 'Invoices', icon: 'file' },
      { to: '/app/quotations', label: 'Quotations', icon: 'clipboard' },
      { to: '/app/expenses', label: 'Expenses', icon: 'wallet' },
      { to: '/app/suppliers', label: 'Suppliers', icon: 'truck' },
      { to: '/app/employees', label: 'Employees', icon: 'briefcase' },
      { to: '/app/payroll', label: 'Payroll', icon: 'wallet' },
      { to: '/app/projects', label: 'Projects', icon: 'layers' },
      { to: '/app/tasks', label: 'Tasks', icon: 'clipboard' },
      { to: '/app/appointments', label: 'Appointments', icon: 'calendar' },
      { to: '/app/deliveries', label: 'Deliveries', icon: 'truck' },
      { to: '/app/documents', label: 'Documents', icon: 'file' },
      { to: '/app/reports', label: 'Reports', icon: 'chart' },
    ],
  },
  {
    label: 'Marketplace',
    items: [
      { to: '/app/marketplace', label: 'Browse', icon: 'store' },
      { to: '/app/seller', label: 'Seller studio', icon: 'tag' },
      { to: '/app/seller/orders', label: 'Seller orders', icon: 'cart' },
      { to: '/app/marketplace/orders', label: 'My orders', icon: 'receipt' },
    ],
  },
  {
    label: 'Growth & services',
    items: [
      { to: '/app/ads', label: 'Advertising', icon: 'megaphone' },
      { to: '/app/jobs', label: 'Jobs', icon: 'briefcase' },
      { to: '/app/tracking', label: 'ICEBACK Track', icon: 'pin' },
      { to: '/app/verification', label: 'Verification', icon: 'shield' },
      { to: '/app/support', label: 'Support', icon: 'message' },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/app/billing', label: 'Plan & billing', icon: 'wallet' },
      { to: '/app/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

const ADMIN_GROUP = {
  label: 'Super admin',
  items: [
    { to: '/app/admin', label: 'Overview', icon: 'shield' },
    { to: '/app/admin/users', label: 'Users & companies', icon: 'users' },
    { to: '/app/admin/payments', label: 'Payments', icon: 'wallet' },
    { to: '/app/admin/marketplace', label: 'Marketplace', icon: 'store' },
    { to: '/app/admin/ads', label: 'Advertising', icon: 'megaphone' },
    { to: '/app/admin/verifications', label: 'Verifications', icon: 'check' },
    { to: '/app/admin/support', label: 'Support & reports', icon: 'message' },
    { to: '/app/admin/integrations', label: 'Integrations', icon: 'wifi' },
    { to: '/app/admin/plans', label: 'Plans & limits', icon: 'layers' },
    { to: '/app/admin/audit', label: 'Audit log', icon: 'file' },
  ],
};

function GlobalSearch({ onNavigate }) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (term.trim().length < 2) { setResults(null); return undefined; }
    const timer = setTimeout(async () => {
      try {
        const data = await api(`/social/search?q=${encodeURIComponent(term)}`);
        setResults(data);
        setOpen(true);
      } catch {
        setResults(null);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [term]);

  useEffect(() => {
    const onClick = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const go = (path) => {
    setOpen(false);
    setTerm('');
    onNavigate?.();
    navigate(path);
  };

  const hasResults = results && (results.users.length || results.listings.length || results.jobs.length);

  return (
    <div className="search-box" ref={boxRef}>
      <div style={{ position: 'relative' }}>
        <input
          className="input"
          style={{ paddingLeft: 34 }}
          placeholder="Search people, products, jobs…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => results && setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          aria-label="Global search"
        />
        <span style={{ position: 'absolute', left: 11, top: 10, color: 'var(--muted)' }}><Icon name="search" size={16} /></span>
      </div>
      {open && (
        <div className="search-results">
          {!hasResults && <div className="small muted" style={{ padding: 10 }}>No matches for “{term}”.</div>}
          {results?.users?.length > 0 && <div className="group-label">People</div>}
          {results?.users?.map((u) => (
            <a key={u.username} href={`/u/${u.username}`} onClick={(e) => { e.preventDefault(); go(`/u/${u.username}`); }}>
              <Avatar name={u.display_name || u.full_name} src={u.avatar_url} size={26} />
              <span className="grow">{u.display_name || u.full_name}</span>
              {u.verified && <Icon name="check" size={14} />}
            </a>
          ))}
          {results?.listings?.length > 0 && <div className="group-label">Marketplace</div>}
          {results?.listings?.map((l) => (
            <a key={l.id} href={`/marketplace/${l.id}`} onClick={(e) => { e.preventDefault(); go(`/marketplace/${l.id}`); }}>
              <Icon name="tag" size={16} />
              <span className="grow truncate">{l.title}</span>
              <span className="small muted">{l.currency} {Number(l.price).toFixed(2)}</span>
            </a>
          ))}
          {results?.jobs?.length > 0 && <div className="group-label">Jobs</div>}
          {results?.jobs?.map((j) => (
            <a key={j.id} href={`/jobs/${j.id}`} onClick={(e) => { e.preventDefault(); go(`/jobs/${j.id}`); }}>
              <Icon name="briefcase" size={16} />
              <span className="grow truncate">{j.title}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const ref = useRef(null);

  const load = async () => {
    try { setData(await api('/social/notifications')); } catch { /* ignore */ }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onClick = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const markAll = async () => {
    await api('/social/notifications/read', { method: 'POST', body: {} }).catch(() => {});
    setData((d) => ({ ...d, items: d.items.map((i) => ({ ...i, read_at: i.read_at || new Date().toISOString() })), unread: 0 }));
  };

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label="Notifications">
        <Icon name="bell" size={17} />
        {data.unread > 0 && <span className="dot" />}
      </button>
      {open && (
        <div className="dropdown">
          <div className="dd-head">
            <strong>Notifications</strong>
            {data.unread > 0 && <button className="btn btn-ghost btn-sm" onClick={markAll}>Mark all read</button>}
          </div>
          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {data.items.length === 0 && <div className="small muted" style={{ padding: 14 }}>No notifications yet.</div>}
            {data.items.map((n) => (
              <Link key={n.id} to={n.link || '/app/dashboard'} className={`dd-item ${n.read_at ? '' : 'unread'}`} onClick={() => setOpen(false)}>
                <div className="bold small">{n.title}</div>
                {n.body && <div className="tiny muted">{n.body}</div>}
                <div className="tiny muted">{relative(n.created_at)}</div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, company, companies, plan, logout, switchCompany } = useAuth();
  const { count } = useCart();
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'dark');
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setDrawer(false); setMenu(false); }, [location.pathname]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem('ib_theme', next);
  };

  const navGroups = user?.role === 'admin' ? [...GROUPS, ADMIN_GROUP] : GROUPS;

  return (
    <div className="shell">
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <aside className={`sidebar ${drawer ? 'open' : ''}`}>
        <Link to="/" className="brand">
          <img src="/logo.svg" alt="ICEBACK logo" />
          <div>
            <div className="brand-name">ICEBACK</div>
            <div className="brand-sub">Technologies</div>
          </div>
        </Link>

        {company && (
          <div className="company-switch">
            <Icon name="building" size={16} />
            <select
              value={company.id}
              onChange={(e) => switchCompany(Number(e.target.value))}
              aria-label="Switch workspace"
            >
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        )}

        <nav className="col" style={{ gap: 4 }}>
          {navGroups.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-label">{group.label}</div>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === '/app/admin'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="card flat tight" style={{ marginTop: 'auto' }}>
          <div className="tiny muted">Current plan</div>
          <div className="row between">
            <strong style={{ fontSize: '0.9rem' }}>{plan?.name || 'Free'}</strong>
            <Link to="/app/billing" className="tiny link">Manage</Link>
          </div>
          {plan?.subscription?.current_period_end && (
            <div className="tiny muted">Renews {new Date(plan.subscription.current_period_end).toLocaleDateString()}</div>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-toggle" onClick={() => setDrawer(true)} aria-label="Open menu">
            <Icon name="menu" size={18} />
          </button>
          <GlobalSearch onNavigate={() => setDrawer(false)} />
          <div className="row" style={{ marginLeft: 'auto', gap: 8 }}>
            <Link to="/app/marketplace/cart" className="icon-btn" aria-label="Cart" style={{ position: 'relative' }}>
              <Icon name="cart" size={17} />
              {count > 0 && (
                <span style={{ position: 'absolute', top: -4, right: -4, background: 'var(--blue)', color: '#fff', fontSize: 10, borderRadius: 99, padding: '1px 5px', fontWeight: 700 }}>{count}</span>
              )}
            </Link>
            <NotificationBell />
            <button className="icon-btn hide-sm" onClick={toggleTheme} aria-label="Toggle theme">
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            <div style={{ position: 'relative' }}>
              <button className="icon-btn" onClick={() => setMenu((v) => !v)} aria-label="Account menu" style={{ border: 0, background: 'transparent' }}>
                <Avatar name={user?.display_name || user?.full_name} src={user?.avatar_url} size={34} />
              </button>
              {menu && (
                <div className="dropdown" style={{ width: 240 }}>
                  <div className="dd-head" style={{ display: 'block' }}>
                    <div className="bold">{user?.display_name || user?.full_name}</div>
                    <div className="tiny muted">@{user?.username}</div>
                  </div>
                  <Link className="dd-item" to={`/u/${user?.username}`}>View public profile</Link>
                  <Link className="dd-item" to="/app/settings">Settings</Link>
                  <Link className="dd-item" to="/app/billing">Plan & billing</Link>
                  {user?.role === 'admin' && <Link className="dd-item" to="/app/admin">Super admin</Link>}
                  <button
                    className="dd-item"
                    style={{ width: '100%', textAlign: 'left', background: 'transparent', border: 0, borderBottom: '1px solid var(--line)', cursor: 'pointer' }}
                    onClick={async () => { await logout(); navigate('/'); }}
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
