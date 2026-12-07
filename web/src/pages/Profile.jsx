import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { relative, number } from '../lib/format';
import { Avatar, Badge, Empty, ErrorBox, LoadingBlock } from '../components/UI';
import Icon from '../components/Icon';

export default function Profile() {
  const { username } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setError(null);
    api(`/social/profiles/${username}`).then(setData).catch(setError);
  }, [username, tick]);

  const toggleFollow = async () => {
    try {
      const res = await api(`/social/users/${username}/follow`, { method: 'POST' });
      setData((d) => ({
        ...d,
        is_following: res.following,
        stats: { ...d.stats, followers: d.stats.followers + (res.following ? 1 : -1) },
      }));
      toast.success(res.following ? 'Following.' : 'Unfollowed.');
      setTick((t) => t + 1);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleBlock = async () => {
    if (!window.confirm('Block or unblock this account? Blocked accounts cannot follow or message you.')) return;
    try {
      const res = await api(`/social/users/${username}/block`, { method: 'POST' });
      toast.success(res.blocked ? 'Account blocked.' : 'Account unblocked.');
      setTick((t) => t + 1);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (error) return <PublicShell><div className="container section"><ErrorBox error={error} /></div></PublicShell>;
  if (!data) return <PublicShell><div className="container section"><LoadingBlock /></div></PublicShell>;

  const { profile, stats, posts, is_following: following, can_see_content: canSee } = data;
  const isOwner = user?.id === profile.id;

  return (
    <PublicShell>
      <div className="container section tight">
        <div className="profile-cover">
          {profile.cover_url && <img src={profile.cover_url} alt="Cover" />}
        </div>
        <div className="profile-head">
          <Avatar name={profile.display_name || profile.full_name} src={profile.avatar_url} size={104} ring />
          <div className="grow">
            <div className="row wrap" style={{ gap: 8 }}>
              <h1 style={{ fontSize: '1.5rem' }}>{profile.display_name || profile.full_name}</h1>
              {profile.verified && <span className="badge blue"><Icon name="check" size={12} /> verified</span>}
              <Badge>{profile.account_type}</Badge>
              {profile.visibility === 'private' && <Badge tone="neutral">private</Badge>}
            </div>
            <div className="small muted">@{profile.username}</div>
          </div>
          <div className="row wrap">
            {isOwner ? (
              <Link to="/app/settings" className="btn btn-primary btn-sm">Edit profile</Link>
            ) : user ? (
              <>
                <button className={`btn btn-sm ${following ? '' : 'btn-primary'}`} onClick={toggleFollow}>
                  {following ? 'Following' : 'Follow'}
                </button>
                {profile.allow_messages !== 'none' && (
                  <Link to="/app/feed" className="btn btn-sm"><Icon name="message" size={14} /> Message</Link>
                )}
                <button className="btn btn-sm btn-ghost" onClick={toggleBlock}>
                  <Icon name="shield" size={14} /> Block
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm">Sign in to follow</Link>
            )}
          </div>
        </div>

        <div className="row wrap mt-lg" style={{ gap: 26 }}>
          <div className="profile-stats">
            <span><b>{number(stats.followers)}</b> followers</span>
            <span><b>{number(stats.following)}</b> following</span>
            <span><b>{number(stats.posts)}</b> posts</span>
            <span><b>{number(stats.profile_visits)}</b> profile visits</span>
          </div>
        </div>

        {profile.bio && <p className="mt" style={{ maxWidth: 620 }}>{profile.bio}</p>}
        <div className="row wrap small muted mt">
          {profile.website && <a className="link row" href={profile.website} target="_blank" rel="noreferrer"><Icon name="globe" size={14} /> {profile.website}</a>}
          {Object.entries(profile.social_links || {}).map(([k, v]) => v ? <span key={k}>{k}: {v}</span> : null)}
        </div>

        <div className="mt-lg" style={{ maxWidth: 720 }}>
          {!canSee ? (
            <div className="card">
              <Empty icon="lock" title="This account is private" text="Follow this account to see their posts and statuses." />
            </div>
          ) : posts.length === 0 ? (
            <div className="card"><Empty icon="camera" title="No posts yet" text="Posts and statuses published by this account will appear here." /></div>
          ) : (
            <div className="col">
              {posts.map((post) => (
                <article key={post.id} className="post">
                  <div className="post-head">
                    <Avatar name={profile.display_name || profile.full_name} src={profile.avatar_url} size={34} />
                    <div>
                      <div className="bold small">{profile.display_name || profile.full_name}</div>
                      <div className="tiny muted">@{profile.username} · {relative(post.created_at)}</div>
                    </div>
                    {post.visibility !== 'public' && <Badge tone="neutral">{post.visibility}</Badge>}
                  </div>
                  {post.body && <p className="post-body">{post.body}</p>}
                  {post.media_url && (
                    <div className="post-media">
                      {/\.(mp4|webm)$/i.test(post.media_url) ? <video src={post.media_url} controls /> : <img src={post.media_url} alt="" />}
                    </div>
                  )}
                  <div className="post-actions">
                    <span className="small muted"><Icon name="heart" size={14} /> {post.likes}</span>
                    <span className="small muted"><Icon name="message" size={14} /> {post.comments}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </PublicShell>
  );
}

export function TrackShare() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api(`/tracking/share/${token}`).then(setData).catch(setError);
  }, [token]);

  return (
    <PublicShell>
      <div className="container section">
        <div className="card" style={{ maxWidth: 560, margin: '0 auto' }}>
          <div className="eyebrow">Shared location</div>
          <h1 style={{ fontSize: '1.5rem', margin: '8px 0 12px' }}>ICEBACK Track</h1>
          {error && <ErrorBox error={error} />}
          {!data && !error && <LoadingBlock />}
          {data && (
            <>
              <div className="kv">
                <dt>Device</dt><dd>{data.share.label}</dd>
                <dt>Type</dt><dd><Badge>{data.share.kind}</Badge></dd>
                <dt>Last position</dt><dd>{data.share.last_lat ? `${data.share.last_lat}, ${data.share.last_lng}` : 'No position received yet'}</dd>
                <dt>Last seen</dt><dd>{data.share.last_seen ? relative(data.share.last_seen) : '—'}</dd>
                <dt>Link expires</dt><dd>{relative(data.share.expires_at)}</dd>
              </div>
              {data.share.last_lat && (
                <a
                  className="btn btn-primary mt"
                  href={`https://www.openstreetmap.org/?mlat=${data.share.last_lat}&mlon=${data.share.last_lng}#map=16/${data.share.last_lat}/${data.share.last_lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Icon name="pin" size={15} /> Open in map
                </a>
              )}
              <p className="tiny muted mt">
                Positions are reported by the device itself. This link is temporary and can be revoked by the
                account that created it.
              </p>
            </>
          )}
        </div>
      </div>
    </PublicShell>
  );
}
