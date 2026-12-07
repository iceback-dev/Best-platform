import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { date, money } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead, Tabs } from '../components/UI';
import Uploader from '../components/Uploader';
import Icon from '../components/Icon';

const TYPES = ['full_time', 'part_time', 'contract', 'freelance', 'gig', 'internship'];

export default function JobsApp() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('browse');
  const [jobs, setJobs] = useState(null);
  const [mine, setMine] = useState([]);
  const [applications, setApplications] = useState([]);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', location: '', job_type: 'full_time', category: '', salary_min: '', salary_max: '', currency: 'USD' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [applyTo, setApplyTo] = useState(null);
  const [applyForm, setApplyForm] = useState({ cover_note: '', cv_url: '' });
  const [applicants, setApplicants] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      api(`/jobs?q=${encodeURIComponent(search)}`).then((d) => setJobs(d.items)).catch(setError);
    }, search ? 280 : 0);
    return () => clearTimeout(timer);
  }, [search, tick]);

  useEffect(() => {
    api('/jobs/mine').then((d) => setMine(d.items)).catch(() => {});
    api('/jobs/applications').then((d) => setApplications(d.items)).catch(() => {});
  }, [tick]);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/jobs', { method: 'POST', body: form });
      setCreateOpen(false);
      setForm({ title: '', description: '', location: '', job_type: 'full_time', category: '', salary_min: '', salary_max: '', currency: 'USD' });
      setTick((t) => t + 1);
      toast.success('Job posted.');
    } catch (err) { setFormError(err); } finally { setBusy(false); }
  };

  const apply = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/jobs/${applyTo.id}/apply`, { method: 'POST', body: applyForm });
      toast.success('Application sent.');
      setApplyTo(null);
      setApplyForm({ cover_note: '', cv_url: '' });
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  const openApplicants = async (job) => {
    try {
      setApplicants(await api(`/jobs/${job.id}/applications`));
    } catch (err) { toast.error(err.message); }
  };

  const setApplicationStatus = async (application, status) => {
    try {
      await api(`/jobs/applications/${application.id}`, { method: 'PATCH', body: { status } });
      setApplicants((a) => ({ ...a, items: a.items.map((i) => (i.id === application.id ? { ...i, status } : i)) }));
      toast.success(`Applicant marked ${status}.`);
    } catch (err) { toast.error(err.message); }
  };

  const closeJob = async (job) => {
    try {
      await api(`/jobs/${job.id}`, { method: 'PATCH', body: { status: job.status === 'open' ? 'closed' : 'open' } });
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead
        title="ICEBACK Jobs"
        subtitle="Real roles from real employers. Never send money to apply for a job."
        actions={<button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Icon name="plus" size={16} /> Post a job</button>}
      />

      <div className="alert warn mb">
        <Icon name="shield" size={16} />
        <div className="small">
          <strong>Recruitment safety:</strong> no legitimate employer asks for a payment to apply, for “training” before
          an interview, or for your mobile-money PIN. Report suspicious posts using the flag button.
        </div>
      </div>

      <Tabs
        tabs={[
          { value: 'browse', label: 'Find work', count: jobs?.length },
          { value: 'applications', label: 'My applications', count: applications.length },
          { value: 'postings', label: 'My postings', count: mine.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'browse' && (
        <>
          <input className="input mb" placeholder="Search jobs by title or description" value={search} onChange={(e) => setSearch(e.target.value)} />
          {error ? <ErrorBox error={error} /> : !jobs ? <LoadingBlock /> : jobs.length === 0 ? (
            <div className="card"><Empty icon="briefcase" title="No open jobs" text="Be the first to post a role, or check back later." /></div>
          ) : (
            <div className="col">
              {jobs.map((job) => (
                <div key={job.id} className="card">
                  <div className="row between wrap">
                    <div>
                      <strong>{job.title}</strong>
                      <div className="tiny muted">{job.company_name || `@${job.employer_username}`} · {job.location || 'Location not set'} · {job.job_type.replace('_', ' ')}</div>
                    </div>
                    <div className="row">
                      {(job.salary_min || job.salary_max) && (
                        <span className="small">{job.currency} {Number(job.salary_min || 0).toLocaleString()} – {Number(job.salary_max || 0).toLocaleString()}</span>
                      )}
                      <Badge>{job.status}</Badge>
                    </div>
                  </div>
                  <p className="small muted mt" style={{ whiteSpace: 'pre-wrap' }}>{job.description.slice(0, 320)}{job.description.length > 320 ? '…' : ''}</p>
                  <div className="row wrap mt">
                    <button className="btn btn-primary btn-sm" onClick={() => setApplyTo(job)}>Apply</button>
                    <button
                      className="btn btn-sm btn-ghost"
                      onClick={async () => {
                        const reason = window.prompt('Why are you reporting this job?');
                        if (!reason) return;
                        await api('/social/report', { method: 'POST', body: { target_type: 'job', target_id: job.id, reason } }).catch(() => {});
                        toast.success('Report sent.');
                      }}
                    ><Icon name="flag" size={14} /> Report</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'applications' && (
        applications.length === 0 ? (
          <div className="card"><Empty icon="file" title="No applications yet" text="Apply to a job and track its status here." /></div>
        ) : (
          <div className="card tight">
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Job</th><th>Applied</th><th>Status</th></tr></thead>
                <tbody>
                  {applications.map((a) => (
                    <tr key={a.id}><td>{a.title}</td><td className="muted small">{date(a.created_at)}</td><td><Badge>{a.status}</Badge></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {tab === 'postings' && (
        mine.length === 0 ? (
          <div className="card"><Empty icon="briefcase" title="You have not posted a job" text="Post a role to receive applications from ICEBACK members." /></div>
        ) : (
          <div className="col">
            {mine.map((job) => (
              <div key={job.id} className="card">
                <div className="row between wrap">
                  <div>
                    <strong>{job.title}</strong>
                    <div className="tiny muted">{date(job.created_at)} · {job.applications} applicant(s)</div>
                  </div>
                  <div className="row">
                    <Badge>{job.status}</Badge>
                    <button className="btn btn-sm" onClick={() => openApplicants(job)}>Applicants</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => closeJob(job)}>{job.status === 'open' ? 'Close' : 'Reopen'}</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <Modal
        open={createOpen}
        title="Post a job"
        onClose={() => setCreateOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="job-form" disabled={busy}>{busy ? 'Posting…' : 'Publish job'}</button>
          </>
        )}
      >
        <form id="job-form" onSubmit={create}>
          {formError && <div className="alert error mb">{formError.message}</div>}
          <div className="form-grid">
            <Field label="Job title *" className="full"><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Description *" className="full"><textarea className="textarea" rows={5} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Location"><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
            <Field label="Type">
              <select className="select" value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })}>
                {TYPES.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select>
            </Field>
            <Field label="Category"><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
            <Field label="Currency"><input className="input" maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} /></Field>
            <Field label="Salary from"><input className="input" type="number" min="0" value={form.salary_min} onChange={(e) => setForm({ ...form, salary_min: e.target.value })} /></Field>
            <Field label="Salary to"><input className="input" type="number" min="0" value={form.salary_max} onChange={(e) => setForm({ ...form, salary_max: e.target.value })} /></Field>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!applyTo}
        title={applyTo ? `Apply — ${applyTo.title}` : ''}
        onClose={() => setApplyTo(null)}
        footer={(
          <>
            <button className="btn btn-ghost" onClick={() => setApplyTo(null)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="apply-form" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button>
          </>
        )}
      >
        <form id="apply-form" onSubmit={apply}>
          <Field label="Cover note" hint="Tell the employer why you fit. Do not share bank details.">
            <textarea className="textarea" rows={4} value={applyForm.cover_note} onChange={(e) => setApplyForm({ ...applyForm, cover_note: e.target.value })} />
          </Field>
          <Field label="CV / portfolio" hint="Stored privately — only the employer can open it.">
            <Uploader
              value={applyForm.cv_url}
              onChange={(url) => setApplyForm({ ...applyForm, cv_url: url })}
              visibility="private"
              accept="application/pdf,image/*,application/msword"
              label="Upload CV"
              preview={false}
            />
          </Field>
        </form>
      </Modal>

      <Modal open={!!applicants} wide title={applicants ? `Applicants — ${applicants.job.title}` : ''} onClose={() => setApplicants(null)}>
        {applicants && applicants.items.length === 0 && <p className="small muted">No applications yet.</p>}
        {applicants?.items.map((a) => (
          <div key={a.id} className="card flat tight mb">
            <div className="row between wrap">
              <div>
                <strong className="small">{a.full_name}</strong> <span className="tiny muted">@{a.username}</span>
                <div className="tiny muted">{a.email} · applied {date(a.created_at)}</div>
              </div>
              <Badge>{a.status}</Badge>
            </div>
            {a.cover_note && <p className="small mt">{a.cover_note}</p>}
            <div className="row wrap mt">
              {a.cv_url && <a className="btn btn-sm" href={a.cv_url} target="_blank" rel="noreferrer"><Icon name="file" size={14} /> Open CV</a>}
              {['shortlisted', 'rejected', 'hired'].map((s) => (
                <button key={s} className="btn btn-sm" onClick={() => setApplicationStatus(a, s)}>{s}</button>
              ))}
            </div>
          </div>
        ))}
      </Modal>
    </div>
  );
}
