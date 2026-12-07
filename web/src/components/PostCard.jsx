import { useState } from 'react';
import { Link } from 'react-router-dom';
import { del, get, patch, post as apiPost, dateLabel } from '../lib/api';
import { useToast } from '../lib/ui';
import { Avatar, VerifiedBadge } from './SocialBits';
import { IconHeart, IconChat, IconBookmark, IconShare, IconTrash, IconClose } from './Icons';

const KIND_LABEL = { status: 'Status', story: 'Story', announcement: 'Announcement', promotion: 'Promotion' };
const REASONS = ['Spam', 'Misleading', 'Harassment', 'Copyright', 'Other'];

export default function PostCard({ post, me, onChange, showVisibility = false }) {
  const { ok, err } = useToast();
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [saved, setSaved] = useState(post.saved);
  const [openComments, setOpenComments] = useState(false);
  const [comments, setComments] = useState(null);
  const [commentText, setCommentText] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.content);
  const [reportOpen, setReportOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const like = async () => {
    try {
      const res = await apiPost(`/posts/${post.id}/like`);
      setLiked(res.liked);
      setLikes(res.likes);
    } catch (e) { err(e.message); }
  };

  const save = async () => {
    try {
      const res = await apiPost(`/posts/${post.id}/save`);
      setSaved(res.saved);
      ok(res.saved ? 'Saved to your collection.' : 'Removed from saved.');
    } catch (e) { err(e.message); }
  };

  const toggleComments = async () => {
    const next = !openComments;
    setOpenComments(next);
    if (next && !comments) {
      try { setComments(await get(`/posts/${post.id}/comments`)); } catch (e) { err(e.message); }
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setBusy(true);
    try {
      const res = await apiPost(`/posts/${post.id}/comments`, { content: commentText.trim() });
      setComments((list) => [...(list || []), res.comment]);
      setCommentText('');
    } catch (error) { err(error.message); } finally { setBusy(false); }
  };

  const saveEdit = async () => {
    setBusy(true);
    try {
      await patch(`/posts/${post.id}`, { content: draft, visibility: post.visibility });
      setEditing(false);
      ok('Post updated.');
      onChange?.();
    } catch (e) { err(e.message); } finally { setBusy(false); }
  };

  const archive = async () => {
    try {
      const res = await apiPost(`/posts/${post.id}/archive`);
      ok(res.status === 'archived' ? 'Post archived.' : 'Post restored.');
      onChange?.();
    } catch (e) { err(e.message); }
  };

  const remove = async () => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await del(`/posts/${post.id}`);
      ok('Post deleted.');
      onChange?.();
    } catch (e) { err(e.message); }
  };

  const report = async (reason) => {
    try {
      const res = await apiPost(`/posts/${post.id}/report`, { reason });
      ok(res.note || 'Report received.');
      setReportOpen(false);
    } catch (e) { err(e.message); }
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/u/${post.author.username}`;
    try { await navigator.clipboard.writeText(url); ok('Profile link copied.'); } catch { ok(url); }
  };

  return (
    <article className="card post-card" data-post-id={post.id}>
      <header className="post-head">
        <Link to={`/u/${post.author.username}`}><Avatar profile={post.author} size={42} /></Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ gap: 5, flexWrap: 'wrap' }}>
            <Link to={`/u/${post.author.username}`} style={{ fontWeight: 700 }}>{post.author.displayName}</Link>
            {post.author.verified ? <VerifiedBadge /> : null}
            {KIND_LABEL[post.kind] ? <span className="badge badge-violet">{KIND_LABEL[post.kind]}</span> : null}
            {post.status !== 'published' ? <span className="badge badge-warn">{post.status}</span> : null}
            {showVisibility ? <span className="badge">{post.visibility}</span> : null}
          </div>
          <div className="tiny muted">
            @{post.author.username} · {dateLabel(post.createdAt)}
            {post.expiresAt ? ` · expires ${dateLabel(post.expiresAt)}` : ''}
            {post.scheduledAt ? ` · scheduled ${dateLabel(post.scheduledAt)}` : ''}
          </div>
        </div>
        {post.isOwner ? (
          <div className="row" style={{ gap: 2 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => { setEditing((v) => !v); setDraft(post.content); }}>Edit</button>
            <button className="btn btn-ghost btn-sm" onClick={archive}>{post.status === 'archived' ? 'Restore' : 'Archive'}</button>
            <button className="btn btn-ghost btn-icon" onClick={remove} aria-label="Delete post"><IconTrash width="15" height="15" /></button>
          </div>
        ) : null}
      </header>

      {editing ? (
        <div className="stack" style={{ marginTop: '0.6rem' }}>
          <textarea className="textarea" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={saveEdit} disabled={busy}>Save</button>
          </div>
        </div>
      ) : (
        post.content ? <p className="post-text">{post.content}</p> : null
      )}

      {post.media ? <img src={post.media} alt="" className="post-media" /> : null}

      <div className="post-actions">
        <button className={`post-action${liked ? ' active' : ''}`} onClick={like} aria-pressed={liked} aria-label="Like post">
          <IconHeart width="16" height="16" /> {likes}
        </button>
        <button className="post-action" onClick={toggleComments} aria-label="Comments">
          <IconChat width="16" height="16" /> {post.comments + (comments && comments.length > post.comments ? comments.length - post.comments : 0)}
        </button>
        <button className={`post-action${saved ? ' active' : ''}`} onClick={save} aria-pressed={saved} aria-label="Save post">
          <IconBookmark width="16" height="16" /> {saved ? 'Saved' : 'Save'}
        </button>
        <button className="post-action" onClick={copyLink} aria-label="Share post"><IconShare width="15" height="15" /> Share</button>
        {!post.isOwner ? (
          <button className="post-action" onClick={() => setReportOpen((v) => !v)}>Report</button>
        ) : null}
      </div>

      {reportOpen ? (
        <div className="report-row">
          <span className="tiny muted">Reason:</span>
          {REASONS.map((r) => <button key={r} className="chip" onClick={() => report(r)}>{r}</button>)}
          <button className="btn btn-ghost btn-icon" onClick={() => setReportOpen(false)} aria-label="Cancel report"><IconClose width="13" height="13" /></button>
        </div>
      ) : null}

      {openComments ? (
        <div className="comments">
          {comments === null ? <span className="tiny muted">Loading comments…</span> : null}
          {(comments || []).map((c) => (
            <div key={c.id} className="comment">
              <Avatar profile={c.author} size={28} />
              <div>
                <div className="row" style={{ gap: 4 }}>
                  <strong className="tiny">{c.author.displayName}</strong>
                  {c.author.verified ? <VerifiedBadge /> : null}
                  <span className="tiny muted">{dateLabel(c.createdAt)}</span>
                </div>
                <div className="small">{c.content}</div>
              </div>
            </div>
          ))}
          {comments && !comments.length ? <span className="tiny muted">No comments yet — start the conversation.</span> : null}
          {me ? (
            <form className="row" onSubmit={addComment} style={{ gap: '0.4rem' }}>
              <input className="input" placeholder="Write a comment…" value={commentText} onChange={(e) => setCommentText(e.target.value)} maxLength={1000} />
              <button className="btn btn-primary btn-sm" disabled={busy || !commentText.trim()}>Send</button>
            </form>
          ) : <span className="tiny muted">Sign in to comment.</span>}
        </div>
      ) : null}
    </article>
  );
}
