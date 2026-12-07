import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get } from '../lib/api';
import { IconBriefcase, IconPin, IconShield, IconArrow } from '../components/Icons';
import { Spinner } from '../lib/ui';

export default function Jobs() {
  const [jobs, setJobs] = useState(null);
  useEffect(() => { get('/jobs').then(setJobs).catch(() => setJobs([])); }, []);

  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">ICEBACK Jobs</span>
          <h1 style={{ marginTop: '0.6rem' }}>Real roles. Real employers.</h1>
          <p className="lead">Vacancies and freelance gigs across the region. Every listing is moderated.</p>
          <div className="notice" style={{ marginTop: '1.2rem', maxWidth: 720 }}>
            <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
            <span className="small">
              <strong>Never pay to get a job.</strong> No legitimate employer asks for a fee, “registration”
              payment or your mobile-money PIN. Report any listing that does.
            </span>
          </div>
        </div>
      </div>

      <section className="section-tight" style={{ paddingBottom: '4rem' }}>
        <div className="container">
          {!jobs ? <Spinner label="Loading roles" /> : (
            <div className="stack" style={{ gap: '0.8rem' }}>
              {jobs.map((j) => (
                <div key={j.id} className="card card-hover">
                  <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
                    <div style={{ minWidth: 240 }}>
                      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                        <h3>{j.title}</h3>
                        <span className="badge badge-blue">{j.type}</span>
                      </div>
                      <div className="row small muted" style={{ gap: '0.9rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                        <span className="row" style={{ gap: '0.3rem' }}><IconBriefcase width="14" height="14" />{j.company}</span>
                        <span className="row" style={{ gap: '0.3rem' }}><IconPin width="14" height="14" />{j.location}</span>
                        <span>{j.salary}</span>
                      </div>
                      <p className="small muted" style={{ marginTop: '0.5rem' }}>{j.description}</p>
                    </div>
                    <Link to="/contact" className="btn btn-ghost">Apply <IconArrow width="15" height="15" /></Link>
                  </div>
                </div>
              ))}
              {!jobs.length ? <div className="empty">No roles are open right now. Check back soon.</div> : null}
            </div>
          )}

          <div className="card" style={{ marginTop: '1.6rem', background: 'var(--grad-soft)' }}>
            <div className="row-between" style={{ flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3>Hiring? Post a role.</h3>
                <p className="small muted" style={{ marginTop: '0.3rem' }}>Employer accounts include application tracking and moderation.</p>
              </div>
              <Link to="/contact" className="btn btn-primary">Post a vacancy</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
