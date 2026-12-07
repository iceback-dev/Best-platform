import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { get, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast, Spinner } from '../lib/ui';
import { IconBook, IconCheck } from '../components/Icons';

const CATEGORY_TONE = { business: 'badge-blue', marketing: 'badge-violet', finance: 'badge-ok', technology: 'badge-warn' };

export default function Academy() {
  const [courses, setCourses] = useState(null);
  const { user, refresh } = useAuth();
  const { ok, err } = useToast();
  const navigate = useNavigate();

  useEffect(() => { get('/courses').then(setCourses).catch(() => setCourses([])); }, []);

  const enroll = async (course) => {
    if (!user) { navigate('/login'); return; }
    try {
      await post(`/courses/${course.id}/enroll`);
      const fresh = await get('/courses');
      setCourses(fresh);
      refresh();
      ok(`Enrolled in “${course.title}”.`);
    } catch (e) {
      err(e.message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">ICEBACK Academy</span>
          <h1 style={{ marginTop: '0.6rem' }}>Learn the skills that grow income.</h1>
          <p className="lead">Short, practical courses. Your progress is saved and certificates are issued only when you genuinely finish.</p>
        </div>
      </div>

      <section className="section-tight" style={{ paddingBottom: '4rem' }}>
        <div className="container">
          {!courses ? <Spinner label="Loading courses" /> : (
            <div className="grid grid-3">
              {courses.map((c) => (
                <div key={c.id} className="card card-hover division-card">
                  <div className="row-between">
                    <div className="feature-icon"><IconBook /></div>
                    <span className={`badge ${CATEGORY_TONE[c.category] || 'badge-blue'}`}>{c.category}</span>
                  </div>
                  <h3>{c.title}</h3>
                  <p>{c.description}</p>
                  <div className="row-wrap tiny muted" style={{ gap: '0.7rem' }}>
                    <span>{c.level}</span><span>·</span><span>{c.lessons} lessons</span><span>·</span><span>{c.minutes} min</span>
                  </div>
                  {c.progress > 0 ? (
                    <div>
                      <div className="row-between tiny muted" style={{ marginBottom: 4 }}>
                        <span>Progress</span><span>{c.progress}%</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 99, background: 'var(--surface-2)', overflow: 'hidden' }}>
                        <div style={{ width: `${c.progress}%`, height: '100%', background: 'var(--grad)' }} />
                      </div>
                    </div>
                  ) : null}
                  <button className="btn btn-ghost btn-block" onClick={() => enroll(c)} style={{ marginTop: 'auto' }}>
                    {c.progress > 0 ? (c.progress >= 100 ? <><IconCheck width="15" height="15" /> Completed</> : 'Continue course') : 'Enrol free'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
