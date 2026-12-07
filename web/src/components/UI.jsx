import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { initials } from '../lib/format.js';

export function Spinner({ large }) {
  return <span className={`spinner ${large ? 'lg' : ''}`} />;
}

export function LoadingBlock({ label = 'Loading…' }) {
  return (
    <div className="loading-block col" style={{ alignItems: 'center' }}>
      <Spinner large />
      <span className="muted small">{label}</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="alert error">
      <Icon name="shield" size={18} />
      <div className="grow">
        <div className="bold">Something went wrong</div>
        <div className="small">{error?.message || String(error)}</div>
      </div>
      {onRetry && <button className="btn btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function Empty({ icon = 'layers', title = 'Nothing here yet', text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon name={icon} size={22} /></div>
      <h4>{title}</h4>
      {text && <div className="small" style={{ maxWidth: 380 }}>{text}</div>}
      {action}
    </div>
  );
}

const TONES = {
  active: 'green', paid: 'green', approved: 'green', verified: 'green', delivered: 'green',
  connected: 'green', completed: 'green', done: 'green', open: 'blue', shortlisted: 'blue',
  pending: 'amber', pending_payment: 'amber', pending_review: 'amber', processing: 'amber',
  in_progress: 'amber', scheduled: 'amber', sent: 'amber', configured: 'amber', appealed: 'amber',
  draft: 'neutral', closed: 'neutral', registered: 'neutral', archived: 'neutral', new: 'blue',
  rejected: 'red', failed: 'red', cancelled: 'red', suspended: 'red', removed: 'red',
  expired: 'red', overdue: 'red', disputed: 'red', not_connected: 'red', hired: 'green',
  investigating: 'amber', resolved: 'green', refunded: 'purple', dismissed: 'neutral',
};

export function toneFor(status) {
  return TONES[String(status || '').toLowerCase()] || 'neutral';
}

export function Badge({ children, tone }) {
  const value = children === undefined || children === null || children === '' ? '—' : children;
  return <span className={`badge ${tone || toneFor(value)}`}>{String(value).replace(/_/g, ' ')}</span>;
}

export function Stat({ label, value, foot, accent, icon }) {
  return (
    <div className={`stat ${accent ? 'accent' : ''}`}>
      <div className="row between">
        <span className="stat-label">{label}</span>
        {icon && <Icon name={icon} size={16} className="muted" />}
      </div>
      <span className="stat-value">{value}</span>
      {foot && <span className="stat-foot">{foot}</span>}
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button>
        </div>
        {children}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children, className = '' }) {
  return (
    <div className={`field ${className}`}>
      {label && <label>{label}</label>}
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="error">{error}</span>}
    </div>
  );
}

export function Avatar({ name, src, size = 36, ring }) {
  return src ? (
    <img
      className={`avatar ${ring ? 'ring' : ''}`}
      src={src}
      alt={name || 'avatar'}
      style={{ width: size, height: size }}
    />
  ) : (
    <span className={`avatar ${ring ? 'ring' : ''}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          aria-selected={active === tab.value}
          className={`tab ${active === tab.value ? 'active' : ''}`}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
          {tab.count !== undefined && <span className="muted"> ({tab.count})</span>}
        </button>
      ))}
    </div>
  );
}

export function PageHead({ title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="row wrap">{actions}</div>}
    </div>
  );
}

export function Progress({ value, max = 100, tone = 'blue' }) {
  const pct = Math.min(100, Math.round((Number(value) / Math.max(Number(max), 1)) * 100));
  return (
    <div style={{ height: 7, borderRadius: 99, background: 'var(--surface-3)', overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: `var(--${tone})` }} />
    </div>
  );
}

export function CopyButton({ value, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="btn btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          window.prompt('Copy this link', value);
        }
      }}
    >
      <Icon name="copy" size={14} /> {copied ? 'Copied' : label}
    </button>
  );
}

export function Stars({ rating }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span className="stars" aria-label={`${rating} out of 5`}>
      {'★'.repeat(rounded)}{'☆'.repeat(Math.max(0, 5 - rounded))}
    </span>
  );
}
