import express from 'express';
import { q, one, audit, notify } from '../db.js';
import { asyncH, bad, idParam, notFound, forbidden, unauthorized, paging } from '../lib/http.js';
import { cleanFields } from '../lib/resource.js';
import { optionalAuth, requireAuth, uniqueUsername } from '../lib/auth.js';

const router = express.Router();

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

async function profileStats(userId) {
  const row = await one(
    `SELECT
      (SELECT count(*)::int FROM follows WHERE following_id = $1) AS followers,
      (SELECT count(*)::int FROM follows WHERE follower_id = $1) AS following,
      (SELECT count(*)::int FROM posts WHERE user_id = $1 AND status = 'active' AND (expires_at IS NULL OR expires_at > now())) AS posts,
      (SELECT count(*)::int FROM profile_visits WHERE profile_user_id = $1) AS profile_visits`,
    [userId]
  );
  return row;
}

router.get('/profiles/:username', optionalAuth, asyncH(async (req, res) => {
  const username = String(req.params.username || '').toLowerCase();
  const user = await one(
    `SELECT u.id, u.username, u.full_name, u.created_at,
            p.display_name, p.bio, p.avatar_url, p.cover_url, p.account_type, p.visibility,
            p.website, p.social_links, p.verified, p.verified_until, p.allow_messages
       FROM users u JOIN profiles p ON p.user_id = u.id
      WHERE u.username = $1 AND u.status = 'active'`,
    [username]
  );
  if (!user) throw notFound('That profile does not exist.');

  const viewer = req.user?.id || null;
  const isOwner = viewer === user.id;
  let isFollowing = false;
  let isBlocked = false;
  if (viewer) {
    isFollowing = !!(await one('SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2', [viewer, user.id]));
    isBlocked = !!(await one('SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [user.id, viewer]));
    if (!isOwner) await q('INSERT INTO profile_visits (profile_user_id, visitor_id) VALUES ($1,$2)', [user.id, viewer]);
  }

  const canSeeContent = isOwner || user.visibility === 'public' || isFollowing;
  let posts = [];
  if (canSeeContent && !isBlocked) {
    const rows = await q(
      `SELECT p.*,
              (SELECT count(*)::int FROM post_likes l WHERE l.post_id = p.id) AS likes,
              (SELECT count(*)::int FROM post_comments c WHERE c.post_id = p.id) AS comments,
              EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $2) AS liked
         FROM posts p
        WHERE p.user_id = $1 AND p.status = 'active' AND (p.expires_at IS NULL OR p.expires_at > now())
          AND (p.visibility = 'public' OR p.visibility = 'followers' AND $3 OR p.visibility = 'private' AND $4)
        ORDER BY p.created_at DESC LIMIT 30`,
      [user.id, viewer, isFollowing, isOwner]
    );
    posts = rows.rows;
  }

  res.json({
    profile: user,
    stats: await profileStats(user.id),
    posts,
    is_following: isFollowing,
    is_blocked: isBlocked,
    can_see_content: canSeeContent && !isBlocked,
  });
}));

router.patch('/profile', requireAuth, asyncH(async (req, res) => {
  const body = { ...req.body };
  if (body.username !== undefined) {
    const username = String(body.username).toLowerCase().trim();
    if (!/^[a-z0-9_]{3,30}$/.test(username)) throw bad('Usernames use 3-30 letters, numbers or underscores.');
    const taken = await one('SELECT 1 FROM users WHERE username = $1 AND id <> $2', [username, req.user.id]);
    if (taken) throw bad('That username is already taken.');
    await q('UPDATE users SET username = $1 WHERE id = $2', [username, req.user.id]);
  }
  const values = cleanFields([
    { name: 'display_name', max: 80 },
    { name: 'bio', max: 500 },
    { name: 'avatar_url', max: 500 },
    { name: 'cover_url', max: 500 },
    { name: 'account_type', type: 'enum', enum: ['personal', 'creator', 'business'] },
    { name: 'visibility', type: 'enum', enum: ['public', 'private'] },
    { name: 'website', max: 300 },
    { name: 'allow_messages', type: 'enum', enum: ['everyone', 'followers', 'none'] },
    { name: 'allow_comments', type: 'enum', enum: ['everyone', 'followers', 'none'] },
    { name: 'social_links', type: 'json' },
  ], body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) return res.json({ ok: true });
  const row = await one(
    `UPDATE profiles SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}, updated_at = now()
      WHERE user_id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), req.user.id]
  );
  await audit(req.user.id, 'update', 'profile', req.user.id, { fields: keys });
  res.json({ item: row });
}));

/* ------------------------------------------------------------------ */
/* Posts & feed                                                        */
/* ------------------------------------------------------------------ */

router.get('/feed', optionalAuth, asyncH(async (req, res) => {
  const viewer = req.user?.id || null;
  const scope = req.query.scope === 'following' ? 'following' : 'discover';
  const { limit, offset } = paging(req, 20, 50);
  const params = [viewer];
  let followClause = '';
  if (viewer) {
    followClause = 'AND (p.user_id = $1 OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.following_id = p.user_id))';
  }
  const rows = await q(
    `SELECT p.*, u.username, u.full_name, u.id AS author_id,
            pr.display_name, pr.avatar_url, pr.verified, pr.visibility AS author_visibility, pr.account_type,
            (SELECT count(*)::int FROM post_likes l WHERE l.post_id = p.id) AS likes,
            (SELECT count(*)::int FROM post_comments c WHERE c.post_id = p.id) AS comments,
            EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked,
            EXISTS (SELECT 1 FROM saved_posts s WHERE s.post_id = p.id AND s.user_id = $1) AS saved
       FROM posts p
       JOIN users u ON u.id = p.user_id
       JOIN profiles pr ON pr.user_id = p.user_id
      WHERE p.status = 'active'
        AND (p.expires_at IS NULL OR p.expires_at > now())
        AND u.status = 'active'
        AND (pr.visibility = 'public' OR p.user_id = $1)
        AND (p.visibility = 'public'
             OR (p.visibility = 'followers' AND $1 IS NOT NULL
                 AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.following_id = p.user_id))
             OR (p.visibility = 'private' AND p.user_id = $1))
        AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = p.user_id AND b.blocked_id = $1) OR (b.blocker_id = $1 AND b.blocked_id = p.user_id))
        ${scope === 'following' ? followClause : ''}
      ORDER BY p.created_at DESC LIMIT $2 OFFSET $3`,
    [...params, limit, offset]
  );
  res.json({ items: rows.rows });
}));

router.post('/posts', requireAuth, asyncH(async (req, res) => {
  const body = String(req.body.body || '').trim();
  const media = req.body.media_url ? String(req.body.media_url).slice(0, 500) : null;
  if (!body && !media) throw bad('Write something or attach a photo or video.');
  const visibility = ['public', 'followers', 'private'].includes(req.body.visibility) ? req.body.visibility : 'public';
  let expiresAt = null;
  if (req.body.expires_at) {
    const d = new Date(req.body.expires_at);
    if (Number.isNaN(d.getTime())) throw bad('Expiry must be a valid date.');
    if (d.getTime() < Date.now() + 60_000) throw bad('Expiry must be at least a minute in the future.');
    if (d.getTime() > Date.now() + 30 * 864e5) throw bad('Statuses can last at most 30 days.');
    expiresAt = d.toISOString();
  }
  const row = await one(
    `INSERT INTO posts (user_id, body, media_url, visibility, expires_at) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.user.id, body.slice(0, 5000), media, visibility, expiresAt]
  );
  await audit(req.user.id, 'create', 'posts', row.id);
  res.status(201).json({ item: row });
}));

