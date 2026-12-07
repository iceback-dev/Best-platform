import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { api } from '../lib/api';
import Icon from '../components/Icon';
import { Badge, ErrorBox, LoadingBlock } from '../components/UI';

const ICONS = {
  business_cloud: 'building', smart_ai: 'sparkles', track: 'pin', social_boost: 'megaphone',
  hustler_hub: 'rocket', marketplace: 'store', digital: 'code', pay: 'wallet', cloud: 'layers',
  creative: 'camera', jobs: 'briefcase', cyber: 'shield', smart_home: 'home', logistics: 'truck', academy: 'graduation',
};

export function Divisions() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/public/divisions').then((d) => setItems(d.items)).catch(setError);
  }, []);

  return (
    <PublicShell>
      <section className="section">
        <div className="container">
          <div className="eyebrow">The platform</div>
          <h1 style={{ margin: '10px 0' }}>Fifteen divisions, one ecosystem</h1>
          <p className="muted" style={{ maxWidth: 680 }}>
            Each division has its own module inside your workspace. A division marked <em>beta</em> has working
            records and screens but still needs a third-party integration; <em>planned</em> means the module is
            not built yet and nothing is simulated in its place.
          </p>
          {error && <ErrorBox error={error} />}
          {items.length === 0 && !error && <LoadingBlock />}
          <div className="grid auto mt-lg">
            {items.map((d) => (
              <Link key={d.code} to={`/divisions/${d.code}`} className="division-card">
                <div className="row between">
                  <div className="div-icon"><Icon name={ICONS[d.code] || 'layers'} size={20} /></div>
                  <Badge>{d.status}</Badge>
                </div>
                <strong>{d.name}</strong>
                <span className="small muted">{d.tagline}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

export function DivisionDetail() {
  const { code } = useParams();
  const [item, setItem] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api(`/public/divisions/${code}`).then((d) => setItem(d.item)).catch(setError);
  }, [code]);

  return (
    <PublicShell>
      <section className="section">
        <div className="container">
          {error ? <ErrorBox error={error} /> : !item ? <LoadingBlock /> : (
            <>
              <Link to="/divisions" className="small muted row"><Icon name="arrowRight" size={14} style={{ transform: 'rotate(180deg)' }} /> All divisions</Link>
              <div className="row" style={{ gap: 14, marginTop: 18 }}>
                <div className="div-icon" style={{ width: 54, height: 54 }}><Icon name={ICONS[item.code] || 'layers'} size={26} /></div>
                <div>
                  <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.4rem)' }}>{item.name}</h1>
                  <Badge>{item.status}</Badge>
                </div>
              </div>
              <p className="muted mt" style={{ maxWidth: 700 }}>{item.description}</p>
              <div className="grid three mt-lg">
                {(item.features || []).map((f) => (
                  <div key={f} className="card tight row"><Icon name="check" size={16} /><span className="small">{f}</span></div>
                ))}
              </div>
              <div className="card mt-lg">
                <h3>How it works inside ICEBACK</h3>
                <p className="small muted mt">
                  {item.code === 'smart_ai'
                    ? 'The assistant answers only through a configured provider. Without a provider key the module reports NOT CONNECTED and refuses to reply rather than inventing answers.'
                    : item.code === 'track'
                      ? 'Devices are registered with explicit consent and push positions with their own device token. There is no hidden tracking and no simulated GPS.'
                      : 'Every record you create is stored in your workspace database and visible only to members of that workspace. Plan limits are enforced on the server.'}
                </p>
                <div className="row mt">
                  <Link to="/register" className="btn btn-primary">Create a workspace</Link>
                  <Link to="/pricing" className="btn">See pricing</Link>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
