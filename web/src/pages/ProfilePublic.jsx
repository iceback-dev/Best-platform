import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { get, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast, Spinner, Empty } from '../lib/ui';
import { Avatar, VerifiedBadge } from '../components/SocialBits';
import PostCard from '../components/PostCard';
import { IconLock, IconShare, IconGlobe, IconMail, IconPhone, IconShield } from '../components/Icons';

const REASONS = ['Spam', 'Impersonation', 'Misleading', 'Harassment', 'Other'];

export default function ProfilePublic() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ok, err } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await get(`/profiles/${encodeURIComponent(username)}`);
      setData(res);
    } catch (e) {
      setError(e.message);
    }
  }, [username]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    QRCode.toDataURL(`${window.location.origin}/u/${username}`, { width: 200, margin: 1, color: { dark: '#0b1220', light: '#ffffff' } })
      .then(setQr).catch(() => setQr(''));
  }, [username]);

  const follow = async () => {
    if (!user) { navigate('/login', { state: { from: `/u/${username}` } }); return; }
    try {
      const res = await post(`/profiles/${username}/follow`);
      ok(res.following ? `Following ${data.profile.displayName}.` : res.requested ? 'Follow request sent.' : 'Unfollowed.');
      await load();
    } catch (e) { err(e.message); }
  };

  const block = async () => {
    if (!user) { navigate('/login'); return; }
    if (!window.confirm(`Block @${username}? They will not be able to follow you or see your posts.`)) return;
    try {
      const res = await post(`/profiles/${username}/block`);
      ok(res.blocked ? 'Account blocked.' : 'Account unblocked.');
      await load();
    } catch (e) { err(e.message); }
  };

  const report = async (reason) => {
    setBusy(true);
    try {
      const res = await post(`/profiles/${username}/report`, { reason });
      ok(res.note || 'Report received.');
      setReportOpen(false);
    } catch (e) { err(e.message); } finally { setBusy(false); }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); ok('Profile link copied.'); } catch { ok(window.location.href); }
  };

  if (error) return <section className="section-tight"><div className="container"><div className="form-error">{error}</div><Link to="/" className="btn btn-ghost" style={{ marginTop: '1rem' }}>Back to home</Link></div></section>;
  if (!data) return <section className="section-tight"><div className="container"><Spinner label="Loading profile" /></div></section>;

  const { profile, posts, locked } = data;
  const socials = Object.entries(profile.socials || {}).filter(([, v]) => /^https?:\/\//i.test(v));

  return (
    <section className="section-tight">
      <div className="container">
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="profile-cover large" style={profile.cover ? { backgroundImage: `url(${profile.cover})` } : undefined} />
          <div style={{ padding: '0 1.4rem 1.4rem', marginTop: -40 }}>
            <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem', alignItems: 'flex-end' }}>
              <div className="row" style={{ gap: '0.8rem', alignItems: 'flex-end' }}>
                <span style={{ border: '4px solid var(--surface-solid)', borderRadius: '50%', lineHeight: 0 }}><Avatar profile={profile} size={92} /></span>
                <div style={{ paddingBottom: 6 }}>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: 'clamp(1.3rem, 2.4vw, 1.7rem)' }}>{profile.displayName}</h2>
                    {profile.verified ? <VerifiedBadge /> : null}
                  </div>
                  <div className="small muted">@{profile.username} · {profile.accountType}{profile.visibility === 'private' ? ' · private account' : ''}</div>
                </div>
              </div>
              <div className="row-wrap">
                {profile.isSelf ? (
                  <Link to="/app/profile" className="btn btn-primary btn-sm">Edit my profile</Link>
                ) : (
                  <button className="btn btn-primary btn-sm" onClick={follow}>
                    {profile.isFollowing ? 'Following' : profile.followRequested ? 'Requested' : 'Follow'}
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={copy}><IconShare width="14" height="14" /> Share</button>
                {!profile.isSelf && user ? (
                  <>
                    <button className="btn btn-ghost btn-sm" onClick={() => setReportOpen((v) => !v)}>Report</button>
                    <button className="btn btn-ghost btn-sm" onClick={block}>Block</button>
                  </>
                ) : null}
              </div>
            </div>

            <div className="row" style={{ gap: '1.4rem', marginTop: '1rem' }}>
              <span className="small muted"><b style={{ color: 'var(--text)' }}>{profile.followers}</b> followers</span>
              <span className="small muted"><b style={{ color: 'var(--text)' }}>{profile.following}</b> following</span>
              <span className="small muted"><b style={{ color: 'var(--text)' }}>{profile.posts}</b> posts</span>
              <span className="small muted"><b style={{ color: 'var(--text)' }}>{profile.profileVisits}</b> visits</span>
            </div>

            {profile.bio ? <p className="small" style={{ marginTop: '0.8rem', maxWidth: '70ch' }}>{profile.bio}</p> : null}

            <div className="row-wrap" style={{ marginTop: '0.7rem', gap: '0.4rem' }}>
              {profile.website && /^https?:\/\//i.test(profile.website) ? (
                <a className="chip" href={profile.website} target="_blank" rel="noreferrer"><IconGlobe width="13" height="13" /> Website</a>
              ) : null}
              {profile.contactEmail ? <a className="chip" href={`mailto:${profile.contactEmail}`}><IconMail width="13" height="13" /> {profile.contactEmail}</a> : null}
              {profile.contactPhone ? <a className="chip" href={`tel:${profile.contactPhone}`}><IconPhone width="13" height="13" /> {profile.contactPhone}</a> : null}
              {socials.map(([key, url]) => <a key={key} className="chip" href={url} target="_blank" rel="noreferrer">{key}</a>)}
              {profile.verified ? <span className="chip" style={{ borderColor: 'rgba(47,191,113,.4)', color: '#9ff0c3' }}><IconShield width="13" height="13" /> Verified business</span> : null}
            </div>

            {reportOpen ? (
              <div className="report-row" style={{ marginTop: '0.6rem' }}>
                <span className="tiny muted">Report reason:</span>
                {REASONS.map((r) => <button key={r} className="chip" disabled={busy} onClick={() => report(r)}>{r}</button>)}
              </div>
            ) : null}
          </div>
        </div>

        <div className="grid split-aside" style={{ alignItems: 'start', marginTop: '1.2rem' }}>
          <div className="stack">
            <div className="row-between">
              <strong>{locked ? 'Private account' : 'Posts'}</strong>
              <span className="tiny muted">Only content this account shares with you appears here.</span>
            </div>
            {locked ? (
              <div className="card"><Empty icon={<IconLock width="22" height="22" />} title="This account is private">Follow this account and wait to be accepted to see their posts.</Empty></div>
            ) : posts.length ? (
              posts.map((p) => <PostCard key={p.id} post={p} me={user} onChange={load} />)
            ) : <Empty title="No posts yet">When this account publishes a status or announcement it will appear here.</Empty>}
          </div>

          <aside className="stack">
            <div className="card stack" style={{ gap: '0.5rem' }}>
              <strong className="small">Share this profile</strong>
              {qr ? <img src={qr} alt="Profile QR code" style={{ width: 160, height: 160, background: '#fff', padding: 6, borderRadius: 10 }} /> : null}
              <span className="tiny muted mono" style={{ wordBreak: 'break-all' }}>iceback.co.zw/u/{profile.username}</span>
              <button className="btn btn-ghost btn-sm" onClick={copy}><IconShare width="14" height="14" /> Copy link</button>
            </div>
            {!user ? (
              <div className="card">
                <strong className="small">Join ICEBACK</strong>
                <p className="tiny muted" style={{ marginTop: 4 }}>Create a free account to follow this business and receive updates.</p>
                <Link to="/register" className="btn btn-primary btn-sm btn-block" style={{ marginTop: '0.6rem' }}>Create free account</Link>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </section>
  );
}
