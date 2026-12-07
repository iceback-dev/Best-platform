import { useEffect, useState } from 'react';
import { get, post } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast, Spinner } from '../../lib/ui';
import { IconBook, IconCheck } from '../../components/Icons';

export default function AppAcademy() {
  const [courses, setCourses] = useState(null);
  const { refresh } = useAuth();
  const { ok, err } = useToast();

  const load = () => get('/courses').then(setCourses).catch(() => setCourses([]));
  useEffect(() => { load(); }, []);

  const enrol = async (course) => {
    try { await post(`/courses/${course.id}/enroll`); await load(); ok(`Enrolled in “${course.title}”.`); } catch (e) { err(e.message); }
  };

  const advance = async (course) => {
    const next = Math.min(100, (course.progress || 0) + 20);
    try {
      const res = await post(`/courses/${course.id}/progress`, { progress: next });
      await load();
      refresh();
      ok(res.certificate ? 'Course completed — certificate earned.' : `Progress saved: ${res.progress}%.`);
    } catch (e) { err(e.message); }
  };

  return (
    <>
      <div>
        <span className="eyebrow">ICEBACK Academy</span>
        <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>My learning</h1>
        <p className="small muted">Progress is saved to your account. Certificates are issued when you reach 100%.</p>
      </div>

      {!courses ? <Spinner /> : (
        <div className="grid grid-3">
          {courses.map((c) => (
            <div key={c.id} className="card division-card">
              <div className="row-between">
                <div className="feature-icon"><IconBook /></div>
                <span className="badge badge-blue">{c.category}</span>
              </div>
              <h3 style={{ fontSize: '1rem' }}>{c.title}</h3>
              <p className="small">{c.description}</p>
              {c.progress > 0 ? (
                <div>
                  <div className="row-between tiny muted" style={{ marginBottom: 4 }}><span>Progress</span><span>{c.progress}%</span></div>
                  <div style={{ height: 6, borderRadius: 99, background: 'var(--surface-2)', overflow: 'hidden' }}>
                    <div style={{ width: `${c.progress}%`, height: '100%', background: 'var(--grad)' }} />
                  </div>
                </div>
              ) : null}
              {c.progress > 0 ? (
                <button className="btn btn-ghost btn-block btn-sm" onClick={() => advance(c)} style={{ marginTop: 'auto' }} disabled={c.progress >= 100}>
                  {c.progress >= 100 ? <><IconCheck width="14" height="14" /> Completed</> : 'Mark next lesson complete'}
                </button>
              ) : (
                <button className="btn btn-primary btn-block btn-sm" onClick={() => enrol(c)} style={{ marginTop: 'auto' }}>Enrol free</button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
