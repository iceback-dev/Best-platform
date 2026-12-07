import { useEffect, useState } from 'react';
import { get, post } from '../lib/api';
import { visitorId } from '../lib/visitor';

/**
 * A real sponsored placement. It only renders when the platform serves an active,
 * paid and approved campaign, and every view is recorded as an impression server-side.
 */
export default function AdSlot({ placement, compact = false }) {
  const [ad, setAd] = useState(null);

  useEffect(() => {
    let alive = true;
    get(`/ads/serve?placement=${encodeURIComponent(placement)}&visitor=${encodeURIComponent(visitorId())}`)
      .then((d) => { if (alive) setAd(d.campaign); })
      .catch(() => {});
    return () => { alive = false; };
  }, [placement]);

  if (!ad) return null;

  const click = async () => {
    try {
      const res = await post(`/ads/${ad.id}/click`, { visitor: visitorId() });
      if (res.destination) window.open(res.destination, '_blank', 'noopener,noreferrer');
    } catch { /* the ad may have just expired */ }
  };

  return (
    <div className={`ad-slot${compact ? ' compact' : ''}`}>
      {ad.creative ? <img src={ad.creative} alt="" className="ad-slot-media" /> : null}
      <div className="ad-slot-body">
        <span className="ad-label">Sponsored</span>
        <strong className="ad-headline">{ad.headline}</strong>
        {ad.description ? <span className="small muted">{ad.description}</span> : null}
        <div className="row-between" style={{ gap: '0.6rem', marginTop: 4 }}>
          {ad.advertiser ? <span className="tiny muted">by {ad.advertiser.displayName}</span> : <span />}
          {ad.destination ? <button className="btn btn-primary btn-sm" onClick={click}>Learn more</button> : null}
        </div>
      </div>
    </div>
  );
}
