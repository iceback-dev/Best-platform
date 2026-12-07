import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { Badge } from '../components/UI';
import Icon from '../components/Icon';

export function About() {
  const [integrations, setIntegrations] = useState([]);
  useEffect(() => { api('/public/integrations').then((d) => setIntegrations(d.items)).catch(() => {}); }, []);

  return (
    <PublicShell>
      <section className="section">
        <div className="container">
          <div className="eyebrow">About</div>
          <h1 style={{ margin: '10px 0' }}>ICEBACK TECHNOLOGIES</h1>
          <p className="muted" style={{ maxWidth: 720 }}>
            ICEBACK builds practical software for people who run real businesses: shops, restaurants,
            schools, transport operators, builders, cleaners, repairers, professionals, creators and
            hustlers. We are based in Zimbabwe and build for Africa and the world.
          </p>

          <div className="grid two mt-lg">
            <div className="card">
              <h3>What we believe</h3>
              <p className="small muted mt">
                Software should show the truth. If a payment is not verified, it must not say paid. If a GPS
                provider is not connected, it must not draw a moving dot. If an AI provider has no key, it must
                not invent an answer. Trust is the product.
              </p>
            </div>
            <div className="card">
              <h3 id="security">Security</h3>
              <ul className="col small muted mt" style={{ gap: 8 }}>
                <li>Passwords are hashed with bcrypt; sessions use signed, http-only cookies.</li>
                <li>Every company query is scoped to the workspace the signed-in user belongs to.</li>
                <li>Private documents (verification papers, CVs) are served only to their owner or an administrator.</li>
                <li>Administrator actions are written to an audit log with actor, entity and timestamp.</li>
                <li>Payment verification is a server-side, audited action — never a client-side flag.</li>
              </ul>
            </div>
          </div>

          <h2 className="mt-lg" id="status">Integration status</h2>
          <p className="muted small">Reported live from the platform configuration. Nothing is marked connected until credentials exist.</p>
          <div className="card tight mt">
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Integration</th><th>Category</th><th>Status</th></tr></thead>
                <tbody>
                  {integrations.map((i) => (
                    <tr key={i.code}>
                      <td>{i.name}</td>
                      <td className="muted">{i.category}</td>
                      <td><Badge>{i.status === 'NOT_CONNECTED' ? 'not connected' : i.status.toLowerCase()}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function Contact() {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', body: '' });
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      await api('/public/contact', { method: 'POST', body: form });
      setDone(true);
      setForm({ name: '', email: '', subject: '', body: '' });
      toast.success('Message sent to our team.');
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <PublicShell>
      <section className="section">
        <div className="container grid two">
          <div>
            <div className="eyebrow">Contact</div>
            <h1 style={{ margin: '10px 0' }}>Talk to ICEBACK</h1>
            <p className="muted">
              Sales, enterprise pricing, marketplace disputes, security reports or partnership enquiries.
              Messages land in the support queue inside the platform, so nothing is lost.
            </p>
            <div className="card mt-lg">
              <div className="row"><Icon name="mail" size={16} /><span className="small">support@iceback.tech</span></div>
              <div className="row mt"><Icon name="pin" size={16} /><span className="small">Harare, Zimbabwe · serving worldwide</span></div>
              <div className="row mt"><Icon name="shield" size={16} /><span className="small">Security disclosures are reviewed by the platform administrator.</span></div>
            </div>
          </div>
          <form className="card col" onSubmit={submit}>
            {error && <div className="alert error">{error.message}</div>}
            {done && <div className="alert success">Thanks — your message reached our team.</div>}
            <div className="field"><label>Your name *</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="field"><label>Email *</label>
              <input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="field"><label>Subject</label>
              <input className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </div>
            <div className="field"><label>Message *</label>
              <textarea className="textarea" required rows={6} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </div>
            <button className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send message'}</button>
          </form>
        </div>
      </section>
    </PublicShell>
  );
}

const FAQ = [
  ['Does ICEBACK show demo data?', 'No. Every counter, invoice, order and payment on the platform comes from records you or your customers create. Empty states are shown until real data exists.'],
  ['How do I get paid on the marketplace?', 'Marketplace orders are recorded with a payment reference. Once a payment is verified by the administrator (or the card gateway, when connected), the order moves to paid and the seller is notified. ICEBACK does not hold funds in escrow unless a licensed provider supports it.'],
  ['What happens when I reach a plan limit?', 'The server refuses the new record and tells you which limit you reached. Nothing is deleted. You can upgrade or buy an add-on.'],
  ['Why does SMART AI say NOT CONNECTED?', 'The assistant needs a configured AI provider key. Until an administrator adds and tests one, the module refuses to answer instead of inventing responses.'],
  ['Can I track a device I do not own?', 'No. Registering a device requires a consent confirmation, and the device must push its own positions with its token.'],
];

export function Help() {
  return (
    <PublicShell>
      <section className="section">
        <div className="container">
          <div className="eyebrow">Help centre</div>
          <h1 style={{ margin: '10px 0' }}>Questions, answered plainly</h1>
          <div className="col mt-lg">
            {FAQ.map(([q, a]) => (
              <div key={q} className="card">
                <strong>{q}</strong>
                <p className="small muted mt">{a}</p>
              </div>
            ))}
          </div>
          <div className="card mt-lg row between wrap">
            <div>
              <strong>Still stuck?</strong>
              <p className="small muted">Open a support ticket from your workspace and track the reply.</p>
            </div>
            <div className="row">
              <Link to="/contact" className="btn">Contact us</Link>
              <Link to="/app/support" className="btn btn-primary">Support tickets</Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function Privacy() {
  return (
    <PublicShell>
      <section className="section">
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="eyebrow">Legal</div>
          <h1 style={{ margin: '10px 0' }}>Privacy policy</h1>
          <p className="muted small">Last updated {new Date().toLocaleDateString()}</p>
          <div className="col mt-lg">
            <div className="card">
              <h3>What we collect</h3>
              <p className="small muted mt">
                Account details (name, email, username, password hash), business records you create, files you
                upload, messages you send through the platform, and security events such as login timestamps.
              </p>
            </div>
            <div className="card">
              <h3>How records are separated</h3>
              <p className="small muted mt">
                Business records belong to a workspace. Access is limited to its members by server-side checks
                on every request. Private files — identity documents, CVs — are available only to the owner and
                platform administrators who review them.
              </p>
            </div>
            <div className="card">
              <h3>What we never do</h3>
              <p className="small muted mt">
                We never sell your data, never collect mobile-money PINs or card credentials, never track a
                device without the owner's recorded consent, and never publish private posts or private profile
                information to search engines.
              </p>
            </div>
            <div className="card">
              <h3>Your choices</h3>
              <p className="small muted mt">
                You can edit or delete your posts, remove files, leave a workspace, change your profile to
                private, block other accounts, and request deletion of your account by contacting support.
              </p>
            </div>
            <div className="card">
              <h3>Third-party services</h3>
              <p className="small muted mt">
                Integrations (AI provider, payment gateways, marketing APIs, tracking providers) are only used
                when configured with the account holder's own credentials. Their status is shown publicly on the
                About page.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function Terms() {
  return (
    <PublicShell>
      <section className="section">
        <div className="container" style={{ maxWidth: 820 }}>
          <div className="eyebrow">Legal</div>
          <h1 style={{ margin: '10px 0' }}>Terms &amp; conditions</h1>
          <div className="col mt-lg">
            <div className="card">
              <h3>Accounts</h3>
              <p className="small muted mt">
                You are responsible for the accuracy of your details and for activity under your account. The
                first account created on a fresh installation becomes the platform administrator; keep its
                credentials safe.
              </p>
            </div>
            <div className="card">
              <h3>Subscriptions</h3>
              <p className="small muted mt">
                Plans renew for the period you choose. Limits are enforced by the platform. Paid plans activate
                only after the payment is verified. Add-ons follow the same rule. Nothing is charged without a
                payment record you can see in your billing page.
              </p>
            </div>
            <div className="card" id="refunds">
              <h3>Marketplace, refunds and disputes</h3>
              <p className="small muted mt">
                Sellers must describe items accurately and keep stock current. Buyers should open a dispute from
                the order before contacting their bank. Refunds are recorded against the original payment and
                require administrator approval. ICEBACK does not claim escrow protection unless a licensed
                provider supports it.
              </p>
            </div>
            <div className="card">
              <h3>Advertising</h3>
              <p className="small muted mt">
                Advertisements are labelled “Sponsored”. Campaigns are reviewed by a human before they run, must
                not be misleading, and stop automatically at their end date. Impression and click counts are
                only the events the platform actually recorded.
              </p>
            </div>
            <div className="card">
              <h3>Prohibited use</h3>
              <p className="small muted mt">
                No fake engagement sales, no surveillance of people without consent, no counterfeit goods, no
                recruitment scams, no attempts to bypass plan limits or access another workspace's data.
              </p>
            </div>
            <div className="card">
              <h3>Verification</h3>
              <p className="small muted mt">
                A verification badge is granted only after document review by an administrator. Payment for a
                review service never guarantees approval.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
