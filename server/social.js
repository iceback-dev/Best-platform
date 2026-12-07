'use strict';
const express = require('express');
const { db } = require('./db');
const { requireAuth, activeCompany, audit } = require('./auth');
const { planLimits } = require('./plans');
const { providersStatus } = require('./payments');

const router = express.Router();

/* -------------------------------- helpers -------------------------------- */

const nowIso = () => new Date().toISOString();
const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** SQLite-comparable UTC timestamp: YYYY-MM-DD HH:MM:SS */
function sqlTime(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function imageValue(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  if (/^https?:\/\/[^\s]+$/i.test(s) && s.length <= 1200) return s;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s) && s.length <= 900000) return s;
  return null;
}

function documentValue(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  if (/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,[a-z0-9+/=]+$/i.test(s) && s.length <= 900000) return s;
  return null;
}

function notify(userId, title, body) {
  db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)').run(userId, title, body || null);
}

function profileRow(userId) {
  return db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId);
}

/** Every account gets exactly one social profile. */
function ensureProfile(userId, name) {
  const existing = profileRow(userId);
  if (existing) return existing;
  const fallback = `user${userId}`;
  const base = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || fallback;
  let username = base;
  let i = 1;
  while (db.prepare('SELECT 1 FROM profiles WHERE username = ?').get(username)) {
    username = `${base}${++i}`.slice(0, 28);
  }
  db.prepare('INSERT INTO profiles (user_id, username, display_name) VALUES (?, ?, ?)').run(userId, username, String(name || username).slice(0, 120));
  return profileRow(userId);
}

function isVerified(userId) {
  return !!db
    .prepare("SELECT 1 FROM verifications WHERE user_id = ? AND status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now')) ORDER BY id DESC LIMIT 1")
    .get(userId);
}

function followStatus(followerId, followingId) {
  if (!followerId) return null;
  const row = db.prepare('SELECT status FROM follows WHERE follower_id = ? AND following_id = ?').get(followerId, followingId);
  return row ? row.status : null;
}

function isBlocked(a, b) {
  if (!a || !b) return false;
  return !!db.prepare('SELECT 1 FROM blocks WHERE (user_id = ? AND blocked_id = ?) OR (user_id = ? AND blocked_id = ?)').get(a, b, b, a);
}

function countOne(sql, ...params) {
  const row = db.prepare(sql).get(...params);
  return row ? row.n : 0;
}

function profileDto(userId, viewerId) {
  const row = profileRow(userId);
  if (!row) return null;
  const socials = (() => { try { return JSON.parse(row.socials || '{}'); } catch { return {}; } })();
  const follow = followStatus(viewerId, userId);
  const counts = db.prepare(
    `SELECT
       (SELECT COUNT(*) FROM follows WHERE following_id = ? AND status = 'accepted') AS followers,
       (SELECT COUNT(*) FROM follows WHERE follower_id = ? AND status = 'accepted') AS following,
       (SELECT COUNT(*) FROM posts WHERE user_id = ? AND status = 'published'
          AND (expires_at IS NULL OR expires_at > datetime('now'))) AS posts`
  ).get(userId, userId, userId);
  return {
    userId,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio || '',
    avatar: row.avatar || null,
    cover: row.cover || null,
    accountType: row.account_type,
    visibility: row.visibility,
    website: row.website || '',
    socials,
    contactEmail: row.contact_email || '',
    contactPhone: row.contact_phone || '',
    allowFollows: !!row.allow_follows,
    allowMessages: !!row.allow_messages,
    allowComments: !!row.allow_comments,
    profileVisits: row.profile_visits,
    verified: isVerified(userId),
    followers: counts.followers,
    following: counts.following,
    posts: counts.posts,
    isSelf: viewerId === userId,
    isFollowing: follow === 'accepted',
    followRequested: follow === 'pending',
    createdAt: row.created_at,
  };
}

