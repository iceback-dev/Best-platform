import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { relative, number } from '../lib/format';
import { Avatar, Badge, Empty, ErrorBox, LoadingBlock, Modal, Tabs } from '../components/UI';
import Uploader from '../components/Uploader';
import { AdSlotInline } from '../components/AdSlot';
import Icon from '../components/Icon';

function Composer({ onPosted }) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [media, setMedia] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!body.trim() && !media) { setError(new Error('Write something or attach a photo or video.')); return; }
    setBusy(true);
    setError(null);
    try {
      await api('/social/posts', {
        method: 'POST',
        body: { body, media_url: media || null, visibility, expires_at: expires ? new Date(expires).toISOString() : null },
      });
      setBody(''); setMedia(''); setExpires(''); setVisibility('public');
      toast.success('Posted.');
      onPosted();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="composer" onSubmit={submit}>
      {error && <div className="alert error mb">{error.message}</div>}
      <textarea placeholder="What's on your mind?" value={body} onChange={(e) => setBody(e.target.value)} />
      {media && <div className="post-media"><img src={media} alt="Attachment preview" /></div>}
      <div className="row between wrap" style={{ gap: 8 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <Uploader value={media} onChange={setMedia} label="Photo / video" compact />
          <select className="select" style={{ width: 150 }} value={visibility} onChange={(e) => setVisibility(e.target.value)} aria-label="Audience">
            <option value="public">Public</option>
            <option value="followers">Followers only</option>
            <option value="private">Only me</option>
          </select>
          <input
            className="input"
            style={{ width: 190 }}
            type="datetime-local"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            aria-label="Status expiry"
            title="Optional expiry — makes this a temporary status"
          />
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Posting…' : 'Post'}</button>
      </div>
      <p className="tiny muted" style={{ marginTop: 6 }}>Leave the expiry empty for a permanent post. Statuses expire automatically.</p>
    </form>
  );
}

function PostCard({ post, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const [comments, setComments] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [saved, setSaved] = useState(post.saved);
  const [count, setCount] = useState(post.comments);

  const toggleLike = async () => {
    try {
      const res = await api(`/social/posts/${post.id}/like`, { method: 'POST' });
      setLiked(res.liked);
      setLikes((n) => n + (res.liked ? 1 : -1));
    } catch (err) { toast.error(err.message); }
  };

  const toggleSave = async () => {
    try {
      const res = await api(`/social/posts/${post.id}/save`, { method: 'POST' });
      setSaved(res.saved);
      toast.success(res.saved ? 'Saved.' : 'Removed from saved.');
    } catch (err) { toast.error(err.message); }
  };

  const openComments = async () => {
    setLoadingComments(true);
    try {
      const data = await api(`/social/posts/${post.id}/comments`);
      setComments(data.items);
    } catch (err) { toast.error(err.message); } finally { setLoadingComments(false); }
  };

  const addComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      await api(`/social/posts/${post.id}/comments`, { method: 'POST', body: { body: commentText } });
      setCommentText('');
      setCount((n) => n + 1);
      await openComments();
      onChanged?.();
    } catch (err) { toast.error(err.message); }
  };

  const remove = async () => {
    if (!window.confirm('Delete this post?')) return;
    try {
      await api(`/social/posts/${post.id}`, { method: 'DELETE' });
      onChanged?.();
    } catch (err) { toast.error(err.message); }
  };

  const report = async () => {
    const reason = window.prompt('Why are you reporting this post?');
    if (!reason) return;
    try {
      await api('/social/report', { method: 'POST', body: { target_type: 'post', target_id: post.id, reason } });
      toast.success('Report sent to moderators.');
    } catch (err) { toast.error(err.message); }
  };

  return (
    <article className="post">
      <div className="post-head">
        <Link to={`/u/${post.username}`}><Avatar name={post.display_name || post.full_name} src={post.avatar_url} size={38} /></Link>
        <div className="grow">
          <div className="row" style={{ gap: 6 }}>
            <Link to={`/u/${post.username}`} className="bold small">{post.display_name || post.full_name}</Link>
            {post.verified && <span className="badge blue">verified</span>}
          </div>
          <div className="tiny muted">@{post.username} · {relative(post.created_at)}{post.expires_at ? ' · status' : ''}</div>
        </div>
        {post.user_id === user?.id && (
          <button className="btn btn-sm btn-ghost" onClick={remove} aria-label="Delete post"><Icon name="trash" size={14} /></button>
        )}
      </div>
      {post.body && <p className="post-body">{post.body}</p>}
      {post.media_url && (
        <div className="post-media">
          {/\.(mp4|webm)$/i.test(post.media_url) ? <video src={post.media_url} controls /> : <img src={post.media_url} alt="" />}
        </div>
      )}
      <div className="post-actions">
        <button className={liked ? 'liked' : ''} onClick={toggleLike}><Icon name="heart" size={15} /> {likes}</button>
        <button onClick={openComments}><Icon name="message" size={15} /> {count}</button>
        <button className={saved ? 'bold' : ''} onClick={toggleSave}><Icon name="bookmark" size={15} /> {saved ? 'Saved' : 'Save'}</button>
        <button onClick={report}><Icon name="flag" size={15} /> Report</button>
      </div>

      <Modal open={comments !== null} title="Comments" onClose={() => setComments(null)}>
        {loadingComments && <LoadingBlock />}
        {comments?.length === 0 && <p className="small muted">No comments yet.</p>}
        {comments?.map((c) => (
          <div key={c.id} className="row" style={{ alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <Avatar name={c.full_name} src={c.avatar_url} size={28} />
            <div>
              <div className="small bold">{c.full_name} <span className="tiny muted">@{c.username}</span></div>
              <div className="small">{c.body}</div>
              <div className="tiny muted">{relative(c.created_at)}</div>
            </div>
          </div>
        ))}
        <form className="row mt" onSubmit={addComment}>
          <input className="input grow" placeholder="Write a comment…" value={commentText} onChange={(e) => setCommentText(e.target.value)} />
          <button className="btn btn-primary btn-sm">Send</button>
        </form>
      </Modal>
    </article>
  );
}

export default function Feed() {
  const { user } = useAuth();
  const [tab, setTab] = useState('discover');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api(`/social/feed?scope=${tab}`);
      setPosts(data.items || []);
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(); }, [load, tick]);

  useEffect(() => {
    api('/social/suggestions').then((d) => setSuggestions(d.items)).catch(() => {});
  }, []);

  const follow = async (username) => {
    try {
      await api(`/social/users/${username}/follow`, { method: 'POST' });
      setSuggestions((s) => s.filter((x) => x.username !== username));
      setTick((t) => t + 1);
    } catch { /* ignore */ }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Feed</h1>
          <p>Posts and temporary statuses from your workspace, people you follow and public accounts.</p>
        </div>
        <Link to={`/u/${user?.username}`} className="btn btn-sm">My profile</Link>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) 280px', alignItems: 'start' }}>
        <div className="feed">
          <Composer onPosted={() => setTick((t) => t + 1)} />
          <Tabs
            tabs={[{ value: 'discover', label: 'Discover' }, { value: 'following', label: 'Following' }]}
            active={tab}
            onChange={setTab}
          />
          {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} /> : loading ? <LoadingBlock /> : posts.length === 0 ? (
            <div className="card">
              <Empty icon="message" title="Nothing in this feed yet" text={tab === 'following' ? 'Follow people to see their posts here.' : 'Post an update or follow public accounts to fill the feed.'} />
            </div>
          ) : (
            posts.map((post, index) => (
              <div key={post.id}>
                <PostCard post={post} onChanged={() => setTick((t) => t + 1)} />
                {index === 1 && <AdSlotInline placement="feed" />}
              </div>
            ))
          )}
        </div>

        <aside className="col">
          <div className="card tight">
            <div className="small bold mb">People to follow</div>
            {suggestions.length === 0 && <p className="tiny muted">No suggestions yet. Invite your team or customers to join ICEBACK.</p>}
            {suggestions.map((s) => (
              <div key={s.username} className="row between" style={{ padding: '6px 0' }}>
                <Link to={`/u/${s.username}`} className="row" style={{ gap: 8 }}>
                  <Avatar name={s.display_name || s.full_name} src={s.avatar_url} size={28} />
                  <span className="small truncate">{s.display_name || s.full_name}</span>
                </Link>
                <button className="btn btn-sm" onClick={() => follow(s.username)}>Follow</button>
              </div>
            ))}
          </div>
          <div className="card tight">
            <div className="small bold mb">Publish responsibly</div>
            <p className="tiny muted">
              Paid promotions belong in the <Link className="link" to="/app/ads">advertising manager</Link> and are
              labelled Sponsored. Verification badges are only granted after document review.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
