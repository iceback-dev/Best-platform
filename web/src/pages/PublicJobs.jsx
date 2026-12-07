import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { date } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal } from '../components/UI';
import Uploader from '../components/Uploader';

export function JobsPublic() {
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      api(`/jobs?q=${encodeURIComponent(q)}`).then((d) => setJobs(d.items)).catch(setError);
    }, q ? 280 : 0);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <PublicShell>
      <div className="container section">
        <div className="eyebrow">ICEBACK Jobs</div>
        <h1 style={{ margin: '8px 0' }}>Real work, real employers</h1>
        <p className="muted" style={{ maxWidth: 620 }}>
          Jobs, gigs and freelance opportunities posted by ICEBACK members. Never pay to apply.
        </p>
        <input className="input mt-lg" placeholder="Search jobs…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="col mt-lg">
          {error ? <ErrorBox error={error} /> : !jobs ? <LoadingBlock /> : jobs.length === 0 ? (
            <div className="card"><Empty icon="briefcase" title="No open jobs" text="Employers can post roles from their workspace." action={<Link to="/app/jobs" className="btn btn-primary btn-sm">Post a job</Link>} /></div>
          ) : jobs.map((job) => (
            <Link key={job.id} to={`/jobs/${job.id}`} className="card">
              <div className="row between wrap">
                <div>
                  <strong>{job.title}</strong>
                  <div className="tiny muted">{job.company_name || `@${job.employer_username}`} · {job.location || 'Location not set'}</div>
                </div>
                <div className="row"><Badge>{job.job_type.replace('_', ' ')}</Badge><span className="small muted">{job.applications} applied</span></div>
              </div>
              <p className="small muted mt">{job.description.slice(0, 200)}{job.description.length > 200 ? '…' : ''}</p>
            </Link>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}

export function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ cover_note: '', cv_url: '' });
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    api(`/jobs/${id}`).then((d) => { setData(d.item); setApplied(d.applied); }).catch(setError);
  }, [id]);

  const apply = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/jobs/${id}/apply`, { method: 'POST', body: form });
      setApplied(true);
      setOpen(false);
    } finally { setBusy(false); }
  };

  return (
    <PublicShell>
      <div className="container section">
        {error ? <ErrorBox error={error} /> : !data ? <LoadingBlock /> : (
          <div className="grid two" style={{ alignItems: 'start' }}>
            <div>
              <Link to="/jobs" className="small muted">← All jobs</Link>
              <h1 style={{ fontSize: '1.8rem', margin: '10px 0' }}>{data.title}</h1>
              <div className="row wrap small muted">
                <span>{data.company_name || `@${data.employer_username}`}</span>
                <span>· {data.location || 'Location not set'}</span>
                <span>· {data.job_type.replace('_', ' ')}</span>
                <span>· posted {date(data.created_at)}</span>
              </div>
              <p className="mt-lg" style={{ whiteSpace: 'pre-wrap' }}>{data.description}</p>
              {(data.salary_min || data.salary_max) && (
                <p className="mt">Salary: {data.currency} {Number(data.salary_min || 0).toLocaleString()} – {Number(data.salary_max || 0).toLocaleString()}</p>
              )}
            </div>
            <div className="card">
              <h3>Apply for this role</h3>
              <p className="small muted mt">Your CV is stored privately and shared only with this employer.</p>
              {applied ? (
                <div className="alert success mt">You have already applied. Track it under Jobs → My applications.</div>
              ) : user ? (
                <button className="btn btn-primary btn-block mt" onClick={() => setOpen(true)}>Apply now</button>
              ) : (
                <button className="btn btn-primary btn-block mt" onClick={() => navigate('/login')}>Sign in to apply</button>
              )}
              <p className="tiny muted mt">ICEBACK never asks for payment to apply. Report suspicious adverts.</p>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={open}
        title="Application"
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="public-apply" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button>
          </>
        )}
      >
        <form id="public-apply" onSubmit={apply}>
          <Field label="Cover note"><textarea className="textarea" rows={4} value={form.cover_note} onChange={(e) => setForm({ ...form, cover_note: e.target.value })} /></Field>
          <Field label="CV">
            <Uploader value={form.cv_url} onChange={(url) => setForm({ ...form, cv_url: url })} visibility="private" accept="application/pdf,image/*" label="Upload CV" preview={false} />
          </Field>
        </form>
      </Modal>
    </PublicShell>
  );
}
