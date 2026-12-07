import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { get, patch, post } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast, Spinner } from '../../lib/ui';
import { Avatar, ImageInput, VerifiedBadge } from '../../components/SocialBits';
import { IconCheck, IconUsers, IconShield, IconShare, IconMegaphone } from '../../components/Icons';

const SOCIAL_FIELDS = [
  ['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['instagram', 'Instagram'],
  ['x', 'X / Twitter'], ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'],
];

export default function Profile() {
  const { refresh } = useAuth();
  const { ok, err } = useToast();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState('');
  const [requests, setRequests] = useState([]);

  const load = useCallback(async () => {
    try {
      const res = await get('/profiles/me');
      setData(res);
      setForm({
        displayName: res.profile.displayName, username: res.profile.username, bio: res.profile.bio,
        accountType: res.profile.accountType, visibility: res.profile.visibility,
        website: res.profile.website, contactEmail: res.profile.contactEmail, contactPhone: res.profile.contactPhone,
        allowFollows: res.profile.allowFollows, allowMessages: res.profile.allowMessages, allowComments: res.profile.allowComments,
        avatar: res.profile.avatar, cover: res.profile.cover, socials: { ...res.profile.socials },
      });
      if (res.profile.visibility === 'private') {
        setRequests(await get('/profiles/me/follow-requests').catch(() => []));
      } else {
        setRequests([]);
      }
    } catch (e) {
      err(e.message);
    }
  }, [err]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!form?.username) return;
    QRCode.toDataURL(`${window.location.origin}/u/${form.username}`, { width: 200, margin: 1, color: { dark: '#0b1220', light: '#ffffff' } })
      .then(setQr).catch(() => setQr(''));
  }, [form?.username]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setSocial = (key, value) => setForm((f) => ({ ...f, socials: { ...f.socials, [key]: value } }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await patch('/profiles/me', form);
      await refresh();
      await load();
      ok('Profile updated — it is live immediately.');
    } catch (error) { err(error.message); } finally { setBusy(false); }
  };

  const decide = async (userId, action) => {
    try {
      await post(`/profiles/me/follow-requests/${userId}`, { action });
      setRequests((list) => list.filter((r) => r.userId !== userId));
      ok(action === 'accept' ? 'Follow request accepted.' : 'Request declined.');
    } catch (error) { err(error.message); }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/u/${form.username}`;
    try { await navigator.clipboard.writeText(url); ok('Profile link copied.'); } catch { ok(url); }
  };

  if (!form || !data) return <Spinner label="Loading your profile" />;
  const { plan, used } = data;
  const limits = plan.limits;

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">ICEBACK Social</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>My profile</h1>
          <p className="small muted">Your public identity across the website, app and marketplace.</p>
        </div>
        <div className="row-wrap">
          <Link to={`/u/${form.username}`} className="btn btn-ghost btn-sm">View public profile</Link>
          <Link to="/app/verification" className="btn btn-ghost btn-sm"><IconShield width="15" height="15" /> {data.profile.verified ? 'Verified' : 'Get verified'}</Link>
        </div>
      </div>

      <div className="grid split-main" style={{ alignItems: 'start' }}>
        <form className="card stack" onSubmit={save}>
          <ImageInput label="Cover photo" value={form.cover} onChange={(v) => set('cover', v)} hint="Wide image, shown at the top of your profile." />
          <ImageInput label="Profile picture" value={form.avatar} onChange={(v) => set('avatar', v)} round />

          <div className="grid grid-2" style={{ gap: '0.6rem' }}>
            <label className="field"><span className="label">Display name</span>
              <input className="input" value={form.displayName} onChange={(e) => set('displayName', e.target.value)} maxLength={120} required />
            </label>
            <label className="field"><span className="label">Username</span>
              <input className="input" value={form.username} onChange={(e) => set('username', e.target.value.toLowerCase())} maxLength={30} pattern="[a-z0-9_.]{3,30}" required />
              <span className="form-note">iceback.co.zw/u/{form.username || 'yourname'}</span>
            </label>
          </div>

          <label className="field"><span className="label">Bio / business description</span>
            <textarea className="textarea" rows={3} value={form.bio} onChange={(e) => set('bio', e.target.value)} maxLength={600} placeholder="What you do, where you are, and what customers can expect." />
          </label>

          <div className="grid grid-2" style={{ gap: '0.6rem' }}>
            <label className="field"><span className="label">Account type</span>
              <select className="select" value={form.accountType} onChange={(e) => set('accountType', e.target.value)}>
                <option value="personal">Personal</option>
                <option value="creator">Creator</option>
                <option value="business">Business</option>
              </select>
            </label>
            <label className="field"><span className="label">Account visibility</span>
              <select className="select" value={form.visibility} onChange={(e) => set('visibility', e.target.value)}>
                <option value="public">Public — discoverable</option>
                <option value="private">Private — followers only</option>
              </select>
            </label>
          </div>

          <div className="grid grid-2" style={{ gap: '0.6rem' }}>
            <label className="field"><span className="label">Website</span>
              <input className="input" value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" maxLength={200} />
            </label>
            <label className="field"><span className="label">Contact email</span>
              <input className="input" type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} maxLength={160} />
            </label>
          </div>
          <label className="field"><span className="label">Contact phone</span>
            <input className="input" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} placeholder="+263 …" maxLength={40} />
          </label>

          <div>
            <span className="label">Social links</span>
            <div className="grid grid-2" style={{ gap: '0.5rem', marginTop: '0.4rem' }}>
              {SOCIAL_FIELDS.map(([key, label]) => (
                <label className="field" key={key}><span className="label">{label}</span>
                  <input className="input" value={form.socials[key] || ''} onChange={(e) => setSocial(key, e.target.value)} placeholder="https://" maxLength={200} />
                </label>
              ))}
            </div>
          </div>

          <div className="stack" style={{ gap: '0.5rem' }}>
            {[['allowFollows', 'Allow new followers'], ['allowMessages', 'Allow messages and enquiries'], ['allowComments', 'Allow comments on my posts']].map(([key, label]) => (
              <label key={key} className="row" style={{ gap: '0.5rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={!!form[key]} onChange={(e) => set(key, e.target.checked)} />
                <span className="small">{label}</span>
              </label>
            ))}
          </div>

          <div className="row-between">
            <span className="tiny muted">Profile updates appear immediately across the site and app.</span>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : <><IconCheck width="15" height="15" /> Save profile</>}</button>
          </div>
        </form>

        <div className="stack">
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="profile-cover" style={form.cover ? { backgroundImage: `url(${form.cover})` } : undefined} />
            <div className="stack" style={{ padding: '0 1rem 1rem', marginTop: -26 }}>
              <div className="row" style={{ gap: '0.6rem', alignItems: 'flex-end' }}>
                <span style={{ border: '3px solid var(--surface-solid)', borderRadius: '50%', lineHeight: 0 }}><Avatar profile={{ ...data.profile, ...form }} size={62} /></span>
                <div style={{ paddingBottom: 4 }}>
                  <div className="row" style={{ gap: 4 }}>
                    <strong>{form.displayName}</strong>
                    {data.profile.verified ? <VerifiedBadge /> : null}
                  </div>
                  <div className="tiny muted">@{form.username} · {form.accountType}</div>
                </div>
              </div>
              {form.bio ? <p className="small muted">{form.bio}</p> : <p className="small muted">Add a short bio so people know what you do.</p>}
              <div className="row" style={{ gap: '1rem' }}>
                <span className="tiny muted"><b style={{ color: 'var(--text)' }}>{data.profile.followers}</b> followers</span>
                <span className="tiny muted"><b style={{ color: 'var(--text)' }}>{data.profile.posts}</b> posts</span>
                <span className="tiny muted"><b style={{ color: 'var(--text)' }}>{data.profile.profileVisits}</b> visits</span>
              </div>
            </div>
          </div>

          <div className="card stack" style={{ gap: '0.6rem' }}>
            <strong className="small">Share your profile</strong>
            {qr ? <img src={qr} alt="Profile QR code" style={{ width: 150, height: 150, borderRadius: 10, background: '#fff', padding: 6 }} /> : null}
            <span className="tiny muted mono" style={{ wordBreak: 'break-all' }}>iceback.co.zw/u/{form.username}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={copyLink}><IconShare width="14" height="14" /> Copy link</button>
          </div>

          <div className="card">
            <div className="row-between">
              <strong className="small">Plan &amp; limits</strong>
              <span className="badge badge-violet">{plan.name}</span>
            </div>
            <div className="stack" style={{ gap: '0.45rem', marginTop: '0.6rem' }}>
              <div className="row-between small"><span className="muted">Posts this month</span><span>{used.postsThisMonth} / {limits.posts_month < 0 ? 'Unlimited' : limits.posts_month}</span></div>
              <div className="row-between small"><span className="muted">Saved designs</span><span>{used.creatives} / {limits.creatives < 0 ? 'Unlimited' : limits.creatives}</span></div>
              <div className="row-between small"><span className="muted">Active ad campaigns</span><span>{used.activeAds} / {limits.ads_active < 0 ? 'Unlimited' : limits.ads_active}</span></div>
            </div>
            {plan.code === 'free' ? (
              <p className="tiny muted" style={{ marginTop: '0.5rem' }}>
                Free plan: {limits.posts_month} posts/month, {limits.creatives} saved designs, {limits.ads_active} active ad campaign. Paid packages add more.
              </p>
            ) : null}
            <Link to="/app/billing" className="btn btn-ghost btn-sm btn-block" style={{ marginTop: '0.6rem' }}>Compare plans &amp; limits</Link>
          </div>

          {form.visibility === 'private' ? (
            <div className="card">
              <strong className="small row" style={{ gap: '0.4rem' }}><IconUsers width="15" height="15" /> Follow requests</strong>
              {requests.length ? requests.map((r) => (
                <div key={r.userId} className="row-between" style={{ marginTop: '0.5rem', gap: '0.5rem' }}>
                  <div className="row" style={{ gap: '0.45rem' }}>
                    <Avatar profile={{ displayName: r.displayName, avatar: r.avatar }} size={30} />
                    <span className="small">{r.displayName}</span>
                  </div>
                  <div className="row" style={{ gap: '0.3rem' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => decide(r.userId, 'accept')}>Accept</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => decide(r.userId, 'reject')}>Decline</button>
                  </div>
                </div>
              )) : <p className="small muted" style={{ marginTop: '0.4rem' }}>No pending requests.</p>}
            </div>
          ) : null}

          <Link to="/app/ads" className="card card-hover" style={{ display: 'block' }}>
            <div className="row-between">
              <div className="row" style={{ gap: '0.6rem' }}>
                <IconMegaphone width="18" height="18" />
                <div><strong className="small">Advertise your business</strong><div className="tiny muted">Packages from $5 with automatic expiry</div></div>
              </div>
              <IconShare width="15" height="15" />
            </div>
          </Link>
        </div>
      </div>
    </>
  );
}
