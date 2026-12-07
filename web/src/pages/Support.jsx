import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { dateTime, relative } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead } from '../components/UI';
import Icon from '../components/Icon';

export default function Support() {
  const { user } = useAuth();
  const toast = useToast();
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject: '', body: '', priority: 'normal' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reply, setReply] = useState('');

  useEffect(() => {
    api('/support/tickets').then((d) => setTickets(d.items)).catch(setError);
  }, [tick]);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/support/tickets', { method: 'POST', body: form });
      setOpen(false);
      setForm({ subject: '', body: '', priority: 'normal' });
      setTick((t) => t + 1);
      toast.success('Ticket created.');
    } catch (err) { setFormError(err); } finally { setBusy(false); }
  };

  const openTicket = async (ticket) => {
    try { setDetail(await api(`/support/tickets/${ticket.id}`)); } catch (err) { toast.error(err.message); }
  };

  const sendReply = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    try {
      await api(`/support/tickets/${detail.item.id}/messages`, { method: 'POST', body: { body: reply } });
      setReply('');
      await openTicket(detail.item);
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead
        title="Support"
        subtitle="Questions, billing issues and reports go straight to the ICEBACK team."
        actions={<button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> New ticket</button>}
      />

      {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} /> : !tickets ? <LoadingBlock /> : tickets.length === 0 ? (
        <div className="card"><Empty icon="message" title="No tickets yet" text="Open a ticket if something is not working or you need help with your account." /></div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Subject</th><th>Priority</th><th>Status</th><th>Messages</th><th>Opened</th><th /></tr></thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td><strong className="small">{t.subject}</strong></td>
                    <td><Badge>{t.priority}</Badge></td>
                    <td><Badge>{t.status}</Badge></td>
                    <td className="num">{t.messages}</td>
                    <td className="muted small">{relative(t.created_at)}</td>
                    <td><button className="btn btn-sm" onClick={() => openTicket(t)}>Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={open}
        title="New support ticket"
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="ticket-form" disabled={busy}>{busy ? 'Sending…' : 'Create ticket'}</button>
          </>
        )}
      >
        <form id="ticket-form" onSubmit={create} className="col">
          {formError && <div className="alert error">{formError.message}</div>}
          <Field label="Subject *"><input className="input" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <Field label="What happened? *"><textarea className="textarea" rows={5} required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
          <Field label="Priority">
            <select className="select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              {['low', 'normal', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
        </form>
      </Modal>

      <Modal open={!!detail} wide title={detail ? detail.item.subject : ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <div className="row between mb">
              <Badge>{detail.item.status}</Badge>
              <span className="tiny muted">opened {dateTime(detail.item.created_at)}</span>
            </div>
            <div className="card flat tight mb"><p className="small pre-wrap">{detail.item.body}</p></div>
            {detail.messages.map((m) => (
              <div key={m.id} className="mb" style={{ paddingLeft: m.role === 'admin' ? 18 : 0 }}>
                <div className="tiny muted">{m.role === 'admin' ? 'ICEBACK support' : `@${m.username}`} · {relative(m.created_at)}</div>
                <p className="small pre-wrap">{m.body}</p>
              </div>
            ))}
            <form className="row" onSubmit={sendReply}>
              <input className="input grow" placeholder="Add a reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
              <button className="btn btn-primary btn-sm">Send</button>
            </form>
            <p className="tiny muted mt">Signed in as @{user?.username}. Replies notify you in the notifications centre.</p>
          </>
        )}
      </Modal>
    </div>
  );
}
