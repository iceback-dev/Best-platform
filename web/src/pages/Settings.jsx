import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { date, money } from '../lib/format';
import { Avatar, Badge, Empty, Field, LoadingBlock, PageHead, Tabs } from '../components/UI';
import Uploader from '../components/Uploader';
import Icon from '../components/Icon';

function ProfileTab() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) return;
    setForm({
      display_name: user.display_name || user.full_name || '',
      username: user.username || '',
      bio: user.bio || '',
      avatar_url: user.avatar_url || '',
      cover_url: user.cover_url || '',
      account_type: user.account_type || 'personal',
      visibility: user.visibility || 'public',
      website: user.website || '',
      allow_messages: user.allow_messages || 'everyone',
      allow_comments: user.allow_comments || 'everyone',
      social_links: user.social_links || {},
    });
  }, [user]);

  if (!form) return <LoadingBlock />;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/social/profile', { method: 'PATCH', body: form });
      await refresh();
      toast.success('Profile updated.');
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  const link = (key) => form.social_links?.[key] || '';
  const setLink = (key, value) => setForm({ ...form, social_links: { ...(form.social_links || {}), [key]: value } });

  return (
    <form className="grid two" onSubmit={save} style={{ alignItems: 'start' }}>
      <div className="card col">
        <h3>Public profile</h3>
        {error && <div className="alert error">{error.message}</div>}
        <div className="row">
          <Avatar name={form.display_name} src={form.avatar_url} size={64} />
          <div className="col" style={{ gap: 6 }}>
            <Uploader value={form.avatar_url} onChange={(url) => setForm({ ...form, avatar_url: url })} label="Profile photo" compact preview={false} />
            <Uploader value={form.cover_url} onChange={(url) => setForm({ ...form, cover_url: url })} label="Cover photo" compact preview={false} />
          </div>
        </div>
        <Field label="Display name"><input className="input" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></Field>
        <Field label="Username" hint="3-30 letters, numbers or underscores. Used in your profile link.">
          <input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} />
        </Field>
        <Field label="Bio"><textarea className="textarea" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></Field>
        <Field label="Website"><input className="input" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" /></Field>
      </div>

      <div className="card col">
        <h3>Privacy & audience</h3>
        <Field label="Profile type">
          <select className="select" value={form.account_type} onChange={(e) => setForm({ ...form, account_type: e.target.value })}>
            <option value="personal">Personal</option>
            <option value="creator">Creator</option>
            <option value="business">Business</option>
          </select>
        </Field>
        <Field label="Account visibility" hint="Private accounts hide posts from people who do not follow you.">
          <select className="select" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </Field>
        <Field label="Who can message you">
          <select className="select" value={form.allow_messages} onChange={(e) => setForm({ ...form, allow_messages: e.target.value })}>
            <option value="everyone">Everyone</option>
            <option value="followers">Followers</option>
            <option value="none">Nobody</option>
          </select>
        </Field>
        <Field label="Who can comment">
          <select className="select" value={form.allow_comments} onChange={(e) => setForm({ ...form, allow_comments: e.target.value })}>
            <option value="everyone">Everyone</option>
            <option value="followers">Followers</option>
            <option value="none">Nobody</option>
          </select>
        </Field>
        <div className="form-grid">
          {['instagram', 'facebook', 'x', 'whatsapp'].map((key) => (
            <Field key={key} label={key === 'x' ? 'X (Twitter)' : key.charAt(0).toUpperCase() + key.slice(1)}>
              <input className="input" value={link(key)} onChange={(e) => setLink(key, e.target.value)} placeholder="@handle or link" />
            </Field>
          ))}
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </div>
    </form>
  );
}

