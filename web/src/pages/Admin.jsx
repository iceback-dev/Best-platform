import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { date, dateTime, money, number, relative } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead, Stat, Tabs } from '../components/UI';
import { TrendChart } from '../components/Charts';
import Icon from '../components/Icon';

function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const load = useCallback(() => {
    setError(null);
    api(path).then(setData).catch(setError);
  }, [path]);
  useEffect(() => { load(); }, [load, tick, ...deps]);
  return { data, error, reload: () => setTick((t) => t + 1) };
}

export function AdminOverview() {
  const { data, error, reload } = useApi('/admin/overview');
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <LoadingBlock />;
  const { counts, revenue, series, recent } = data;

  return (
    <div>
      <PageHead title="ICEBACK Super Admin" subtitle="Platform-wide records. Every action here is audited." actions={<Link to="/app/admin/integrations" className="btn btn-sm">Integrations</Link>} />
      <div className="grid four">
        <Stat label="Users" value={number(counts.users)} foot={`${counts.users_month} joined this month`} icon="users" accent />
        <Stat label="Workspaces" value={number(counts.companies)} foot={`${counts.paid_subscriptions} paid plan(s)`} icon="building" />
        <Stat label="Verified revenue" value={money(revenue.verified_total)} foot={`${money(revenue.pending_total)} pending`} icon="wallet" />
        <Stat label="Marketplace GMV" value={money(revenue.marketplace)} foot={`commission ${money(revenue.commission)}`} icon="store" />
      </div>

      <div className="grid two mt">
        <div className="card">
          <div className="card-title"><h3>Revenue and signups</h3></div>
          {series.every((s) => Number(s.revenue) === 0) ? (
            <p className="small muted">No verified payments yet. The chart fills from real payment records.</p>
          ) : (
            <TrendChart data={series.map((s) => ({ label: s.label, revenue: Number(s.revenue), signups: Number(s.signups) }))}
              series={[{ key: 'revenue', name: 'Revenue', color: '#2f7bff' }, { key: 'signups', name: 'Signups', color: '#8b5cf6' }]} />
          )}
        </div>
        <div className="card">
          <div className="card-title"><h3>Needs review</h3></div>
          {[
            ['Seller applications', counts.stores_pending, '/app/admin/marketplace'],
            ['Advertisements', counts.ads_pending, '/app/admin/ads'],
            ['Verification requests', counts.verifications_pending, '/app/admin/verifications'],
            ['Support tickets', counts.tickets_open, '/app/admin/support'],
            ['User reports', counts.reports_open, '/app/admin/support'],
            ['Open disputes', counts.disputes_open, '/app/admin/marketplace'],
          ].map(([label, value, to]) => (
            <div key={label} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <Link to={to} className="small">{label}</Link>
              <Badge tone={value > 0 ? 'amber' : 'neutral'}>{value}</Badge>
            </div>
          ))}
          <div className="row between mt"><span className="small muted">AI calls recorded</span><strong>{number(counts.ai_calls)}</strong></div>
          <div className="row between"><span className="small muted">Storage used</span><strong>{(Number(counts.storage_bytes) / 1024 / 1024).toFixed(1)} MB</strong></div>
        </div>
      </div>

      <div className="card mt">
        <div className="card-title"><h3>Latest payments</h3><Link to="/app/admin/payments" className="tiny link">All payments</Link></div>
        {recent.length === 0 ? <p className="small muted">No payments yet.</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Reference</th><th>User</th><th>Type</th><th className="right">Amount</th><th>Status</th><th>When</th></tr></thead>
              <tbody>
                {recent.map((p) => (
                  <tr key={p.id}>
                    <td className="small">{p.reference}</td>
                    <td className="small muted">@{p.username || '—'}</td>
                    <td><Badge tone="neutral">{p.kind}</Badge></td>
                    <td className="num">{money(p.amount)}</td>
                    <td><Badge>{p.status}</Badge></td>
                    <td className="muted small">{relative(p.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminUsers() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const { data, error, reload } = useApi(`/admin/users?q=${encodeURIComponent(q)}`);
  const companies = useApi('/admin/companies');

  const update = async (user, body) => {
    try {
      await api(`/admin/users/${user.id}`, { method: 'PATCH', body });
      toast.success('User updated.');
      reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Users & companies" subtitle="Accounts, roles and workspace records." />
      <input className="input mb" placeholder="Search name, email or username" value={q} onChange={(e) => setQ(e.target.value)} />
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : (
        <div className="card tight mb">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Status</th><th>Workspaces</th><th>Joined</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td><strong className="small">{u.full_name}</strong><div className="tiny muted">@{u.username}</div></td>
                    <td className="small">{u.email}</td>
                    <td><Badge tone={u.role === 'admin' ? 'purple' : 'neutral'}>{u.role}</Badge></td>
                    <td><Badge>{u.status}</Badge></td>
                    <td className="num">{u.workspaces}</td>
                    <td className="muted small">{date(u.created_at)}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={() => update(u, { role: u.role === 'admin' ? 'user' : 'admin' })}>
                          {u.role === 'admin' ? 'Make user' : 'Make admin'}
                        </button>
                        <button className="btn btn-sm" onClick={() => update(u, { status: u.status === 'active' ? 'suspended' : 'active' })}>
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <h3 className="mt">Workspaces</h3>
      {!companies.data ? <LoadingBlock /> : (
        <div className="card tight mt">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Workspace</th><th>Owner</th><th>Industry</th><th>Plan</th><th className="right">Members</th><th className="right">Customers</th><th>Created</th></tr></thead>
              <tbody>
                {companies.data.items.map((c) => (
                  <tr key={c.id}>
                    <td><strong className="small">{c.name}</strong><div className="tiny muted">{c.slug}</div></td>
                    <td className="small">{c.owner_email}</td>
                    <td className="small">{c.industry}</td>
                    <td><Badge>{c.plan_code || 'free'}</Badge></td>
                    <td className="num">{c.members}</td>
                    <td className="num">{c.customers}</td>
                    <td className="muted small">{date(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPayments() {
  const toast = useToast();
  const [status, setStatus] = useState('pending');
  const [kind, setKind] = useState('');
  const { data, error, reload } = useApi(`/admin/payments?status=${status}${kind ? `&kind=${kind}` : ''}`);

  const act = async (payment, action) => {
    let reason = null;
    if (action !== 'verify') {
      reason = window.prompt(action === 'reject' ? 'Why is this payment rejected?' : 'Reason for the refund?') || '';
      if (!reason) return;
    }
    if (!window.confirm(`Confirm ${action} of ${payment.reference} (${money(payment.amount)})?`)) return;
    try {
      await api(`/admin/payments/${payment.id}/${action}`, { method: 'POST', body: { reason } });
      toast.success(`Payment ${action === 'verify' ? 'verified' : action === 'reject' ? 'rejected' : 'refunded'}.`);
      reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Payments" subtitle="Verify only against real received funds. Verification activates plans, ads, orders and add-ons." />
      <div className="row wrap mb">
        <select className="select" style={{ width: 170 }} value={status} onChange={(e) => setStatus(e.target.value)}>
          {['', 'pending', 'verified', 'failed', 'refunded', 'cancelled'].map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}
        </select>
        <select className="select" style={{ width: 170 }} value={kind} onChange={(e) => setKind(e.target.value)}>
          {['', 'subscription', 'ad', 'marketplace', 'addon', 'verification'].map((k) => <option key={k} value={k}>{k || 'All types'}</option>)}
        </select>
        <span className="small muted">{data?.items?.length || 0} record(s)</span>
      </div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : data.items.length === 0 ? (
        <div className="card"><Empty icon="wallet" title="No payments in this view" /></div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Reference</th><th>User</th><th>Type</th><th className="right">Amount</th><th>Provider</th><th>Status</th><th>Created</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td><strong className="small">{p.reference}</strong>{p.meta?.plan_code && <div className="tiny muted">{p.meta.plan_code} / {p.meta.cycle}</div>}</td>
                    <td className="small muted">@{p.username || '—'}<div className="tiny">{p.company_name || ''}</div></td>
                    <td><Badge tone="neutral">{p.kind}</Badge></td>
                    <td className="num">{money(p.amount)}</td>
                    <td className="small">{p.provider}</td>
                    <td><Badge>{p.status}</Badge></td>
                    <td className="muted small">{date(p.created_at)}</td>
                    <td>
                      <div className="actions">
                        {p.status === 'pending' && (
                          <>
                            <button className="btn btn-sm btn-primary" onClick={() => act(p, 'verify')}>Verify</button>
                            <button className="btn btn-sm btn-danger" onClick={() => act(p, 'reject')}>Reject</button>
                          </>
                        )}
                        {p.status === 'verified' && <button className="btn btn-sm" onClick={() => act(p, 'refund')}>Refund</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminMarketplace() {
  const toast = useToast();
  const [tab, setTab] = useState('stores');
  const stores = useApi('/marketplace/admin/stores');
  const listings = useApi('/marketplace/admin/listings');
  const orders = useApi('/marketplace/admin/orders');
  const disputes = useApi('/marketplace/admin/disputes');

  const reviewStore = async (store, status) => {
    const note = status === 'approved' ? '' : window.prompt('Reason for the decision:') || '';
    try {
      await api(`/marketplace/admin/stores/${store.id}`, { method: 'PATCH', body: { status, review_note: note } });
      toast.success(`Store ${status}.`);
      stores.reload();
    } catch (err) { toast.error(err.message); }
  };

  const moderateListing = async (listing, body) => {
    try {
      await api(`/marketplace/admin/listings/${listing.id}`, { method: 'PATCH', body });
      toast.success('Listing updated.');
      listings.reload();
    } catch (err) { toast.error(err.message); }
  };

  const resolveDispute = async (dispute, status) => {
    const resolution = window.prompt('Resolution note:') || '';
    try {
      await api(`/marketplace/admin/disputes/${dispute.id}`, { method: 'PATCH', body: { status, resolution } });
      toast.success('Dispute updated.');
      disputes.reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Marketplace moderation" subtitle="Seller approval, listing review, orders and disputes." />
      <Tabs
        tabs={[
          { value: 'stores', label: 'Stores', count: stores.data?.items?.length },
          { value: 'listings', label: 'Listings', count: listings.data?.items?.length },
          { value: 'orders', label: 'Orders', count: orders.data?.items?.length },
          { value: 'disputes', label: 'Disputes', count: disputes.data?.items?.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'stores' && (!stores.data ? <LoadingBlock /> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Store</th><th>Owner</th><th>Listings</th><th>Status</th><th>Applied</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {stores.data.items.map((s) => (
                  <tr key={s.id}>
                    <td><strong className="small">{s.name}</strong><div className="tiny muted">/{s.slug}</div></td>
                    <td className="small muted">@{s.username}<div className="tiny">{s.email}</div></td>
                    <td className="num">{s.listing_count}</td>
                    <td><Badge>{s.status}</Badge></td>
                    <td className="muted small">{date(s.created_at)}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm btn-primary" onClick={() => reviewStore(s, 'approved')}>Approve</button>
                        <button className="btn btn-sm" onClick={() => reviewStore(s, 'rejected')}>Reject</button>
                        <button className="btn btn-sm btn-danger" onClick={() => reviewStore(s, 'suspended')}>Suspend</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {tab === 'listings' && (!listings.data ? <LoadingBlock /> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Listing</th><th>Store</th><th className="right">Price</th><th>Status</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {listings.data.items.map((l) => (
                  <tr key={l.id}>
                    <td><strong className="small">{l.title}</strong></td>
                    <td className="small muted">{l.store_name}</td>
                    <td className="num">{l.currency} {Number(l.price).toFixed(2)}</td>
                    <td><Badge>{l.status}</Badge>{l.featured && <Badge tone="purple">featured</Badge>}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={() => moderateListing(l, { featured: !l.featured })}>{l.featured ? 'Unfeature' : 'Feature'}</button>
                        <button className="btn btn-sm btn-danger" onClick={() => moderateListing(l, { status: 'removed' })}>Remove</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {tab === 'orders' && (!orders.data ? <LoadingBlock /> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Reference</th><th>Buyer</th><th className="right">Total</th><th className="right">Commission</th><th>Payment</th><th>Status</th><th>Placed</th></tr></thead>
              <tbody>
                {orders.data.items.map((o) => (
                  <tr key={o.id}>
                    <td><strong className="small">{o.reference}</strong></td>
                    <td className="small muted">@{o.buyer_username}</td>
                    <td className="num">{money(o.total)}</td>
                    <td className="num">{money(o.commission)}</td>
                    <td>{o.payment_status ? <Badge>{o.payment_status}</Badge> : <span className="muted small">none</span>}</td>
                    <td><Badge>{o.status}</Badge></td>
                    <td className="muted small">{date(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {tab === 'disputes' && (!disputes.data ? <LoadingBlock /> : disputes.data.items.length === 0 ? <div className="card"><Empty icon="shield" title="No disputes" /></div> : (
        <div className="col">
          {disputes.data.items.map((d) => (
            <div key={d.id} className="card">
              <div className="row between wrap">
                <div>
                  <strong className="small">Order {d.reference}</strong>
                  <div className="tiny muted">opened by @{d.opened_by_username} · {date(d.created_at)}</div>
                </div>
                <div className="row"><Badge>{d.status}</Badge><span className="small">{money(d.total)}</span></div>
              </div>
              <p className="small mt">{d.reason}</p>
              {d.resolution && <p className="tiny muted">Resolution: {d.resolution}</p>}
              <div className="row wrap mt">
                <button className="btn btn-sm" onClick={() => resolveDispute(d, 'investigating')}>Investigating</button>
                <button className="btn btn-sm btn-primary" onClick={() => resolveDispute(d, 'resolved')}>Resolve</button>
                <button className="btn btn-sm btn-danger" onClick={() => resolveDispute(d, 'rejected')}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function AdminAds() {
  const toast = useToast();
  const [status, setStatus] = useState('pending_review');
  const { data, error, reload } = useApi(`/ads/admin/campaigns?status=${status}`);

  const review = async (campaign, next) => {
    const review_note = next === 'rejected' ? window.prompt('Reason for rejection:') || '' : '';
    try {
      await api(`/ads/admin/campaigns/${campaign.id}`, { method: 'PATCH', body: { status: next, review_note } });
      toast.success(`Campaign ${next}.`);
      reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Advertising review" subtitle="A human approves every creative before it can run." />
      <div className="row wrap mb">
        {['pending_review', 'active', 'rejected', 'expired', 'pending_payment'].map((s) => (
          <button key={s} className={`chip ${status === s ? 'active' : ''}`} onClick={() => setStatus(s)}>{s.replace(/_/g, ' ')}</button>
        ))}
      </div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : data.items.length === 0 ? (
        <div className="card"><Empty icon="megaphone" title="Nothing in this queue" /></div>
      ) : (
        <div className="col">
          {data.items.map((c) => (
            <div key={c.id} className="card">
              <div className="row between wrap">
                <div>
                  <strong>{c.name}</strong>
                  <div className="tiny muted">@{c.username} · {c.package_name} · {c.placement} · {date(c.start_date)} → {date(c.end_date)}</div>
                </div>
                <div className="row"><Badge>{c.status}</Badge>{c.payment_status && <Badge tone="neutral">payment {c.payment_status}</Badge>}</div>
              </div>
              <div className="row mt" style={{ gap: 14, alignItems: 'flex-start' }}>
                {c.image_url && <img src={c.image_url} alt="" style={{ width: 140, height: 90, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} />}
                <div>
                  <strong className="small">{c.headline}</strong>
                  <p className="small muted">{c.body}</p>
                  {c.destination_url && <a className="tiny link" href={c.destination_url} target="_blank" rel="noreferrer">{c.destination_url}</a>}
                </div>
              </div>
              {c.review_note && <p className="tiny muted mt">Note: {c.review_note}</p>}
              <div className="row wrap mt">
                <button className="btn btn-sm btn-primary" disabled={c.status === 'pending_payment'} onClick={() => review(c, 'active')}>Approve &amp; run</button>
                <button className="btn btn-sm" onClick={() => review(c, 'paused')}>Pause</button>
                <button className="btn btn-sm btn-danger" onClick={() => review(c, 'rejected')}>Reject</button>
              </div>
              {c.status === 'pending_payment' && <p className="tiny muted mt">Waiting for the payment to be verified before this creative can run.</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminVerifications() {
  const toast = useToast();
  const [status, setStatus] = useState('pending');
  const { data, error, reload } = useApi(`/admin/verifications?status=${status}`);

  const decide = async (request, decision) => {
    const review_note = decision === 'rejected' ? window.prompt('Reason shown to the applicant:') || '' : '';
    if (!window.confirm(`${decision === 'approved' ? 'Approve' : 'Reject'} this verification request?`)) return;
    try {
      await api(`/admin/verifications/${request.id}`, { method: 'PATCH', body: { status: decision, review_note } });
      toast.success('Verification updated.');
      reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Verification review" subtitle="Documents are private. Approval grants a badge for one year." />
      <div className="row wrap mb">
        {['pending', 'appealed', 'approved', 'rejected'].map((s) => (
          <button key={s} className={`chip ${status === s ? 'active' : ''}`} onClick={() => setStatus(s)}>{s}</button>
        ))}
      </div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : data.items.length === 0 ? (
        <div className="card"><Empty icon="shield" title="No requests in this queue" /></div>
      ) : (
        <div className="col">
          {data.items.map((v) => (
            <div key={v.id} className="card">
              <div className="row between wrap">
                <div>
                  <strong className="small">{v.full_name}</strong> <Badge tone="neutral">{v.kind}</Badge>
                  <div className="tiny muted">@{v.username} · {v.email} · submitted {date(v.created_at)}</div>
                </div>
                <Badge>{v.status}</Badge>
              </div>
              {v.business_name && <p className="small mt">Business: {v.business_name}</p>}
              {v.document_url && <a className="btn btn-sm mt" href={v.document_url} target="_blank" rel="noreferrer"><Icon name="file" size={14} /> Open document</a>}
              {v.review_note && <p className="tiny muted mt">Note: {v.review_note}</p>}
              <div className="row wrap mt">
                <button className="btn btn-sm btn-primary" onClick={() => decide(v, 'approved')}>Approve</button>
                <button className="btn btn-sm btn-danger" onClick={() => decide(v, 'rejected')}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminSupport() {
  const toast = useToast();
  const [tab, setTab] = useState('tickets');
  const tickets = useApi('/admin/tickets');
  const reports = useApi('/admin/reports');
  const contact = useApi('/admin/contact');
  const [replyTo, setReplyTo] = useState(null);
  const [reply, setReply] = useState('');

  const setTicket = async (ticket, body) => {
    try {
      await api(`/admin/tickets/${ticket.id}`, { method: 'PATCH', body });
      toast.success('Ticket updated.');
      tickets.reload();
    } catch (err) { toast.error(err.message); }
  };

  const sendReply = async () => {
    if (!reply.trim()) return;
    try {
      await api(`/admin/tickets/${replyTo.id}/reply`, { method: 'POST', body: { body: reply } });
      setReply('');
      setReplyTo(null);
      tickets.reload();
      toast.success('Reply sent.');
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Support & reports" subtitle="Tickets, user reports and contact messages." />
      <Tabs tabs={[
        { value: 'tickets', label: 'Tickets', count: tickets.data?.items?.length },
        { value: 'reports', label: 'Reports', count: reports.data?.items?.length },
        { value: 'contact', label: 'Contact', count: contact.data?.items?.length },
      ]} active={tab} onChange={setTab} />

      {tab === 'tickets' && (!tickets.data ? <LoadingBlock /> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Subject</th><th>User</th><th>Priority</th><th>Status</th><th>Opened</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {tickets.data.items.map((t) => (
                  <tr key={t.id}>
                    <td><strong className="small">{t.subject}</strong></td>
                    <td className="small muted">@{t.username}</td>
                    <td><Badge>{t.priority}</Badge></td>
                    <td><Badge>{t.status}</Badge></td>
                    <td className="muted small">{date(t.created_at)}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={() => { setReplyTo(t); setReply(''); }}>Reply</button>
                        <button className="btn btn-sm" onClick={() => setTicket(t, { status: 'resolved' })}>Resolve</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {tab === 'reports' && (!reports.data ? <LoadingBlock /> : reports.data.items.length === 0 ? <div className="card"><Empty icon="flag" title="No reports" /></div> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Target</th><th>Reporter</th><th>Reason</th><th>Status</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {reports.data.items.map((r) => (
                  <tr key={r.id}>
                    <td className="small">{r.target_type} #{r.target_id}</td>
                    <td className="small muted">@{r.reporter}</td>
                    <td className="small">{r.reason}</td>
                    <td><Badge>{r.status}</Badge></td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={async () => { await api(`/admin/reports/${r.id}`, { method: 'PATCH', body: { status: 'actioned' } }); reports.reload(); }}>Actioned</button>
                        <button className="btn btn-sm" onClick={async () => { await api(`/admin/reports/${r.id}`, { method: 'PATCH', body: { status: 'dismissed' } }); reports.reload(); }}>Dismiss</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {tab === 'contact' && (!contact.data ? <LoadingBlock /> : contact.data.items.length === 0 ? <div className="card"><Empty icon="mail" title="No contact messages" /></div> : (
        <div className="col">
          {contact.data.items.map((m) => (
            <div key={m.id} className="card">
              <div className="row between wrap">
                <div><strong className="small">{m.subject || 'No subject'}</strong><div className="tiny muted">{m.name} · {m.email} · {date(m.created_at)}</div></div>
                <Badge>{m.status}</Badge>
              </div>
              <p className="small mt pre-wrap">{m.body}</p>
              <div className="row mt">
                <a className="btn btn-sm" href={`mailto:${m.email}?subject=${encodeURIComponent(m.subject || 'ICEBACK')}`}>Reply by email</a>
                <button className="btn btn-sm" onClick={async () => { await api(`/admin/contact/${m.id}`, { method: 'PATCH', body: { status: 'read' } }); contact.reload(); }}>Mark read</button>
              </div>
            </div>
          ))}
        </div>
      ))}

      <Modal open={!!replyTo} title={replyTo ? `Reply — ${replyTo.subject}` : ''} onClose={() => setReplyTo(null)}>
        <Field label="Message"><textarea className="textarea" rows={5} value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
        <div className="modal-foot"><button className="btn btn-primary" onClick={sendReply}>Send reply</button></div>
      </Modal>
    </div>
  );
}

export function AdminIntegrations() {
  const toast = useToast();
  const { data, error, reload } = useApi('/admin/integrations');

  const setStatus = async (integration, status) => {
    try {
      await api(`/admin/integrations/${integration.code}`, { method: 'PATCH', body: { status } });
      toast.success('Integration status updated.');
      reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Integrations" subtitle="Credentials live in the platform secret store, never in the database." />
      <div className="alert info mb">
        <Icon name="lock" size={16} />
        <div className="small">
          Credentials are supplied through encrypted environment secrets. This page shows whether they are present.
          Mark an integration CONNECTED only after a real successful test.
        </div>
      </div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Integration</th><th>Category</th><th>Credentials</th><th>Status</th><th className="right">Set status</th></tr></thead>
              <tbody>
                {data.items.map((i) => (
                  <tr key={i.code}>
                    <td><strong className="small">{i.name}</strong><div className="tiny muted">{i.code}</div></td>
                    <td className="small">{i.category}</td>
                    <td>
                      {i.config?.env?.length === 0 ? <span className="tiny muted">configured in settings</span> : (
                        <div className="col" style={{ gap: 2 }}>
                          {i.config.env.map((k) => <span key={k} className="tiny">{k}: {i.credentials_present ? 'present' : 'missing'}</span>)}
                        </div>
                      )}
                    </td>
                    <td><Badge>{i.status === 'NOT_CONNECTED' ? 'not connected' : i.status.toLowerCase()}</Badge></td>
                    <td>
                      <div className="actions">
                        {['NOT_CONNECTED', 'CONFIGURED', 'CONNECTED'].map((s) => (
                          <button key={s} className="btn btn-sm" disabled={i.status === s} onClick={() => setStatus(i, s)}>{s.toLowerCase().replace('_', ' ')}</button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPlans() {
  const toast = useToast();
  const { data, error, reload } = useApi('/admin/plans');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const open = (plan) => {
    setEditing(plan);
    setForm({
      price_monthly: plan.price_monthly,
      price_yearly: plan.price_yearly,
      limits: JSON.stringify(plan.limits, null, 2),
      features: (plan.features || []).join('\n'),
    });
  };

  const save = async () => {
    try {
      await api(`/admin/plans/${editing.code}`, {
        method: 'PATCH',
        body: {
          price_monthly: Number(form.price_monthly),
          price_yearly: Number(form.price_yearly),
          limits: JSON.parse(form.limits),
          features: form.features.split('\n').map((f) => f.trim()).filter(Boolean),
        },
      });
      toast.success('Plan updated.');
      setEditing(null);
      reload();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Plans & limits" subtitle="Changing limits affects every workspace on that plan immediately." />
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : (
        <div className="grid two">
          {data.items.map((p) => (
            <div key={p.code} className="card">
              <div className="row between">
                <div><strong>{p.name}</strong><div className="tiny muted">{p.code}</div></div>
                <div className="row"><Badge>{money(p.price_monthly)}/mo</Badge><button className="btn btn-sm" onClick={() => open(p)}>Edit</button></div>
              </div>
              <div className="row wrap mt">
                {Object.entries(p.limits || {}).map(([k, v]) => (
                  <span key={k} className="badge neutral">{k}: {String(v)}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        title={editing ? `Edit ${editing.name}` : ''}
        onClose={() => setEditing(null)}
        footer={<><button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" onClick={save}>Save plan</button></>}
      >
        <div className="form-grid">
          <Field label="Monthly price"><input className="input" type="number" min="0" value={form.price_monthly || ''} onChange={(e) => setForm({ ...form, price_monthly: e.target.value })} /></Field>
          <Field label="Yearly price"><input className="input" type="number" min="0" value={form.price_yearly || ''} onChange={(e) => setForm({ ...form, price_yearly: e.target.value })} /></Field>
          <Field label="Limits (JSON)" className="full" hint="Numbers are hard caps enforced by the server.">
            <textarea className="textarea" rows={7} value={form.limits || ''} onChange={(e) => setForm({ ...form, limits: e.target.value })} />
          </Field>
          <Field label="Features (one per line)" className="full">
            <textarea className="textarea" rows={5} value={form.features || ''} onChange={(e) => setForm({ ...form, features: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

export function AdminAudit() {
  const { data, error, reload } = useApi('/admin/audit');
  return (
    <div>
      <PageHead title="Audit log" subtitle="Who did what, and when." actions={<button className="btn btn-sm" onClick={reload}>Refresh</button>} />
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <LoadingBlock /> : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td className="muted small nowrap">{dateTime(a.created_at)}</td>
                    <td className="small">@{a.username || 'system'}</td>
                    <td><Badge tone="neutral">{a.action}</Badge></td>
                    <td className="small muted">{a.entity} {a.entity_id || ''}</td>
                    <td className="tiny muted truncate" style={{ maxWidth: 260 }}>{JSON.stringify(a.meta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
