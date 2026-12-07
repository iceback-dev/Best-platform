import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DIVISIONS, statusBadge, statusLabel } from '../data/divisions';
import { IconArrow, IconBox, IconBulb, IconChart, IconCode, IconGlobe, IconShield, IconSpark, IconStore, IconUsers, IconBriefcase, IconCamera, IconHome, IconPlay, IconTruck, IconBook, IconPin, IconWallet } from '../components/Icons';

const ICONS = {
  cloud: IconBox, spark: IconSpark, pin: IconPin, camera: IconCamera, bulb: IconBulb,
  store: IconStore, code: IconCode, wallet: IconWallet, grid: IconBox, play: IconPlay,
  briefcase: IconBriefcase, shield: IconShield, home: IconHome, truck: IconTruck, book: IconBook,
};

export default function Divisions() {
  const [filter, setFilter] = useState('all');
  const list = DIVISIONS.filter((d) => filter === 'all' || d.status === filter);

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div className="breadcrumb"><Link to="/">Home</Link> / <span>Divisions</span></div>
          <span className="eyebrow">The ICEBACK ecosystem</span>
          <h1 style={{ marginTop: '0.6rem' }}>Fifteen divisions. One account.</h1>
          <p className="lead">
            Each division has its own pages, permissions and subscription entitlements, and they all
            work together inside the same workspace.
          </p>
          <div className="chip-row" style={{ marginTop: '1.2rem' }}>
            {[['all', 'All divisions'], ['live', 'Live now'], ['preview', 'In preview']].map(([key, label]) => (
              <button key={key} className={`chip${filter === key ? ' active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      <section className="section-tight">
        <div className="container">
          <div className="grid grid-3">
            {list.map((d) => {
              const Icon = ICONS[d.icon] || IconSpark;
              return (
                <Link to={`/divisions/${d.slug}`} key={d.slug} className="card card-hover card-glow division-card">
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div className="feature-icon"><Icon /></div>
                    <span className={`badge ${statusBadge(d.status)}`}>{statusLabel(d.status)}</span>
                  </div>
                  <h3>{d.name}</h3>
                  <p>{d.summary}</p>
                  <span className="link-arrow">Explore <IconArrow width="15" height="15" /></span>
                </Link>
              );
            })}
          </div>
          <div className="notice notice-info" style={{ marginTop: '1.5rem' }}>
            <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
            <span>
              “In preview” means the module is built but needs a provider, credential or hardware we
              do not pretend to have. We never show a connection as working when it is not.
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
