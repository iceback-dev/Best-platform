import { useEffect, useState } from 'react';
import { post, get } from '../lib/api';
import { useToast } from '../lib/ui';
import { IconPhone, IconMail, IconPin, IconCheck } from '../components/Icons';

export default function Contact() {
  const { ok, err } = useToast();
  const [info, setInfo] = useState({ phone: '+263 78 837 7887', phoneRaw: '263788377887', email: 'hello@iceback.co.zw', hours: 'Monday to Friday, 08:00 – 17:00 (CAT)', address: 'Harare, Zimbabwe' });
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);

  useEffect(() => { get('/contact').then(setInfo).catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await post('/support', form);
      setSent(res);
      ok('Message received — we reply within one business day.');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (e2) {
      err(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">Contact us</span>
          <h1 style={{ marginTop: '0.6rem' }}>Talk to a human.</h1>
          <p className="lead">Sales, support, partnerships or a problem — reach us on the number below.</p>
        </div>
      </div>

      <section className="section-tight" style={{ paddingBottom: '4rem' }}>
        <div className="container">
          <div className="grid" style={{ gridTemplateColumns: '0.9fr 1.1fr', gap: 'clamp(1.2rem, 3vw, 2.4rem)', alignItems: 'start' }}>
            <div className="stack">
              <a href={`tel:+${info.phoneRaw}`} className="card card-hover" style={{ display: 'block' }}>
                <div className="row" style={{ gap: '0.8rem' }}>
                  <div className="feature-icon" style={{ margin: 0 }}><IconPhone /></div>
                  <div>
                    <div className="kpi-label">Call or WhatsApp</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{info.phone}</div>
                  </div>
                </div>
              </a>
              <a href={`mailto:${info.email}`} className="card card-hover" style={{ display: 'block' }}>
                <div className="row" style={{ gap: '0.8rem' }}>
                  <div className="feature-icon" style={{ margin: 0 }}><IconMail /></div>
                  <div>
                    <div className="kpi-label">Email</div>
                    <div style={{ fontWeight: 700 }}>{info.email}</div>
                  </div>
                </div>
              </a>
              <div className="card">
                <div className="row" style={{ gap: '0.8rem', alignItems: 'flex-start' }}>
                  <div className="feature-icon" style={{ margin: 0 }}><IconPin /></div>
                  <div>
                    <div className="kpi-label">Where we are</div>
                    <div className="small" style={{ fontWeight: 600 }}>{info.address}</div>
                    <div className="tiny muted" style={{ marginTop: 4 }}>{info.hours}</div>
                  </div>
                </div>
              </div>
              <a href={`https://wa.me/${info.phoneRaw}`} target="_blank" rel="noreferrer" className="btn btn-primary btn-block">Message us on WhatsApp</a>
            </div>

            <form className="card stack" onSubmit={submit} style={{ gap: '0.9rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem' }}>Send a message</h2>
                <p className="small muted">We answer every message.</p>
              </div>
              {sent ? (
                <div className="notice" style={{ background: 'var(--ok-soft)', borderColor: 'rgba(47,191,113,0.35)', color: '#9ff0c0' }}>
                  <IconCheck width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
                  <span>Thanks {form.name || ''} — your message is logged as ticket #{sent.id}. We reply within one business day.</span>
                </div>
              ) : null}
              <div className="grid grid-2" style={{ gap: '0.8rem' }}>
                <label className="field">
                  <span className="label">Your name</span>
                  <input className="input" required value={form.name} onChange={set('name')} />
                </label>
                <label className="field">
                  <span className="label">Email</span>
                  <input className="input" type="email" required value={form.email} onChange={set('email')} />
                </label>
              </div>
              <label className="field">
                <span className="label">Subject</span>
                <input className="input" value={form.subject} onChange={set('subject')} placeholder="Sales, support, partnership…" />
              </label>
              <label className="field">
                <span className="label">Message</span>
                <textarea className="textarea" required value={form.message} onChange={set('message')} placeholder="Tell us what you need." />
              </label>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