router.patch('/posts/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const post = await one('SELECT * FROM posts WHERE id = $1', [id]);
  if (!post) throw notFound();
  if (post.user_id !== req.user.id) throw forbidden();
  const values = cleanFields([
    { name: 'body', max: 5000 },
    { name: 'visibility', type: 'enum', enum: ['public', 'followers', 'private'] },
    { name: 'status', type: 'enum', enum: ['active', 'archived', 'removed'] },
    { name: 'media_url', max: 500 },
  ], req.body, { partial: true });
  const keys = Object.keys(values);
  if (!keys.length) throw bad('Nothing to update.');
  const row = await one(
    `UPDATE posts SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}, updated_at = now()
      WHERE id = $${keys.length + 1} RETURNING *`,
    [...Object.values(values), id]
  );
  res.json({ item: row });
}));

router.delete('/posts/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const post = await one('SELECT user_id FROM posts WHERE id = $1', [id]);
  if (!post) throw notFound();
  if (post.user_id !== req.user.id && req.user.role !== 'admin') throw forbidden();
  await q('DELETE FROM posts WHERE id = $1', [id]);
  res.json({ ok: true });
}));

router.post('/posts/:id/like', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const post = await one('SELECT user_id FROM posts WHERE id = $1', [id]);
  if (!post) throw notFound();
  const existing = await one('SELECT 1 FROM post_likes WHERE post_id = $1 AND user_id = $2', [id, req.user.id]);
  if (existing) {
    await q('DELETE FROM post_likes WHERE post_id = $1 AND user_id = $2', [id, req.user.id]);
    return res.json({ liked: false });
  }
  await q('INSERT INTO post_likes (post_id, user_id) VALUES ($1,$2)', [id, req.user.id]);
  if (post.user_id !== req.user.id) {
    await notify(post.user_id, 'like', 'New like', `${req.user.full_name} liked your post.`, `/u/${req.user.username}`);
  }
  res.json({ liked: true });
}));