function canViewPost(post, viewerId) {
  if (post.status !== 'published') return post.user_id === viewerId;
  if (post.expires_at && post.expires_at <= sqlTime()) return post.user_id === viewerId;
  if (post.user_id === viewerId) return true;
  if (post.visibility === 'public') return true;
  if (post.visibility === 'followers') return followStatus(viewerId, post.user_id) === 'accepted';
  return false;
}

function postDto(post, viewerId) {
  const author = profileRow(post.user_id) || {};
  const counts = db.prepare(
    `SELECT
       (SELECT COUNT(*) FROM post_likes WHERE post_id = ?) AS likes,
       (SELECT COUNT(*) FROM post_comments WHERE post_id = ?) AS comments`
  ).get(post.id, post.id);
  return {
    id: post.id,
    content: post.content,
    media: post.media || null,
    kind: post.kind,
    visibility: post.visibility,
    status: post.status,
    expiresAt: post.expires_at,
    scheduledAt: post.scheduled_at,
    createdAt: post.created_at,
    author: {
      userId: post.user_id,
      username: author.username,
      displayName: author.display_name,
      avatar: author.avatar || null,
      accountType: author.account_type,
      verified: isVerified(post.user_id),
    },
    likes: counts.likes,
    comments: counts.comments,
    liked: viewerId ? !!db.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?').get(post.id, viewerId) : false,
    saved: viewerId ? !!db.prepare('SELECT 1 FROM post_saves WHERE post_id = ? AND user_id = ?').get(post.id, viewerId) : false,
    isOwner: viewerId === post.user_id,
  };
}

function sweepPosts() {
  db.prepare("UPDATE posts SET status = 'published' WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= datetime('now')").run();
}

function visiblePostsFor(userId, viewerId, limit = 30) {
  const rows = db
    .prepare(
      `SELECT * FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT ${Math.max(1, Math.min(200, Number(limit) || 30))}`
    )
    .all(userId);
  return rows.filter((p) => canViewPost(p, viewerId));
}

/* -------------------------------- profiles ------------------------------- */

