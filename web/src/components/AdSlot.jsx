import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import Icon from './Icon';
import { useToast } from '../lib/toast';

export default function AdSlot({ placement = 'home', compact = false }) {
  const [ads, setAds] = useState([]);
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;
    api(`/ads/serve?placement=${placement}`)
      .then((data) => {
        if (cancelled) return;
        setAds(data.items || []);
        for (const ad of data.items || []) {
          api(`/ads/track/${ad.id}/impression`, { method: 'POST' }).catch(() => {});
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [placement]);

  if (ads.length === 0) return null;

  const click = async (ad) => {
    try {
      const res = await api(`/ads/track/${ad.id}/click`, { method: 'POST' });
      const url = res.destination_url || ad.destination_url;
      if (url) {
        if (url.startsWith('/')) window.location.assign(url);
        else window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        toast.push('This advertiser did not set a destination link.');
      }
    } catch {
      toast.error('This advertisement is no longer available.');
    }
  };

  return (
    <div className={`grid ${compact ? 'two' : 'auto'}`}>
      {ads.map((ad) => (
        <button
          key={ad.id}
          onClick={() => click(ad)}
          className="ad-card"
          style={{ textAlign: 'left', cursor: 'pointer', padding: 0 }}
          aria-label={`Sponsored: ${ad.headline}`}
        >
          <span className="ad-label">Sponsored</span>
          {ad.image_url && <img src={ad.image_url} alt="" />}
          <div style={{ padding: 14 }}>
            <strong style={{ display: 'block', fontSize: '0.95rem' }}>{ad.headline}</strong>
            {ad.body && <p className="small muted" style={{ marginTop: 4 }}>{ad.body}</p>}
            <span className="tiny muted">by @{ad.advertiser_username}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

export function AdSlotInline({ placement = 'feed' }) {
  const [ads, setAds] = useState([]);
  useEffect(() => {
    api(`/ads/serve?placement=${placement}`)
      .then((data) => {
        setAds(data.items || []);
        for (const ad of data.items || []) api(`/ads/track/${ad.id}/impression`, { method: 'POST' }).catch(() => {});
      })
      .catch(() => {});
  }, [placement]);

  if (!ads.length) return null;
  const ad = ads[0];
  return (
    <a href={ad.destination_url || '#'} target="_blank" rel="noreferrer" className="ad-card" onClick={() => api(`/ads/track/${ad.id}/click`, { method: 'POST' }).catch(() => {})}>
      <span className="ad-label">Sponsored</span>
      {ad.image_url && <img src={ad.image_url} alt="" />}
      <div style={{ padding: 14 }}>
        <strong style={{ display: 'block' }}>{ad.headline}</strong>
        {ad.body && <p className="small muted">{ad.body}</p>}
        <span className="tiny muted row" style={{ marginTop: 6 }}><Icon name="external" size={12} /> Advertisement</span>
      </div>
    </a>
  );
}