router.post('/posts/:id/save', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const existing = await one('SELECT 1 FROM saved_posts WHERE post_id = $1 AND user_id = $2', [id, req.user.id]);
  if (existing) {
    await q('DELETE FROM saved_posts WHERE post_id = $1 AND user_id = $2', [id, req.user.id]);
    return res.json({ saved: false });
  }
  await q('INSERT INTO saved_posts (post_id, user_id) VALUES ($1,$2)', [id, req.user.id]);
  res.json({ saved: true });
}));

router.get('/posts/:id/comments', optionalAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT c.*, u.username, u.full_name, p.avatar_url FROM post_comments c
       JOIN users u ON u.id = c.user_id LEFT JOIN profiles p ON p.user_id = u.id
      WHERE c.post_id = $1 ORDER BY c.created_at LIMIT 200`,
    [idParam(req)]
  );
  res.json({ items: rows.rows });
}));

router.post('/posts/:id/comments', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const body = String(req.body.body || '').trim();
  if (!body) throw bad('Write a comment first.');
  const post = await one('SELECT user_id FROM posts WHERE id = $1', [id]);
  if (!post) throw notFound();
  const authorProfile = await one('SELECT allow_comments FROM profiles WHERE user_id = $1', [post.user_id]);
  if (authorProfile?.allow_comments === 'none' && post.user_id !== req.user.id) throw forbidden('Comments are turned off for this post.');
  if (authorProfile?.allow_comments === 'followers' && post.user_id !== req.user.id) {
    const follows = await one('SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2', [req.user.id, post.user_id]);
    if (!follows) throw forbidden('Only followers can comment on this post.');
  }
  const row = await one(
    `INSERT INTO post_comments (post_id, user_id, body) VALUES ($1,$2,$3) RETURNING *`,
    [id, req.user.id, body.slice(0, 1000)]
  );
  if (post.user_id !== req.user.id) {
    await notify(post.user_id, 'comment', 'New comment', `${req.user.full_name} commented on your post.`, `/u/${req.user.username}`);
  }
  res.status(201).json({ item: row });
}));

router.delete('/comments/:id', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const row = await one(
    `DELETE FROM post_comments c USING posts p
      WHERE c.id = $1 AND p.id = c.post_id AND (c.user_id = $2 OR p.user_id = $2)
      RETURNING c.id`,
    [id, req.user.id]
  );
  if (!row) throw notFound();
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------ */
/* Follow / block / report                                             */
/* ------------------------------------------------------------------ */

router.post('/users/:username/follow', requireAuth, asyncH(async (req, res) => {
  const target = await one('SELECT id, username FROM users WHERE username = $1', [String(req.params.username).toLowerCase()]);
  if (!target) throw notFound();
  if (target.id === req.user.id) throw bad('You cannot follow yourself.');
  const blocked = await one('SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [target.id, req.user.id]);
  if (blocked) throw forbidden('This account cannot be followed.');
  const existing = await one('SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2', [req.user.id, target.id]);
  if (existing) {
    await q('DELETE FROM follows WHERE follower_id = $1 AND following_id = $2', [req.user.id, target.id]);
    return res.json({ following: false });
  }
  await q('INSERT INTO follows (follower_id, following_id) VALUES ($1,$2)', [req.user.id, target.id]);
  await notify(target.id, 'follow', 'New follower', `${req.user.full_name} started following you.`, `/u/${req.user.username}`);
  res.json({ following: true });
}));

router.post('/users/:username/block', requireAuth, asyncH(async (req, res) => {
  const target = await one('SELECT id FROM users WHERE username = $1', [String(req.params.username).toLowerCase()]);
  if (!target) throw notFound();
  if (target.id === req.user.id) throw bad('You cannot block yourself.');
  const existing = await one('SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [req.user.id, target.id]);
  if (existing) {
    await q('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [req.user.id, target.id]);
    return res.json({ blocked: false });
  }
  await q('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1,$2)', [req.user.id, target.id]);
  await q('DELETE FROM follows WHERE follower_id = $1 AND following_id = $2', [req.user.id, target.id]);
  res.json({ blocked: true });
}));

router.post('/report', requireAuth, asyncH(async (req, res) => {
  const targetType = ['post', 'profile', 'listing', 'comment', 'job'].includes(req.body.target_type) ? req.body.target_type : null;
  const targetId = Number(req.body.target_id);
  const reason = String(req.body.reason || '').trim();
  if (!targetType || !Number.isInteger(targetId) || !reason) throw bad('Choose what to report and why.');
  const row = await one(
    'INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES ($1,$2,$3,$4) RETURNING *',
    [req.user.id, targetType, targetId, reason.slice(0, 1000)]
  );
  await audit(req.user.id, 'report', targetType, targetId, { reason });
  res.status(201).json({ item: row });
}));

/* ------------------------------------------------------------------ */
/* Verification                                                        */
/* ------------------------------------------------------------------ */

router.get('/verification', requireAuth, asyncH(async (req, res) => {
  const rows = await q('SELECT * FROM verification_requests WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
  res.json({ items: rows.rows });
}));

router.post('/verification', requireAuth, asyncH(async (req, res) => {
  const kind = ['personal', 'business', 'creator', 'organisation'].includes(req.body.kind) ? req.body.kind : null;
  const fullName = String(req.body.full_name || '').trim();
  if (!kind) throw bad('Choose a verification type.');
  if (!fullName) throw bad('Enter the full legal name or organisation name.');
  if (!req.body.document_url) throw bad('Upload a supporting document (private, visible only to reviewers).');
  const open = await one("SELECT 1 FROM verification_requests WHERE user_id = $1 AND status IN ('pending','appealed')", [req.user.id]);
  if (open) throw bad('You already have a verification request under review.');
  const row = await one(
    `INSERT INTO verification_requests (user_id, kind, full_name, business_name, document_url)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.user.id, kind, fullName.slice(0, 160),
      req.body.business_name ? String(req.body.business_name).slice(0, 160) : null,
      String(req.body.document_url).slice(0, 500)]
  );
  await audit(req.user.id, 'verification_apply', 'verification_requests', row.id, { kind });
  res.status(201).json({ item: row });
}));

