import { Link } from 'react-router-dom';
import { IconCheck, IconGlobe, IconShield, IconSpark } from '../components/Icons';

const VALUES = [
  ['Honest by default', 'We do not invent statistics, fake followers or pretend an integration is connected when it is not.'],
  ['Built for real businesses', 'Shops, restaurants, schools, transporters and hustlers — not just tech companies.'],
  ['Multilingual from day one', 'Shona, English, Ndebele, Swahili, French, Portuguese and Spanish.'],
  ['Secure and permissioned', 'Company-level data isolation, server-side validation and audit logs.'],
];

export default function About() {
  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">About ICEBACK</span>
          <h1 style={{ marginTop: '0.6rem' }}>Technology that moves businesses forward.</h1>
          <p className="lead">
            ICEBACK TECHNOLOGIES builds practical software for people who run real businesses in
            Zimbabwe, across Africa and around the world. Our goal is simple: give a shop, a school
            or a one-person hustle the same organised systems a big company takes for granted.
          </p>
        </div>
      </div>

      <section className="section-tight">
        <div className="container">
          <div className="grid grid-2" style={{ gap: '1.2rem' }}>
            <div className="card">
              <div className="feature-icon"><IconGlobe /></div>
              <h3>Who we serve</h3>
              <p className="small muted" style={{ marginTop: '0.5rem' }}>
                Individuals, hustlers, entrepreneurs, shops, schools, restaurants, small businesses,
                large companies, professionals, creators and organisations.
              </p>
            </div>
            <div className="card">
              <div className="feature-icon"><IconSpark /></div>
              <h3>What we build</h3>
              <p className="small muted" style={{ marginTop: '0.5rem' }}>
                Fifteen connected divisions — from the Business Cloud and multilingual SMART AI to a
                global Marketplace, payments, tracking and learning.
              </p>
            </div>
          </div>

          <h2 style={{ margin: '2.4rem 0 1.2rem' }}>How we work</h2>
          <div className="grid grid-2">
            {VALUES.map(([title, body]) => (
              <div key={title} className="card card-hover">
                <div className="row" style={{ gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <IconCheck style={{ color: '#7fe0a8', width: 18, height: 18 }} />
                  <strong>{title}</strong>
                </div>
                <p className="small muted">{body}</p>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: '1.6rem', background: 'var(--grad-soft)' }}>
            <div className="row" style={{ gap: '0.9rem', alignItems: 'flex-start' }}>
              <IconShield width="26" height="26" style={{ flex: 'none', marginTop: 3 }} />
              <div>
                <h3>Our security promise</h3>
                <p className="small muted" style={{ marginTop: '0.4rem' }}>
                  Every business record belongs to its company. Access is checked on the server for
                  every request, passwords are stored hashed, and administrator actions are written
                  to an audit log. We never collect mobile-money PINs or card credentials, and we do
                  not build spyware or hidden surveillance tools.
                </p>
              </div>
            </div>
          </div>

          <div className="center" style={{ marginTop: '2.4rem' }}>
            <Link to="/register" className="btn btn-primary btn-lg">Create a free workspace</Link>
          </div>
        </div>
      </section>
    </>
  );
}
