import { useRef, useState } from 'react';
import { IconCamera, IconClose, IconVerified } from './Icons';
import { readImageFile } from '../lib/image';

export function Avatar({ profile, size = 40 }) {
  const name = profile?.displayName || profile?.name || 'IB';
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  if (profile?.avatar) {
    return <img src={profile.avatar} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />;
  }
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.34), background: 'linear-gradient(135deg, #3b7bff, #a855f7)', flex: 'none' }}
    >
      {initials || 'IB'}
    </span>
  );
}

export function VerifiedBadge({ label = 'ICEBACK VERIFIED' }) {
  return (
    <span className="verified-badge" title={label} aria-label={label}>
      <IconVerified width="14" height="14" />
    </span>
  );
}

/** Pick an image, compress it in the browser and hand back a data URL. */
export function ImageInput({ label, value, onChange, hint, round = false }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await readImageFile(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="row" style={{ gap: '0.7rem', alignItems: 'flex-start' }}>
        <div
          style={{
            width: round ? 64 : 96, height: round ? 64 : 60, borderRadius: round ? '50%' : 12,
            overflow: 'hidden', background: 'var(--surface-2)', flex: 'none',
            display: 'grid', placeItems: 'center', border: '1px solid var(--border)',
          }}
        >
          {value ? <img src={value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <IconCamera width="18" height="18" className="muted" />}
        </div>
        <div className="stack" style={{ gap: '0.3rem' }}>
          <div className="row-wrap">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => input.current?.click()} disabled={busy}>
              {busy ? 'Processing…' : value ? 'Change' : 'Upload'}
            </button>
            {value ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
                <IconClose width="13" height="13" /> Remove
              </button>
            ) : null}
          </div>
          {hint ? <span className="form-note">{hint}</span> : null}
          {error ? <span className="form-error">{error}</span> : null}
        </div>
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} hidden />
    </div>
  );
}
