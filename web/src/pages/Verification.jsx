import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { date } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, PageHead } from '../components/UI';
import Uploader from '../components/Uploader';
import Icon from '../components/Icon';

export default function Verification() {
  const toast = useToast();
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [form, setForm] = useState({ kind: 'personal', full_name: '', business_name: '', document_url: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    api('/social/verification').then((d) => setRequests(d.items)).catch(setError);
  }, [tick]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/social/verification', { method: 'POST', body: form });
      setForm({ kind: 'personal', full_name: '', business_name: '', document_url: '' });
      setTick((t) => t + 1);
      toast.success('Verification request submitted.');
    } catch (err) { setFormError(err); } finally { setBusy(false); }
  };

  const appeal = async (request) => {
    const note = window.prompt('Explain what has changed since the rejection:');
    if (!note) return;
    try {
      await api(`/social/verification/${request.id}/appeal`, { method: 'POST', body: { note } });
      toast.success('Appeal submitted.');
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  const open = requests?.find((r) => ['pending', 'appealed'].includes(r.status));

  return (
    <div>
      <PageHead title="ICEBACK VERIFIED" subtitle="Apply for a verification badge. Approval depends on document review — never on payment." />

      {error ? <ErrorBox error={error} /> : !requests ? <LoadingBlock /> : (
        <div className="grid two" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-title"><h3>Your applications</h3></div>
            {requests.length === 0 ? (
              <Empty icon="shield" title="No applications yet" text="Apply for personal, business, creator or organisation verification." />
            ) : (
              <div className="col" style={{ gap: 10 }}>
                {requests.map((r) => (
                  <div key={r.id} className="card flat tight">
                    <div className="row between">
                      <strong className="small">{r.kind} verification</strong>
                      <Badge>{r.status}</Badge>
                    </div>
                    <div className="tiny muted mt">Submitted {date(r.created_at)} · {r.full_name}</div>
                    {r.review_note && <div className="small mt">Reviewer note: {r.review_note}</div>}
                    {r.status === 'rejected' && (
                      <button className="btn btn-sm mt" onClick={() => appeal(r)}>Appeal decision</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form className="card col" onSubmit={submit}>
            <h3>{open ? 'Application under review' : 'New application'}</h3>
            {formError && <div className="alert error">{formError.message}</div>}
            {open && <div className="alert info">You already have an application under review. You can apply again after a decision.</div>}
            <Field label="Verification type">
              <select className="select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="personal">Personal identity</option>
                <option value="business">Business</option>
                <option value="creator">Creator</option>
                <option value="organisation">Organisation</option>
              </select>
            </Field>
            <Field label="Full legal name / organisation *">
              <input className="input" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </Field>
            {(form.kind === 'business' || form.kind === 'organisation') && (
              <Field label="Registered business name">
                <input className="input" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} />
              </Field>
            )}
            <Field label="Supporting document *" hint="Uploaded privately — only you and the reviewing administrator can open it. Do not upload anything you would not give a bank.">
              <Uploader
                value={form.document_url}
                onChange={(url) => setForm({ ...form, document_url: url })}
                visibility="private"
                accept="image/*,application/pdf"
                label="Upload document"
                preview={false}
              />
            </Field>
            <button className="btn btn-primary" disabled={busy || !!open}>{busy ? 'Submitting…' : 'Submit application'}</button>
            <p className="tiny muted">
              Payment for a review service never guarantees approval. ICEBACK checks the document and the account
              history before granting a badge, and can revoke a badge if the account later breaks the rules.
            </p>
          </form>
        </div>
      )}
    </div>
  );
}
