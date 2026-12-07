import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post, del, dateLabel } from '../../lib/api';
import { useToast, Spinner } from '../../lib/ui';
import { ImageInput } from '../../components/SocialBits';
import { IconPlus, IconTrash, IconSpark, IconCheck, IconImage } from '../../components/Icons';

const TEMPLATES = [
  ['bold', 'Bold gradient'], ['split', 'Split panel'], ['minimal', 'Clean minimal'], ['event', 'Event frame'],
];
const GOALS = [['sale', 'Sale / offer'], ['launch', 'New product launch'], ['event', 'Event'], ['hiring', 'Hiring'], ['service', 'Service'], ['product', 'Product']];
const LANGUAGES = [['en', 'English'], ['sn', 'Shona'], ['nd', 'Ndebele']];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 5) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let line = '';
  let lines = 0;
  let cursor = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
      lines += 1;
      if (lines >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
  return cursor + lineHeight;
}

function drawPoster(canvas, d, logo) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const brand = d.brandColor || '#3b7bff';
  const accent = d.accentColor || '#a855f7';
  const headlineSize = d.headline.length > 55 ? 52 : d.headline.length > 34 ? 66 : 84;

  if (d.template === 'split') {
    ctx.fillStyle = brand;
    ctx.fillRect(0, 0, W, H * 0.58);
    ctx.fillStyle = accent;
    ctx.fillRect(0, H * 0.58, W, H * 0.42);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${headlineSize}px system-ui, sans-serif`;
    wrapText(ctx, d.headline, 80, 190, W - 160, headlineSize * 1.08, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 30px system-ui, sans-serif';
    ctx.fillText(String(d.contact || '').slice(0, 48), 80, H * 0.52);
    ctx.fillStyle = '#0b1220';
    ctx.font = '500 36px system-ui, sans-serif';
    wrapText(ctx, d.subtext, 80, H * 0.68, W - 160, 48, 3);
    if (d.cta) {
      ctx.fillStyle = '#0b1220';
      roundRect(ctx, 80, H - 150, Math.max(260, ctx.measureText(d.cta).width + 90), 78, 39);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.fillText(d.cta, 125, H - 100);
    }
  } else if (d.template === 'minimal') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = brand;
    ctx.fillRect(0, 0, 26, H);
    ctx.fillStyle = '#0b1220';
    ctx.font = `800 ${headlineSize}px system-ui, sans-serif`;
    wrapText(ctx, d.headline, 96, 200, W - 192, headlineSize * 1.08, 4);
    ctx.fillStyle = accent;
    ctx.fillRect(96, 560, 120, 8);
    ctx.fillStyle = '#3a4356';
    ctx.font = '500 36px system-ui, sans-serif';
    wrapText(ctx, d.subtext, 96, 630, W - 192, 48, 3);
    if (d.cta) {
      ctx.fillStyle = brand;
      roundRect(ctx, 96, H - 190, Math.max(260, ctx.measureText(d.cta).width + 90), 80, 40);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 32px system-ui, sans-serif';
      ctx.fillText(d.cta, 142, H - 139);
    }
    ctx.fillStyle = '#6b7488';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText(String(d.contact || '').slice(0, 52), 96, H - 60);
  } else if (d.template === 'event') {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(34, 34, W - 68, H - 68);
    ctx.fillStyle = accent;
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('YOU ARE INVITED', 90, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${headlineSize}px system-ui, sans-serif`;
    wrapText(ctx, d.headline, 90, 260, W - 180, headlineSize * 1.06, 4);
    ctx.fillStyle = '#b9c4da';
    ctx.font = '500 36px system-ui, sans-serif';
    wrapText(ctx, d.subtext, 90, 620, W - 180, 48, 3);
    if (d.cta) {
      ctx.fillStyle = accent;
      roundRect(ctx, 90, H - 190, Math.max(260, ctx.measureText(d.cta).width + 90), 80, 40);
      ctx.fill();
      ctx.fillStyle = '#0b1220';
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.fillText(d.cta, 136, H - 139);
    }
    ctx.fillStyle = '#8fa0bd';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText(String(d.contact || '').slice(0, 52), 90, H - 60);
  } else {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, brand);
    grad.addColorStop(1, accent);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(W - 90, 90, 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${headlineSize}px system-ui, sans-serif`;
    wrapText(ctx, d.headline, 80, 230, W - 160, headlineSize * 1.08, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '500 36px system-ui, sans-serif';
    wrapText(ctx, d.subtext, 80, 640, W - 160, 48, 3);
    if (d.cta) {
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, 80, H - 190, Math.max(260, ctx.measureText(d.cta).width + 90), 80, 40);
      ctx.fill();
      ctx.fillStyle = brand;
      ctx.font = '800 32px system-ui, sans-serif';
      ctx.fillText(d.cta, 126, H - 139);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.fillText(String(d.contact || '').slice(0, 52), 80, H - 60);
  }

  if (logo) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundRect(ctx, W - 190, 60, 130, 130, 22);
    ctx.fill();
    ctx.beginPath();
    roundRect(ctx, W - 182, 68, 114, 114, 16);
    ctx.clip();
    ctx.drawImage(logo, W - 182, 68, 114, 114);
    ctx.restore();
  }
}

export default function CreativeStudio() {
  const { ok, err } = useToast();
  const canvasRef = useRef(null);
  const logoRef = useRef(null);
  const [designs, setDesigns] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [design, setDesign] = useState({
    title: 'New campaign', template: 'bold', headline: 'Your headline here',
    subtext: 'Tell customers what makes you different.', cta: 'Shop now',
    contact: '+263 78 837 7887', brandColor: '#3b7bff', accentColor: '#a855f7', logo: null,
  });
  const [business, setBusiness] = useState('');
  const [goal, setGoal] = useState('sale');
  const [language, setLanguage] = useState('en');
  const [suggestions, setSuggestions] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setDesigns(await get('/creative')); } catch (e) { err(e.message); }
  }, [err]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let cancelled = false;
    if (design.logo) {
      const img = new Image();
      img.onload = () => { if (!cancelled) { logoRef.current = img; drawPoster(canvas, design, img); } };
      img.onerror = () => { if (!cancelled) drawPoster(canvas, design, null); };
      img.src = design.logo;
    } else {
      drawPoster(canvas, design, null);
    }
    return () => { cancelled = true; };
  }, [design]);

  const set = (key, value) => setDesign((d) => ({ ...d, [key]: value }));

  const suggest = async () => {
    setBusy('suggest');
    try {
      const res = await post('/creative/suggest', { business: business || design.title, goal, language });
      setSuggestions(res);
      ok('Copy suggestions ready.');
    } catch (e) { err(e.message); } finally { setBusy(''); }
  };

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${(design.title || 'iceback-poster').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const save = async (status) => {
    setBusy('save');
    try {
      const res = await post('/creative', { ...design, id: savedId, status });
      setSavedId(res.design.id);
      await load();
      ok(status === 'final' ? 'Design saved as final.' : 'Draft saved.');
    } catch (e) { err(e.message); } finally { setBusy(''); }
  };

  const loadDesign = (d) => {
    setSavedId(d.id);
    setDesign({
      title: d.title, template: d.template, headline: d.headline, subtext: d.subtext, cta: d.cta,
      contact: d.contact, brandColor: d.brandColor, accentColor: d.accentColor, logo: d.logo,
    });
    ok(`Loaded “${d.title}”.`);
  };

  const removeDesign = async (id) => {
    if (!window.confirm('Delete this saved design?')) return;
    try {
      await del(`/creative/${id}`);
      if (savedId === id) setSavedId(null);
      await load();
      ok('Design deleted.');
    } catch (e) { err(e.message); }
  };

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">ICEBACK Creative</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Ad studio</h1>
          <p className="small muted">Design posters with your logo and brand colours, then download or save them.</p>
        </div>
        <div className="row-wrap">
          <button className="btn btn-ghost btn-sm" onClick={download}><IconImage width="15" height="15" /> Download PNG</button>
          <button className="btn btn-primary btn-sm" onClick={() => save('final')} disabled={busy === 'save'}><IconCheck width="15" height="15" /> Save design</button>
        </div>
      </div>

      <div className="grid split-equal" style={{ alignItems: 'start' }}>
        <div className="card" style={{ position: 'sticky', top: 12 }}>
          <canvas ref={canvasRef} width={1080} height={1080} className="poster-canvas" aria-label="Poster preview" />
          <div className="row-between" style={{ marginTop: '0.6rem' }}>
            <span className="tiny muted">1080 × 1080 · PNG download</span>
            <button className="btn btn-ghost btn-sm" onClick={() => save('draft')} disabled={busy === 'save'}>Save draft</button>
          </div>
        </div>

        <div className="stack">
          <div className="card stack">
            <strong className="small">Design</strong>
            <div className="grid grid-2" style={{ gap: '0.6rem' }}>
              <label className="field"><span className="label">Template</span>
                <select className="select" value={design.template} onChange={(e) => set('template', e.target.value)}>
                  {TEMPLATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="field"><span className="label">Project name</span>
                <input className="input" value={design.title} onChange={(e) => set('title', e.target.value)} maxLength={120} />
              </label>
            </div>
            <label className="field"><span className="label">Headline</span>
              <input className="input" value={design.headline} onChange={(e) => set('headline', e.target.value)} maxLength={120} />
            </label>
            <label className="field"><span className="label">Supporting text</span>
              <textarea className="textarea" rows={2} value={design.subtext} onChange={(e) => set('subtext', e.target.value)} maxLength={200} />
            </label>
            <div className="grid grid-2" style={{ gap: '0.6rem' }}>
              <label className="field"><span className="label">Call to action</span>
                <input className="input" value={design.cta} onChange={(e) => set('cta', e.target.value)} maxLength={40} />
              </label>
              <label className="field"><span className="label">Contact line</span>
                <input className="input" value={design.contact} onChange={(e) => set('contact', e.target.value)} maxLength={160} />
              </label>
            </div>
            <div className="grid grid-2" style={{ gap: '0.6rem' }}>
              <label className="field"><span className="label">Brand colour</span>
                <input className="input" type="color" value={design.brandColor} onChange={(e) => set('brandColor', e.target.value)} style={{ height: 42, padding: 4 }} />
              </label>
              <label className="field"><span className="label">Accent colour</span>
                <input className="input" type="color" value={design.accentColor} onChange={(e) => set('accentColor', e.target.value)} style={{ height: 42, padding: 4 }} />
              </label>
            </div>
            <ImageInput label="Business logo (optional)" value={design.logo} onChange={(v) => set('logo', v)} />
          </div>

          <div className="card stack">
            <div className="row" style={{ gap: '0.4rem' }}><IconSpark width="16" height="16" /><strong className="small">Copy assistant</strong></div>
            <div className="grid grid-3" style={{ gap: '0.5rem' }}>
              <label className="field"><span className="label">Business</span>
                <input className="input" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Chiedza Traders" maxLength={60} />
              </label>
              <label className="field"><span className="label">Goal</span>
                <select className="select" value={goal} onChange={(e) => setGoal(e.target.value)}>
                  {GOALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="field"><span className="label">Language</span>
                <select className="select" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={suggest} disabled={busy === 'suggest'}>
              <IconSpark width="14" height="14" /> {busy === 'suggest' ? 'Writing…' : 'Suggest headline & caption'}
            </button>
            {suggestions ? (
              <div className="stack" style={{ gap: '0.45rem' }}>
                {suggestions.headlines.map((h) => (
                  <button key={h} className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => { set('headline', h); set('cta', suggestions.cta); }}>
                    {h}
                  </button>
                ))}
                <p className="small muted">{suggestions.caption}</p>
                <span className="tiny muted">{suggestions.note}</span>
              </div>
            ) : null}
          </div>

          <div className="card">
            <strong className="small">Saved designs</strong>
            {designs === null ? <Spinner label="Loading designs" /> : designs.length ? (
              <div className="stack" style={{ gap: '0.5rem', marginTop: '0.6rem' }}>
                {designs.map((d) => (
                  <div key={d.id} className="row-between" style={{ gap: '0.5rem' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="small" style={{ fontWeight: 600 }}>{d.title}</div>
                      <div className="tiny muted">{d.template} · updated {dateLabel(d.updatedAt)}</div>
                    </div>
                    <div className="row" style={{ gap: '0.3rem' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => loadDesign(d)}>Open</button>
                      <button className="btn btn-ghost btn-icon" onClick={() => removeDesign(d.id)} aria-label="Delete design"><IconTrash width="14" height="14" /></button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="small muted" style={{ marginTop: '0.5rem' }}>No saved designs yet. Save a draft to keep working later.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
