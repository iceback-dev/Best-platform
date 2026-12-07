import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, post } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast, Spinner, Empty } from '../../lib/ui';
import { ImageInput, Avatar, VerifiedBadge } from '../../components/SocialBits';
import PostCard from '../../components/PostCard';
import AdSlot from '../../components/AdSlot';
import { IconPlus, IconSearch, IconUsers } from '../../components/Icons';

const TABS = [['feed', 'Feed'], ['mine', 'My posts'], ['saved', 'Saved'], ['discover', 'Discover']];
const KINDS = [['post', 'Post'], ['status', 'Status'], ['story', 'Story'], ['announcement', 'Announcement'], ['promotion', 'Promotion']];
const EXPIRY = [[60, '1 hour'], [360, '6 hours'], [1440, '24 hours'], [10080, '7 days']];

export default function Social() {
  const { user } = useAuth();
  const { ok, err } = useToast();
  const [tab, setTab] = useState('feed');
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [content, setContent] = useState('');
  const [media, setMedia] = useState(null);
  const [kind, setKind] = useState('post');
  const [visibility, setVisibility] = useState('public');
  const [expires, setExpires] = useState(1440);
  const [scheduledAt, setScheduledAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [profiles, setProfiles] = useState(null);
  const [query, setQuery] = useState('');
  const [following, setFollowing] = useState({});

  const load = useCallback(async (which) => {
    setPosts(null);
    setError('');
    try {
      if (which === 'discover') {
        setProfiles(await get(`/profiles${query ? `?q=${encodeURIComponent(query)}` : ''}`));
        return;
      }
      const path = which === 'mine' ? '/posts/mine' : which === 'saved' ? '/posts/saved' : '/feed';
      const data = await get(path);
      setPosts(Array.isArray(data) ? data : data.posts);
    } catch (e) {
      setError(e.message);
    }
  }, [query]);

  useEffect(() => { if (tab !== 'discover') load(tab); }, [tab, load]);
  useEffect(() => {
    if (tab !== 'discover') return undefined;
    const t = setTimeout(() => load('discover'), 250);
    return () => clearTimeout(t);
  }, [tab, query, load]);

  const publish = async (e) => {
    e.preventDefault();
    if (!content.trim() && !media) { err('Write something or add a photo first.'); return; }
    setBusy(true);
    try {
      const res = await post('/posts', {
        content: content.trim(), media, kind, visibility,
        expiresInMinutes: expires,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      });
      ok(res.post.status === 'scheduled' ? 'Post scheduled.' : 'Posted.');
      setContent(''); setMedia(null); setScheduledAt(''); setKind('post');
      setTab('mine');
      await load('mine');
    } catch (error) { err(error.message); } finally { setBusy(false); }
  };

  const follow = async (profile) => {
    try {
      const res = await post(`/profiles/${profile.username}/follow`);
      setFollowing((f) => ({ ...f, [profile.username]: res.following }));
      setProfiles((list) => list.map((p) => p.username === profile.username
        ? { ...p, isFollowing: res.following, followers: p.followers + (res.following ? 1 : -1) }
        : p));
      ok(res.following ? `Following ${profile.displayName}.` : res.requested ? 'Follow request sent.' : `Unfollowed ${profile.displayName}.`);
    } catch (error) { err(error.message); }
  };

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">ICEBACK Social</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Status &amp; publishing</h1>
          <p className="small muted">Posts, statuses and announcements from you and the accounts you follow.</p>
        </div>
        <Link to="/app/profile" className="btn btn-ghost btn-sm"><IconUsers width="15" height="15" /> My profile</Link>
      </div>

      <div className="chip-row">
        {TABS.map(([key, label]) => <button key={key} className={`chip${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>{label}</button>)}
      </div>

      {tab === 'feed' || tab === 'mine' ? (
        <form className="card stack" onSubmit={publish}>
          <textarea
            className="textarea"
            rows={3}
            placeholder="What's on your mind? Share a status, announcement or promotion…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={4000}
          />
          <ImageInput label="Photo (optional)" value={media} onChange={setMedia} hint="Images are resized in your browser before upload." />
          <div className="grid grid-3" style={{ gap: '0.6rem' }}>
            <label className="field"><span className="label">Type</span>
              <select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
                {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label className="field"><span className="label">Who can see it</span>
              <select className="select" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                <option value="public">Public</option>
                <option value="followers">Followers only</option>
                <option value="private">Only me</option>
              </select>
            </label>
            <label className="field"><span className="label">Schedule (optional)</span>
              <input className="input" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </label>
          </div>
          {kind === 'status' || kind === 'story' ? (
            <label className="field"><span className="label">Expires after</span>
              <select className="select" value={expires} onChange={(e) => setExpires(Number(e.target.value))}>
                {EXPIRY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          ) : null}
          <div className="row-between">
            <span className="tiny muted">Posts respect your audience settings and expire automatically when they should.</span>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Publishing…' : <><IconPlus width="15" height="15" /> {scheduledAt ? 'Schedule' : 'Publish'}</>}</button>
          </div>
        </form>
      ) : null}

      {tab === 'feed' ? <AdSlot placement="feed" compact /> : null}

      {tab === 'discover' ? (
        <>
          <div className="search-box" style={{ maxWidth: 420 }}>
            <IconSearch />
            <input className="input" placeholder="Search public profiles, businesses and creators…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search profiles" />
          </div>
          {profiles === null ? <Spinner label="Searching profiles" /> : profiles.length ? (
            <div className="grid grid-3">
              {profiles.map((p) => (
                <div key={p.userId} className="card stack" style={{ gap: '0.5rem' }}>
                  <div className="row" style={{ gap: '0.6rem' }}>
                    <Avatar profile={p} size={44} />
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 4 }}>
                        <Link to={`/u/${p.username}`} style={{ fontWeight: 700 }}>{p.displayName}</Link>
                        {p.verified ? <VerifiedBadge /> : null}
                      </div>
                      <div className="tiny muted">@{p.username} · {p.accountType}</div>
                    </div>
                  </div>
                  {p.bio ? <p className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.bio}</p> : null}
                  <div className="row-between">
                    <span className="tiny muted">{p.followers} followers · {p.posts} posts</span>
                    <button className={`btn btn-sm ${p.isFollowing ? 'btn-ghost' : 'btn-primary'}`} onClick={() => follow(p)}>
                      {p.isFollowing ? 'Following' : p.followRequested ? 'Requested' : 'Follow'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty title="No public profiles match">Try a different name, or invite your first customers to create an account.</Empty>}
        </>
      ) : error ? (
        <div className="form-error">{error}</div>
      ) : posts === null ? <Spinner label="Loading posts" /> : posts.length ? (
        <div className="stack">
          {posts.map((p) => <PostCard key={p.id} post={p} me={user} onChange={() => load(tab)} showVisibility={tab === 'mine'} />)}
        </div>
      ) : (
        <Empty title={tab === 'saved' ? 'Nothing saved yet' : tab === 'mine' ? 'You have not posted yet' : 'Your feed is quiet'}>
          {tab === 'saved' ? 'Tap Save on any post to keep it here.' : 'Publish a status or announcement above to get started.'}
        </Empty>
      )}
    </>
  );
}