router.post('/verification/:id/appeal', requireAuth, asyncH(async (req, res) => {
  const id = idParam(req);
  const request = await one('SELECT * FROM verification_requests WHERE id = $1 AND user_id = $2', [id, req.user.id]);
  if (!request) throw notFound();
  if (request.status !== 'rejected') throw bad('Only rejected applications can be appealed.');
  const row = await one(
    `UPDATE verification_requests SET status = 'appealed', review_note = COALESCE($1, review_note) WHERE id = $2 RETURNING *`,
    [req.body.note ? String(req.body.note).slice(0, 1000) : null, id]
  );
  await audit(req.user.id, 'verification_appeal', 'verification_requests', id);
  res.json({ item: row });
}));

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

router.get('/notifications', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
    [req.user.id]
  );
  const unread = await one('SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL', [req.user.id]);
  res.json({ items: rows.rows, unread: unread.n });
}));

router.post('/notifications/read', requireAuth, asyncH(async (req, res) => {
  if (req.body.id) {
    await q('UPDATE notifications SET read_at = now() WHERE id = $1 AND user_id = $2', [Number(req.body.id), req.user.id]);
  } else {
    await q('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [req.user.id]);
  }
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------ */
/* Global search                                                       */
/* ------------------------------------------------------------------ */

router.get('/search', optionalAuth, asyncH(async (req, res) => {
  const term = String(req.query.q || '').trim();
  if (term.length < 2) return res.json({ users: [], listings: [], jobs: [] });
  const like = `%${term.slice(0, 60)}%`;
  const users = await q(
    `SELECT u.username, u.full_name, p.display_name, p.avatar_url, p.verified, p.account_type
       FROM users u JOIN profiles p ON p.user_id = u.id
      WHERE u.status = 'active' AND p.visibility = 'public'
        AND (u.username ILIKE $1 OR u.full_name ILIKE $1 OR p.display_name ILIKE $1)
      ORDER BY p.verified DESC, u.username LIMIT 8`,
    [like]
  );
  const listings = await q(
    `SELECT l.id, l.title, l.price, l.currency, l.images, s.name AS store_name
       FROM listings l JOIN seller_stores s ON s.id = l.store_id
      WHERE l.status = 'active' AND s.status = 'approved' AND (l.title ILIKE $1 OR l.description ILIKE $1)
      ORDER BY l.featured DESC, l.created_at DESC LIMIT 8`,
    [like]
  );
  const jobs = await q(
    `SELECT id, title, location, job_type FROM jobs WHERE status = 'open' AND (title ILIKE $1 OR description ILIKE $1) LIMIT 5`,
    [like]
  );
  res.json({ users: users.rows, listings: listings.rows, jobs: jobs.rows });
}));

router.get('/suggestions', requireAuth, asyncH(async (req, res) => {
  const rows = await q(
    `SELECT u.username, u.full_name, p.display_name, p.avatar_url, p.verified
       FROM users u JOIN profiles p ON p.user_id = u.id
      WHERE u.id <> $1 AND u.status = 'active' AND p.visibility = 'public'
        AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.following_id = u.id)
      ORDER BY p.verified DESC, u.created_at DESC LIMIT 5`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

export { profileStats };
export default router;