router.get('/profiles', (req, res) => {
  const q = str(req.query.q, 60).toLowerCase();
  const viewerId = req.user ? req.user.id : null;
  const params = [];
  let where = "pr.visibility = 'public'";
  if (viewerId) {
    where += ' AND pr.user_id <> ? AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.user_id = ? AND b.blocked_id = pr.user_id) OR (b.user_id = pr.user_id AND b.blocked_id = ?))';
    params.push(viewerId, viewerId, viewerId);
  }
  if (q) {
    where += ' AND (lower(pr.username) LIKE ? OR lower(pr.display_name) LIKE ? OR lower(pr.bio) LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = db.prepare(`SELECT pr.user_id FROM profiles pr WHERE ${where} ORDER BY pr.user_id DESC LIMIT 24`).all(...params);
  res.json(rows.map((r) => profileDto(r.user_id, viewerId)).filter(Boolean));
});

router.get('/profiles/me', requireAuth, (req, res) => {
  ensureProfile(req.user.id, req.user.name);
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  const used = {
    postsThisMonth: countOne("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND substr(created_at,1,7) = ?", req.user.id, nowIso().slice(0, 7)),
    creatives: countOne('SELECT COUNT(*) AS n FROM ad_creatives WHERE user_id = ?', req.user.id),
    activeAds: countOne("SELECT COUNT(*) AS n FROM ad_campaigns WHERE user_id = ? AND status IN ('pending','approved','active')", req.user.id),
  };
  res.json({ profile: profileDto(req.user.id, req.user.id), plan: { code: plan.code, name: plan.name, limits: plan.limits }, used });
});

router.patch('/profiles/me', requireAuth, (req, res) => {
  const row = ensureProfile(req.user.id, req.user.name);
  const body = req.body || {};
  const displayName = str(body.displayName, 120) || row.display_name;
  const username = str(body.username, 30).toLowerCase();
  if (username && !/^[a-z0-9_.]{3,30}$/.test(username)) {
    return res.status(400).json({ error: 'Usernames use 3–30 letters, numbers, dots or underscores.' });
  }
  if (username && username !== row.username && db.prepare('SELECT 1 FROM profiles WHERE username = ? AND user_id <> ?').get(username, req.user.id)) {
    return res.status(409).json({ error: 'That username is already taken.' });
  }
  const accountType = ['personal', 'creator', 'business'].includes(body.accountType) ? body.accountType : row.account_type;
  const visibility = ['public', 'private'].includes(body.visibility) ? body.visibility : row.visibility;
  const socials = {};
  const allowedSocials = ['facebook', 'x', 'instagram', 'linkedin', 'tiktok', 'youtube', 'whatsapp'];
  for (const key of allowedSocials) {
    const v = str(body.socials && body.socials[key], 200);
    if (v) socials[key] = v;
  }
  const avatar = body.avatar === undefined ? undefined : body.avatar === null ? null : imageValue(body.avatar);
  const cover = body.cover === undefined ? undefined : body.cover === null ? null : imageValue(body.cover);
  if (body.avatar !== undefined && body.avatar !== null && !avatar) return res.status(400).json({ error: 'That profile picture format is not supported.' });
  if (body.cover !== undefined && body.cover !== null && !cover) return res.status(400).json({ error: 'That cover photo format is not supported.' });
  db.prepare(
    `UPDATE profiles SET username = ?, display_name = ?, bio = ?, avatar = ?, cover = ?, account_type = ?, visibility = ?,
       website = ?, socials = ?, contact_email = ?, contact_phone = ?, allow_follows = ?, allow_messages = ?, allow_comments = ?,
       updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(
    username || row.username,
    displayName,
    str(body.bio, 600),
    avatar !== undefined ? avatar : row.avatar,
    cover !== undefined ? cover : row.cover,
    accountType,
    visibility,
    str(body.website, 200),
    JSON.stringify(socials),
    str(body.contactEmail, 160),
    str(body.contactPhone, 40),
    body.allowFollows === false ? 0 : 1,
    body.allowMessages === false ? 0 : 1,
    body.allowComments === false ? 0 : 1,
    req.user.id
  );
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(displayName, req.user.id);
  audit(req.user.id, 'profile.update', 'profiles', req.user.id);
  res.json({ profile: profileDto(req.user.id, req.user.id) });
});

router.get('/profiles/me/follow-requests', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT f.follower_id, f.created_at, pr.username, pr.display_name, pr.avatar
         FROM follows f JOIN profiles pr ON pr.user_id = f.follower_id
        WHERE f.following_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`
    )
    .all(req.user.id);
  res.json(rows.map((r) => ({ userId: r.follower_id, username: r.username, displayName: r.display_name, avatar: r.avatar, createdAt: r.created_at })));
});

router.post('/profiles/me/follow-requests/:userId', requireAuth, (req, res) => {
  const followerId = Number(req.params.userId);
  const action = req.body && req.body.action === 'reject' ? 'reject' : 'accept';
  const row = db.prepare("SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ? AND status = 'pending'").get(followerId, req.user.id);
  if (!row) return res.status(404).json({ error: 'No pending request from that account.' });
  if (action === 'reject') {
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(followerId, req.user.id);
  } else {
    db.prepare("UPDATE follows SET status = 'accepted' WHERE follower_id = ? AND following_id = ?").run(followerId, req.user.id);
    notify(followerId, 'Follow request accepted', `You can now see ${req.user.name}'s posts.`);
  }
  res.json({ ok: true, action });
});

router.get('/profiles/:username', (req, res) => {
  const row = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(str(req.params.username, 30).toLowerCase());
  if (!row) return res.status(404).json({ error: 'Profile not found.' });
  const viewerId = req.user ? req.user.id : null;
  if (viewerId && viewerId !== row.user_id && isBlocked(viewerId, row.user_id)) {
    return res.status(404).json({ error: 'Profile not found.' });
  }
  const profile = profileDto(row.user_id, viewerId);
  const locked = profile.visibility === 'private' && !profile.isSelf && !profile.isFollowing;
  if (locked) {
    profile.contactEmail = '';
    profile.contactPhone = '';
    profile.website = '';
    profile.socials = {};
  }
  if (viewerId && viewerId !== row.user_id) {
    db.prepare('UPDATE profiles SET profile_visits = profile_visits + 1 WHERE user_id = ?').run(row.user_id);
  }
  res.json({
    profile,
    locked,
    posts: locked ? [] : visiblePostsFor(row.user_id, viewerId, 30).map((p) => postDto(p, viewerId)),
  });
});

router.post('/profiles/:username/follow', requireAuth, (req, res) => {
  const target = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(str(req.params.username, 30).toLowerCase());
  if (!target) return res.status(404).json({ error: 'Profile not found.' });
  if (target.user_id === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself.' });
  if (isBlocked(req.user.id, target.user_id)) return res.status(404).json({ error: 'Profile not found.' });
  const profile = profileRow(target.user_id);
  if (!profile.allow_follows) return res.status(403).json({ error: 'This account is not accepting new followers.' });
  const existing = followStatus(req.user.id, target.user_id);
  if (existing) {
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(req.user.id, target.user_id);
    return res.json({ following: false, requested: false });
  }
  const status = profile.visibility === 'private' ? 'pending' : 'accepted';
  db.prepare('INSERT INTO follows (follower_id, following_id, status) VALUES (?, ?, ?)').run(req.user.id, target.user_id, status);
  notify(
    target.user_id,
    status === 'accepted' ? `${req.user.name} started following you` : `${req.user.name} requested to follow you`,
    status === 'accepted' ? 'Open ICEBACK Social to see their profile.' : 'Review the request on your profile page.'
  );
  res.json({ following: status === 'accepted', requested: status === 'pending' });
});

router.post('/profiles/:username/block', requireAuth, (req, res) => {
  const target = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(str(req.params.username, 30).toLowerCase());
  if (!target) return res.status(404).json({ error: 'Profile not found.' });
  if (target.user_id === req.user.id) return res.status(400).json({ error: 'You cannot block yourself.' });
  const blocked = !!db.prepare('SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?').get(req.user.id, target.user_id);
  if (blocked) {
    db.prepare('DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?').run(req.user.id, target.user_id);
    return res.json({ blocked: false });
  }
  db.prepare('INSERT OR IGNORE INTO blocks (user_id, blocked_id) VALUES (?, ?)').run(req.user.id, target.user_id);
  db.prepare('DELETE FROM follows WHERE (follower_id = ? AND following_id = ?) OR (follower_id = ? AND following_id = ?)').run(req.user.id, target.user_id, target.user_id, req.user.id);
  audit(req.user.id, 'profile.block', 'users', target.user_id);
  res.json({ blocked: true });
});

router.post('/profiles/:username/report', requireAuth, (req, res) => {
  const target = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(str(req.params.username, 30).toLowerCase());
  if (!target) return res.status(404).json({ error: 'Profile not found.' });
  const reason = str(req.body && req.body.reason, 80);
  if (!reason) return res.status(400).json({ error: 'Please choose a reason for the report.' });
  db.prepare("INSERT INTO reports (reporter_id, target_type, target_id, reason, note) VALUES (?, 'profile', ?, ?, ?)").run(req.user.id, target.user_id, reason, str(req.body.note, 500));
  res.status(201).json({ ok: true, note: 'Report received. Our moderation team reviews reports before taking action.' });
});

/* --------------------------------- posts --------------------------------- */

router.get('/feed', (req, res) => {
  sweepPosts();
  const viewerId = req.user ? req.user.id : null;
  const rows = db
    .prepare(
      `SELECT p.* FROM posts p
        WHERE p.status = 'published' AND (p.expires_at IS NULL OR p.expires_at > datetime('now'))
          ${viewerId ? 'AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.user_id = ? AND b.blocked_id = p.user_id) OR (b.user_id = p.user_id AND b.blocked_id = ?))' : ''}
        ORDER BY p.id DESC LIMIT 120`
    )
    .all(...(viewerId ? [viewerId, viewerId] : []));
  const posts = rows.filter((p) => canViewPost(p, viewerId)).slice(0, 60).map((p) => postDto(p, viewerId));
  res.json({ posts, viewer: viewerId });
});

router.get('/posts/mine', requireAuth, (req, res) => {
  sweepPosts();
  const rows = db.prepare('SELECT * FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(req.user.id);
  res.json(rows.map((p) => postDto(p, req.user.id)));
});

router.get('/posts/saved', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT p.* FROM post_saves s JOIN posts p ON p.id = s.post_id
        WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 60`
    )
    .all(req.user.id);
  res.json(rows.filter((p) => canViewPost(p, req.user.id)).map((p) => postDto(p, req.user.id)));
});

router.post('/posts', requireAuth, (req, res) => {
  const body = req.body || {};
  const content = str(body.content, 4000);
  const media = imageValue(body.media);
  if (!content && !media) return res.status(400).json({ error: 'Write something or add a photo or video link.' });
  const kind = ['post', 'status', 'story', 'announcement', 'promotion'].includes(body.kind) ? body.kind : 'post';
  const visibility = ['public', 'followers', 'private'].includes(body.visibility) ? body.visibility : 'public';
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  const used = countOne("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND substr(created_at,1,7) = ?", req.user.id, nowIso().slice(0, 7));
  if (plan.limits.posts_month >= 0 && used >= plan.limits.posts_month) {
    return res.status(402).json({ error: `Your ${plan.name} plan allows ${plan.limits.posts_month} posts a month. Upgrade for more.`, upgrade: true });
  }
  let expiresAt = null;
  if (kind === 'status' || kind === 'story') {
    const minutes = Math.max(5, Math.min(43200, Math.round(num(body.expiresInMinutes, 1440))));
    expiresAt = sqlTime(new Date(Date.now() + minutes * 60000));
  }
  let scheduledAt = null;
  let status = 'published';
  if (body.scheduledAt) {
    const when = new Date(body.scheduledAt);
    if (!Number.isNaN(when.getTime()) && when.getTime() > Date.now() + 60000) {
      scheduledAt = sqlTime(when);
      status = 'scheduled';
    }
  }
  const id = Number(
    db
      .prepare('INSERT INTO posts (user_id, content, media, kind, visibility, status, expires_at, scheduled_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(req.user.id, content, media, kind, visibility, status, expiresAt, scheduledAt).lastInsertRowid
  );
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
  audit(req.user.id, 'post.create', 'posts', id, { kind, visibility, status });
  res.status(201).json({ post: postDto(post, req.user.id) });
});

router.patch('/posts/:id', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own posts.' });
  const content = str(req.body && req.body.content, 4000);
  const visibility = ['public', 'followers', 'private'].includes(req.body && req.body.visibility) ? req.body.visibility : post.visibility;
  if (!content && !post.media) return res.status(400).json({ error: 'A post needs some text or media.' });
  db.prepare("UPDATE posts SET content = ?, visibility = ?, updated_at = datetime('now') WHERE id = ?").run(content, visibility, post.id);
  const updated = db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id);
  res.json({ post: postDto(updated, req.user.id) });
});

router.delete('/posts/:id', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'You can only delete your own posts.' });
  db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
  audit(req.user.id, 'post.delete', 'posts', post.id);
  res.json({ ok: true });
});

router.post('/posts/:id/archive', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: 'You can only archive your own posts.' });
  const next = post.status === 'archived' ? 'published' : 'archived';
  db.prepare("UPDATE posts SET status = ?, updated_at = datetime('now') WHERE id = ?").run(next, post.id);
  res.json({ ok: true, status: next });
});

router.post('/posts/:id/like', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (!canViewPost(post, req.user.id)) return res.status(404).json({ error: 'Post not found.' });
  const liked = !!db.prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?').get(post.id, req.user.id);
  if (liked) {
    db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(post.id, req.user.id);
  } else {
    db.prepare('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)').run(post.id, req.user.id);
    if (post.user_id !== req.user.id) notify(post.user_id, `${req.user.name} liked your post`, post.content.slice(0, 90) || 'Your post received a like.');
  }
  const likes = countOne('SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ?', post.id);
  res.json({ liked: !liked, likes });
});

router.get('/posts/:id/comments', (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const viewerId = req.user ? req.user.id : null;
  if (!canViewPost(post, viewerId)) return res.status(404).json({ error: 'Post not found.' });
  const rows = db
    .prepare(
      `SELECT c.id, c.content, c.created_at, c.user_id, pr.username, pr.display_name, pr.avatar
         FROM post_comments c JOIN profiles pr ON pr.user_id = c.user_id
        WHERE c.post_id = ? ORDER BY c.id`
    )
    .all(post.id);
  res.json(rows.map((c) => ({
    id: c.id, content: c.content, createdAt: c.created_at,
    author: { userId: c.user_id, username: c.username, displayName: c.display_name, avatar: c.avatar, verified: isVerified(c.user_id) },
  })));
});

router.post('/posts/:id/comments', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (!canViewPost(post, req.user.id)) return res.status(404).json({ error: 'Post not found.' });
  const authorProfile = profileRow(post.user_id);
  if (authorProfile && !authorProfile.allow_comments && post.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Comments are turned off for this account.' });
  }
  const content = str(req.body && req.body.content, 1000);
  if (!content) return res.status(400).json({ error: 'Write a comment first.' });
  const id = Number(db.prepare('INSERT INTO post_comments (post_id, user_id, content) VALUES (?, ?, ?)').run(post.id, req.user.id, content).lastInsertRowid);
  if (post.user_id !== req.user.id) notify(post.user_id, `${req.user.name} commented on your post`, content.slice(0, 90));
  const row = db
    .prepare('SELECT c.*, pr.username, pr.display_name, pr.avatar FROM post_comments c JOIN profiles pr ON pr.user_id = c.user_id WHERE c.id = ?')
    .get(id);
  res.status(201).json({
    comment: {
      id: row.id, content: row.content, createdAt: row.created_at,
      author: { userId: row.user_id, username: row.username, displayName: row.display_name, avatar: row.avatar, verified: isVerified(row.user_id) },
    },
  });
});

router.post('/posts/:id/save', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (!canViewPost(post, req.user.id)) return res.status(404).json({ error: 'Post not found.' });
  const saved = !!db.prepare('SELECT 1 FROM post_saves WHERE post_id = ? AND user_id = ?').get(post.id, req.user.id);
  if (saved) db.prepare('DELETE FROM post_saves WHERE post_id = ? AND user_id = ?').run(post.id, req.user.id);
  else db.prepare('INSERT INTO post_saves (post_id, user_id) VALUES (?, ?)').run(post.id, req.user.id);
  res.json({ saved: !saved });
});

router.post('/posts/:id/report', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const reason = str(req.body && req.body.reason, 80);
  if (!reason) return res.status(400).json({ error: 'Please choose a reason for the report.' });
  db.prepare("INSERT INTO reports (reporter_id, target_type, target_id, reason, note) VALUES (?, 'post', ?, ?, ?)").run(req.user.id, post.id, reason, str(req.body.note, 500));
  res.status(201).json({ ok: true, note: 'Report received. Our moderation team reviews reports before taking action.' });
});

/* ------------------------------ verification ----------------------------- */

const VERIFICATION_KINDS = ['personal', 'business', 'creator', 'organisation'];

router.get('/verification', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT id, kind, full_name, business_name, registration_number, notes, status, admin_note, submitted_at, reviewed_at, expires_at FROM verifications WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);
  res.json({
    applications: rows.map((r) => ({
      id: r.id, kind: r.kind, fullName: r.full_name, businessName: r.business_name,
      registrationNumber: r.registration_number, notes: r.notes, status: r.status,
      adminNote: r.admin_note, submittedAt: r.submitted_at, reviewedAt: r.reviewed_at, expiresAt: r.expires_at,
    })),
    verified: isVerified(req.user.id),
    fee: 0,
    requirements: [
      'Your account must be at least 30 days old with genuine activity.',
      'Provide a government ID or business registration document for review.',
      'Documents are visible only to ICEBACK administrators and are never published.',
      'Approval is a human review — paying for a plan never awards a badge.',
    ],
  });
});

router.post('/verification', requireAuth, (req, res) => {
  const body = req.body || {};
  const kind = VERIFICATION_KINDS.includes(body.kind) ? body.kind : null;
  if (!kind) return res.status(400).json({ error: 'Choose a verification type.' });
  const fullName = str(body.fullName, 160);
  const businessName = str(body.businessName, 160);
  const registrationNumber = str(body.registrationNumber, 80);
  if (kind === 'personal' && !fullName) return res.status(400).json({ error: 'Enter your full legal name.' });
  if (kind !== 'personal' && !businessName) return res.status(400).json({ error: 'Enter the business or organisation name.' });
  const document = documentValue(body.document);
  if (!document) return res.status(400).json({ error: 'Attach a clear photo or PDF of your supporting document.' });
  if (db.prepare("SELECT 1 FROM verifications WHERE user_id = ? AND status = 'pending'").get(req.user.id)) {
    return res.status(409).json({ error: 'You already have an application under review.' });
  }
  const company = activeCompany(req.user.id);
  const plan = company ? planLimits(company.id) : planLimits(null);
  const used = countOne("SELECT COUNT(*) AS n FROM verifications WHERE user_id = ? AND substr(submitted_at,1,7) = ?", req.user.id, nowIso().slice(0, 7));
  if (plan.limits.verification_month >= 0 && used >= plan.limits.verification_month) {
    return res.status(402).json({ error: `Your plan allows ${plan.limits.verification_month} verification applications a month.`, upgrade: true });
  }
  const id = Number(
    db.prepare('INSERT INTO verifications (user_id, kind, full_name, business_name, registration_number, document, notes) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(req.user.id, kind, fullName, businessName, registrationNumber, document, str(body.notes, 1000)).lastInsertRowid
  );
  audit(req.user.id, 'verification.submit', 'verifications', id, { kind });
  for (const admin of db.prepare("SELECT id FROM users WHERE role = 'admin'").all()) {
    notify(admin.id, 'New verification application', `${req.user.name} applied for ${kind} verification.`);
  }
  res.status(201).json({ id, status: 'pending', note: 'Application received. An administrator reviews it manually.' });
});

/* ------------------------------- integrations ---------------------------- */

router.get('/integrations', (_req, res) => {
  res.json({
    payments: providersStatus(),
    ai: {
      code: 'openai', name: 'OpenAI language model', connected: Boolean(process.env.OPENAI_API_KEY),
      note: process.env.OPENAI_API_KEY
        ? 'Configured. SMART AI upgrades replies with the live provider.'
        : 'NOT CONNECTED — SMART AI answers with the built-in multilingual engine (English, Shona, Ndebele, Swahili, French, Portuguese, Spanish).',
    },
  });
});

module.exports = { router, ensureProfile, isVerified, sqlTime, profileRow, notify };