function WorkspaceTab() {
  const { company, refresh } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (company) {
      setForm({
        name: company.name, industry: company.industry, currency: company.currency,
        country: company.country, description: company.description || '',
        logo_url: company.logo_url || '', phone: company.phone || '', address: company.address || '',
      });
    }
  }, [company]);

  if (!form) return <LoadingBlock />;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/business/company', { method: 'PATCH', body: form });
      await refresh();
      toast.success('Workspace updated.');
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  return (
    <form className="card col" onSubmit={save} style={{ maxWidth: 720 }}>
      <h3>Workspace details</h3>
      {error && <div className="alert error">{error.message}</div>}
      <Field label="Business name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <div className="form-grid">
        <Field label="Industry">
          <select className="select" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}>
            {['general', 'retail', 'restaurant', 'school', 'construction', 'transport', 'cleaning', 'repair', 'professional', 'technology', 'agriculture', 'creator'].map((i) => (
              <option key={i} value={i}>{i.charAt(0).toUpperCase() + i.slice(1)}</option>
            ))}
          </select>
        </Field>
        <Field label="Currency"><input className="input" maxLength={3} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} /></Field>
        <Field label="Country"><input className="input" maxLength={3} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })} /></Field>
        <Field label="Phone"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
      </div>
      <Field label="Address"><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
      <Field label="Description"><textarea className="textarea" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      <Field label="Logo"><Uploader value={form.logo_url} onChange={(url) => setForm({ ...form, logo_url: url })} label="Upload logo" /></Field>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save workspace'}</button>
    </form>
  );
}

