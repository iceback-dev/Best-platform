const CONTENT = {
  privacy: {
    title: 'Privacy policy',
    updated: 'Last updated 7 December 2026',
    sections: [
      ['What we collect', 'Your name, email address, optional phone number and country. Business records you enter (customers, products, invoices, expenses). Messages you send to support and to ICEBACK SMART AI. Login and audit information needed to protect your account.'],
      ['How we use it', 'To run your workspace, show your reports, answer your support requests, and keep the service secure. We do not sell your personal data.'],
      ['Who can see your business data', 'Only members of your own company workspace and ICEBACK administrators performing support or moderation. Every request is checked on the server against your membership.'],
      ['AI conversations', 'Messages sent to ICEBACK SMART AI are stored in your workspace so you can revisit them. By default they are processed by our own offline engine; if the workspace owner connects an external AI provider, messages needed to answer are sent to that provider.'],
      ['Payments', 'We never collect mobile-money PINs or card credentials. Payment is confirmed by an administrator against a unique reference. Gateway details are handled by the provider you choose.'],
      ['Your rights', 'You may request a copy of your data or ask us to delete your account by contacting +263 78 837 7887 or hello@iceback.co.zw.'],
      ['Cookies', 'We use one essential session cookie to keep you signed in. We do not run advertising trackers.'],
    ],
  },
  terms: {
    title: 'Terms & conditions',
    updated: 'Last updated 7 December 2026',
    sections: [
      ['Your account', 'You are responsible for keeping your password safe and for the activity of team members you invite. Use accurate business information.'],
      ['Acceptable use', 'Do not use ICEBACK to sell prohibited goods, deceive buyers, send spam, scrape other users, attempt to break security controls, or track people without their consent.'],
      ['Subscriptions', 'Plans renew for the period you choose. Limits (customers, products, invoices, AI questions, storage, team members) are enforced in the product and shown before you buy. “Unlimited” is the name of a plan, not an unlimited provider resource.'],
      ['Marketplace', 'Sellers must describe goods accurately and honour delivery. Buyers must pay the agreed price. ICEBACK reviews listings and can remove prohibited items, suspend sellers and record refunds. Disputes are reviewed by support; money is released only through verified transaction workflows.'],
      ['No escrow claim', 'ICEBACK does not claim escrow protection unless a licensed or authorised provider supports it. Where a provider is used, its terms also apply.'],
      ['AI answers', 'ICEBACK SMART AI provides guidance, not legal, tax or financial advice. It will not invent your business statistics, but you must check important figures yourself.'],
      ['Availability', 'We work to keep the service available and may schedule maintenance. Features marked “in preview” need a provider, credential or hardware and may change.'],
      ['Liability', 'To the extent the law allows, ICEBACK is not liable for indirect losses. Nothing here limits rights you have under Zimbabwean consumer law.'],
      ['Contact', 'ICEBACK TECHNOLOGIES, Harare, Zimbabwe. Phone +263 78 837 7887.'],
    ],
  },
};

export default function Legal({ kind }) {
  const doc = CONTENT[kind] || CONTENT.terms;
  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">Legal</span>
          <h1 style={{ marginTop: '0.6rem' }}>{doc.title}</h1>
          <p className="small muted" style={{ marginTop: '0.4rem' }}>{doc.updated}</p>
        </div>
      </div>
      <section className="section-tight" style={{ paddingBottom: '4rem' }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <div className="stack" style={{ gap: '1rem' }}>
            {doc.sections.map(([title, body]) => (
              <div key={title} className="card">
                <h3 style={{ marginBottom: '0.5rem' }}>{title}</h3>
                <p className="small muted" style={{ lineHeight: 1.75 }}>{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
