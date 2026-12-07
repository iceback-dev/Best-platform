import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { useTheme, useToast } from '../../lib/ui';
import { IconSun, IconMoon, IconUser, IconPhone, IconShield, IconArrow } from '../../components/Icons';

export default function Settings() {
  const { user, company } = useAuth();
  const { theme, toggle } = useTheme();
  const { ok } = useToast();
  const [installEvent, setInstallEvent] = useState(null);

  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setInstallEvent(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const install = async () => {
    if (!installEvent) { ok('Use your browser menu → “Add to Home screen” to install ICEBACK.'); return; }
    installEvent.prompt();
    await installEvent.userChoice.catch(() => {});
    setInstallEvent(null);
  };

  return (
    <>
      <div>
        <span className="eyebrow">Account</span>
        <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Profile &amp; settings</h1>
        <p className="small muted">Your details, appearance and app installation.</p>
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="row" style={{ gap: '0.9rem' }}>
            <span className="avatar" style={{ width: 54, height: 54, fontSize: '1.1rem', background: `linear-gradient(135deg, hsl(${user?.avatarHue || 230} 90% 58%), hsl(${(user?.avatarHue || 230) + 40} 90% 62%))` }}>
              {(user?.name || 'IB').split(' ').slice(0, 2).map((p) => p[0]).join('')}
            </span>
            <div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{user?.name}</div>
              <div className="small muted">{user?.email}</div>
              <span className="badge badge-violet" style={{ marginTop: 6 }}>{user?.role === 'admin' ? 'Administrator' : 'Member'}</span>
            </div>
          </div>
          <hr className="hr" />
          <div className="stack" style={{ gap: '0.6rem' }}>
            <div className="row-between small"><span className="muted row" style={{ gap: '0.4rem' }}><IconUser width="14" height="14" /> Workspace</span><span>{company?.name}</span></div>
            <div className="row-between small"><span className="muted">Industry</span><span style={{ textTransform: 'capitalize' }}>{company?.industry}</span></div>
            <div className="row-between small"><span className="muted">Your role</span><span style={{ textTransform: 'capitalize' }}>{company?.role}</span></div>
            <div className="row-between small"><span className="muted row" style={{ gap: '0.4rem' }}><IconPhone width="14" height="14" /> Support</span><span>+263 78 837 7887</span></div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="row-between">
              <div>
                <strong>Appearance</strong>
                <p className="small muted">Switch between the dark and light theme.</p>
              </div>
              <button className="btn btn-ghost" onClick={toggle}>
                {theme === 'dark' ? <><IconSun width="16" height="16" /> Light</> : <><IconMoon width="16" height="16" /> Dark</>}
              </button>
            </div>
          </div>

          <div className="card">
            <strong>Install on your phone</strong>
            <p className="small muted" style={{ marginTop: '0.3rem' }}>
              ICEBACK works as an Android app. Install it for a full-screen experience and offline shell.
            </p>
            <button className="btn btn-primary btn-block" style={{ marginTop: '0.7rem' }} onClick={install}>Install ICEBACK</button>
          </div>

          <Link to="/app/security" className="card card-hover" style={{ display: 'block' }}>
            <div className="row-between">
              <div className="row" style={{ gap: '0.6rem' }}>
                <IconShield width="18" height="18" />
                <div>
                  <strong className="small">Security &amp; activity</strong>
                  <div className="tiny muted">Change password, review recent actions</div>
                </div>
              </div>
              <IconArrow width="16" height="16" />
            </div>
          </Link>
        </div>
      </div>
    </>
  );
}