function TeamTab() {
  const toast = useToast();
  const [members, setMembers] = useState(null);
  const [invite, setInvite] = useState({ email: '', role: 'staff' });
  const [plan, setPlan] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api('/business/members').then((d) => { setMembers(d.items); setPlan(d.plan); }).catch(() => setMembers([]));
  }, [tick]);

  const add = async (e) => {
    e.preventDefault();
    try {
      await api('/business/members', { method: 'POST', body: invite });
      setInvite({ email: '', role: 'staff' });
      setTick((t) => t + 1);
      toast.success('Member added.');
    } catch (err) { toast.error(err.message); }
  };

  const changeRole = async (member, role) => {
    try {
      await api(`/business/members/${member.id}`, { method: 'PATCH', body: { role } });
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  const remove = async (member) => {
    if (!window.confirm('Remove this member from the workspace?')) return;
    try {
      await api(`/business/members/${member.id}`, { method: 'DELETE' });
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  if (!members) return <LoadingBlock />;

  return (
    <div className="grid two" style={{ alignItems: 'start' }}>
      <div className="card">
        <div className="card-title"><h3>Team</h3><span className="tiny muted">{members.length} / {plan?.limits?.members}</span></div>
        {members.map((m) => (
          <div key={m.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <div className="row" style={{ gap: 10 }}>
              <Avatar name={m.full_name} src={m.avatar_url} size={34} />
              <div>
                <div className="small bold">{m.full_name}</div>
                <div className="tiny muted">{m.email}</div>
              </div>
            </div>
            <div className="row">
              {m.role === 'owner' ? <Badge tone="purple">owner</Badge> : (
                <select className="select" style={{ width: 110 }} value={m.role} onChange={(e) => changeRole(m, e.target.value)} aria-label="Role">
                  {['admin', 'staff', 'viewer'].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              )}
              {m.role !== 'owner' && <button className="btn btn-sm btn-ghost" onClick={() => remove(m)} aria-label="Remove"><Icon name="trash" size={14} /></button>}
            </div>
          </div>
        ))}
      </div>
      <form className="card col" onSubmit={add}>
        <h3>Invite a member</h3>
        <p className="tiny muted">The person must already have an ICEBACK account.</p>
        <Field label="Email address"><input className="input" type="email" required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field>
        <Field label="Role">
          <select className="select" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
            <option value="staff">Staff — can create records</option>
            <option value="admin">Admin — can manage the workspace</option>
            <option value="viewer">Viewer — read only</option>
          </select>
        </Field>
        <button className="btn btn-primary">Add member</button>
      </form>
    </div>
  );
}

function SecurityTab() {
  const toast = useToast();
  const [form, setForm] = useState({ current_password: '', new_password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/auth/password', { method: 'PATCH', body: form });
      setForm({ current_password: '', new_password: '' });
      toast.success('Password changed.');
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  return (
    <div className="grid two" style={{ alignItems: 'start' }}>
      <form className="card col" onSubmit={save}>
        <h3>Change password</h3>
        {error && <div className="alert error">{error.message}</div>}
        <Field label="Current password"><input className="input" type="password" required value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} /></Field>
        <Field label="New password" hint="At least 8 characters."><input className="input" type="password" required minLength={8} value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} /></Field>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
      </form>
      <div className="card">
        <h3>Account protection</h3>
        <div className="row between mt"><span className="small">Two-factor authentication</span><Badge tone="red">not connected</Badge></div>
        <p className="tiny muted mt">
          Two-factor authentication requires a configured authenticator integration. Until then, use a strong,
          unique password and keep your email account secure. ICEBACK records login events in the audit log.
        </p>
        <div className="row between mt"><span className="small">Session</span><Badge tone="green">signed cookie</Badge></div>
        <div className="row between mt"><span className="small">Password storage</span><Badge tone="green">bcrypt hash</Badge></div>
      </div>
    </div>
  );
}

function FilesTab() {
  const toast = useToast();
  const [files, setFiles] = useState(null);
  const [visibility, setVisibility] = useState('public');
  const [tick, setTick] = useState(0);

  useEffect(() => { api('/files').then((d) => setFiles(d.items)).catch(() => setFiles([])); }, [tick]);

  const remove = async (file) => {
    if (!window.confirm('Delete this file?')) return;
    try {
      await api(`/files/${file.id}`, { method: 'DELETE' });
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div className="card">
      <div className="card-title"><h3>Files</h3>
        <select className="select" style={{ width: 180 }} value={visibility} onChange={(e) => setVisibility(e.target.value)}>
          <option value="public">Public upload</option>
          <option value="private">Private upload</option>
        </select>
      </div>
      <Uploader
        value=""
        onChange={() => setTick((t) => t + 1)}
        visibility={visibility}
        label={visibility === 'private' ? 'Upload private file' : 'Upload public file'}
        accept="*/*"
        preview={false}
        hint={visibility === 'private' ? 'Only you and administrators can open private files.' : 'Anyone with the link can open public files.'}
      />
      {!files ? <LoadingBlock /> : files.length === 0 ? (
        <Empty icon="file" title="No files uploaded" text="Upload logos, product photos, contracts or verification documents." />
      ) : (
        <div className="table-wrap mt">
          <table className="table">
            <thead><tr><th>File</th><th>Visibility</th><th className="right">Size</th><th>Uploaded</th><th /></tr></thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td><a className="link small" href={`/api/files/${f.id}`} target="_blank" rel="noreferrer">{f.original_name}</a></td>
                  <td><Badge>{f.visibility}</Badge></td>
                  <td className="num">{(Number(f.size) / 1024).toFixed(0)} KB</td>
                  <td className="muted small">{date(f.created_at)}</td>
                  <td><button className="btn btn-sm btn-danger" onClick={() => remove(f)} aria-label="Delete"><Icon name="trash" size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const [tab, setTab] = useState('profile');
  return (
    <div>
      <PageHead title="Settings" subtitle="Your profile, workspace, team and account security." />
      <Tabs
        tabs={[
          { value: 'profile', label: 'Profile' },
          { value: 'workspace', label: 'Workspace' },
          { value: 'team', label: 'Team' },
          { value: 'security', label: 'Security' },
          { value: 'files', label: 'Files' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'profile' && <ProfileTab />}
      {tab === 'workspace' && <WorkspaceTab />}
      {tab === 'team' && <TeamTab />}
      {tab === 'security' && <SecurityTab />}
      {tab === 'files' && <FilesTab />}
    </div>
  );
}
