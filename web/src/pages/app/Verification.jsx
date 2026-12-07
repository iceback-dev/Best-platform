import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post, dateLabel } from '../../lib/api';
import { useToast, Spinner, Empty } from '../../lib/ui';
import { VerifiedBadge } from '../../components/SocialBits';
import { readDocumentFile } from '../../lib/image';
import { IconShield, IconCheck, IconClose, IconLock } from '../../components/Icons';

const KIND_LABEL = { personal: 'Personal identity', business: 'Business', creator: 'Creator', organisation: 'Organisation' };
const TONE = { pending: 'badge-warn', approved: 'badge-ok', rejected: 'badge-bad' };

export default function Verification() {
  const { ok, err } = useToast();
  const fileRef = useRef(null);
  const [data, setData] = useState(null);
  const [kind, setKind] = useState('business');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [document, setDocument] = useState(null);
  const [documentName, setDocumentName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await get('/verification')); } catch (e) { err(e.message); }
  }, [err]);

  useEffect(() => { load(); }, [load]);

  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      setDocument(await readDocumentFile(file));
      setDocumentName(file.name);
    } catch (error) { err(error.message); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await post('/verification', { kind, fullName, businessName, registrationNumber, notes, document });
      ok('Application submitted for human review.');
      setDocument(null); setDocumentName(''); setNotes(''); setRegistrationNumber('');
      await load();
    } catch (error) { err(error.message); } finally { setBusy(false); }
  };

  if (!data) return <Spinner label="Loading verification status" />;
  const pending = data.applications.some((a) => a.status === 'pending');

  return (
    <>
      <div>
        <span className="eyebrow">Trust &amp; safety</span>
        <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          ICEBACK VERIFIED {data.verified ? <VerifiedBadge /> : null}
        </h1>
        <p className="small muted">A verified badge means an ICEBACK administrator checked your documents by hand. It is never bought or granted automatically.</p>
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="card stack">
          <div className="row-between">
            <strong className="small">How it works</strong>
            <span className="badge badge-ok">Application fee: free</span>
          </div>
          <ul className="plan-features">
            {data.requirements.map((r) => <li key={r}><IconCheck />{r}</li>)}
          </ul>
          <div className="notice notice-info">
            <IconLock width="16" height="16" style={{ flex: 'none', marginTop: 2 }} />
            <span className="small">Your ID or registration document is stored privately and is never shown on your public profile or to other users.</span>
          </div>
          {data.verified ? (
            <div className="notice" style={{ background: 'var(--ok-soft)', borderColor: 'rgba(47,191,113,.35)', color: '#9ff0c3' }}>
              <VerifiedBadge />
              <span className="small">Your account is verified. The badge appears on your profile and posts until it is due for renewal.</span>
            </div>
          ) : null}
        </div>

        <form className="card stack" onSubmit={submit}>
          <strong className="small">Apply for verification</strong>
          <label className="field"><span className="label">Verification type</span>
            <select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          {kind === 'personal' ? (
            <label className="field"><span className="label">Full legal name</span>
              <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={160} required />
            </label>
          ) : (
            <>
              <label className="field"><span className="label">Business / organisation name</span>
                <input className="input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} maxLength={160} required />
              </label>
              <label className="field"><span className="label">Registration number (optional)</span>
                <input className="input" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} maxLength={80} placeholder="e.g. CR-1234/2024" />
              </label>
            </>
          )}
          <div className="field">
            <span className="label">Supporting document</span>
            <div className="row-wrap">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                {document ? 'Change document' : 'Attach ID or registration'}
              </button>
              {documentName ? <span className="tiny muted">{documentName}</span> : null}
            </div>
            <span className="form-note">PNG, JPG or PDF. Stored privately for administrators only.</span>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={pick} hidden />
          </div>
          <label className="field"><span className="label">Anything else the reviewer should know</span>
            <textarea className="textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
          </label>
          <button className="btn btn-primary" disabled={busy || pending || !document}>
            {busy ? 'Submitting…' : pending ? 'Application under review' : 'Submit application'}
          </button>
        </form>
      </div>

      <div>
        <strong className="small">Your applications</strong>
        {data.applications.length ? (
          <div className="stack" style={{ marginTop: '0.6rem' }}>
            {data.applications.map((a) => (
              <div key={a.id} className="card">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong>{KIND_LABEL[a.kind] || a.kind}</strong>
                      <span className={`badge ${TONE[a.status] || ''}`}>{a.status}</span>
                    </div>
                    <div className="tiny muted">
                      {a.businessName || a.fullName || '—'} · submitted {dateLabel(a.submittedAt)}
                      {a.reviewedAt ? ` · reviewed ${dateLabel(a.reviewedAt)}` : ''}
                      {a.expiresAt ? ` · valid until ${dateLabel(a.expiresAt)}` : ''}
                    </div>
                  </div>
                  <IconShield width="18" height="18" className="muted" />
                </div>
                {a.adminNote ? (
                  <p className="small" style={{ marginTop: '0.5rem', color: a.status === 'rejected' ? '#ffb3b5' : 'var(--text-soft)' }}>
                    Reviewer note: {a.adminNote}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : <Empty title="No applications yet"><span className="row" style={{ gap: 6, justifyContent: 'center' }}><IconClose width="14" height="14" /> Submit the form above to start.</span></Empty>}
      </div>
    </>
  );
}
