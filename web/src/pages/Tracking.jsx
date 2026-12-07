import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { dateTime, relative } from '../lib/format';
import { Badge, CopyButton, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead } from '../components/UI';
import Icon from '../components/Icon';

export default function Tracking() {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [devices, setDevices] = useState(null);
  const [geofences, setGeofences] = useState([]);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ label: '', kind: 'phone', identifier: '', consent: false });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [share, setShare] = useState(null);
  const [geoOpen, setGeoOpen] = useState(false);
  const [geoForm, setGeoForm] = useState({ name: '', lat: '', lng: '', radius_m: 200 });

  useEffect(() => {
    api('/tracking/status').then(setStatus).catch(() => {});
    api('/tracking/devices').then((d) => setDevices(d.items)).catch(setError);
    api('/tracking/geofences').then((d) => setGeofences(d.items)).catch(() => {});
  }, [tick]);

  const register = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/tracking/devices', { method: 'POST', body: form });
      setOpen(false);
      setForm({ label: '', kind: 'phone', identifier: '', consent: false });
      setTick((t) => t + 1);
      toast.success('Device registered.');
    } catch (err) { setFormError(err); } finally { setBusy(false); }
  };

  const openDevice = async (device) => {
    try {
      setShare(null);
      setDetail(await api(`/tracking/devices/${device.id}/locations`));
    } catch (err) { toast.error(err.message); }
  };

  const createShare = async () => {
    try {
      const res = await api(`/tracking/devices/${detail.device.id}/share`, { method: 'POST', body: { hours: 24 } });
      setShare(res);
    } catch (err) { toast.error(err.message); }
  };

  const removeDevice = async (device) => {
    if (!window.confirm('Delete this device and its location history?')) return;
    try {
      await api(`/tracking/devices/${device.id}`, { method: 'DELETE' });
      setTick((t) => t + 1);
      toast.success('Device deleted.');
    } catch (err) { toast.error(err.message); }
  };

  const addFence = async (e) => {
    e.preventDefault();
    try {
      await api('/tracking/geofences', { method: 'POST', body: geoForm });
      setGeoOpen(false);
      setGeoForm({ name: '', lat: '', lng: '', radius_m: 200 });
      setTick((t) => t + 1);
      toast.success('Geofence saved.');
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead
        title="ICEBACK Track"
        subtitle="Consent-based tracking. Devices report their own positions — nothing is simulated."
        actions={<button className="btn btn-primary" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> Register device</button>}
      />

      {status && (
        <div className={`alert ${status.provider_status === 'NOT_CONNECTED' ? 'warn' : 'info'} mb`}>
          <Icon name="pin" size={18} />
          <div className="small">
            <strong>GPS provider: {status.provider_status.replace(/_/g, ' ').toLowerCase()}</strong>
            <div>{status.note}</div>
            <div className="tiny muted mt">Map tiles: {status.maps_status.replace(/_/g, ' ').toLowerCase()}</div>
          </div>
        </div>
      )}

      {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} /> : !devices ? <LoadingBlock /> : devices.length === 0 ? (
        <div className="card">
          <Empty
            icon="pin"
            title="No devices registered"
            text="Register a phone, vehicle, asset or package with the owner's consent. You receive a device token that the hardware or app uses to push positions."
            action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Register device</button>}
          />
        </div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Device</th><th>Type</th><th>Status</th><th>Last position</th><th>Last seen</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.id}>
                    <td><strong className="small">{d.label}</strong><div className="tiny muted">{d.identifier || '—'}</div></td>
                    <td><Badge>{d.kind}</Badge></td>
                    <td><Badge>{d.status}</Badge></td>
                    <td className="small muted">{d.last_lat ? `${Number(d.last_lat).toFixed(4)}, ${Number(d.last_lng).toFixed(4)}` : 'never'}</td>
                    <td className="small muted">{d.last_seen ? relative(d.last_seen) : '—'}</td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={() => openDevice(d)}>Open</button>
                        <button className="btn btn-sm btn-danger" onClick={() => removeDevice(d)} aria-label="Delete"><Icon name="trash" size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card mt-lg">
        <div className="card-title">
          <h3>Geofences</h3>
          <button className="btn btn-sm" onClick={() => setGeoOpen(true)}><Icon name="plus" size={14} /> Add geofence</button>
        </div>
        {geofences.length === 0 ? (
          <p className="small muted">No geofences yet. Geofences are saved shapes you can compare device positions against.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Centre</th><th className="right">Radius</th><th /></tr></thead>
              <tbody>
                {geofences.map((g) => (
                  <tr key={g.id}>
                    <td>{g.name}</td>
                    <td className="small muted">{Number(g.lat).toFixed(4)}, {Number(g.lng).toFixed(4)}</td>
                    <td className="num">{g.radius_m} m</td>
                    <td className="right">
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={async () => {
                          if (!window.confirm('Delete this geofence?')) return;
                          await api(`/tracking/geofences/${g.id}`, { method: 'DELETE' }).catch(() => {});
                          setTick((t) => t + 1);
                        }}
                        aria-label="Delete geofence"
                      ><Icon name="trash" size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={open}
        title="Register a device"
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="device-form" disabled={busy}>{busy ? 'Saving…' : 'Register'}</button>
          </>
        )}
      >
        <form id="device-form" onSubmit={register} className="col">
          {formError && <div className="alert error">{formError.message}</div>}
          <Field label="Device label *"><input className="input" required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Delivery van 1" /></Field>
          <Field label="Type">
            <select className="select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="phone">Phone</option>
              <option value="vehicle">Vehicle</option>
              <option value="asset">Equipment / asset</option>
              <option value="package">Package</option>
            </select>
          </Field>
          <Field label="Identifier" hint="Plate number, IMEI or internal asset code."><input className="input" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} /></Field>
          <label className="checkbox">
            <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            I confirm the owner of this device or asset has given consent to be tracked.
          </label>
          <p className="tiny muted">Without consent the server refuses to register the device. Hidden tracking is not supported.</p>
        </form>
      </Modal>

      <Modal open={!!detail} wide title={detail ? detail.device.label : ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <div className="kv">
              <dt>Device token</dt><dd className="row wrap" style={{ gap: 8 }}><code className="tiny">{detail.device.device_token}</code><CopyButton value={detail.device.device_token} label="Copy token" /></dd>
              <dt>Push endpoint</dt><dd><code className="tiny">POST /api/tracking/ingest/{detail.device.device_token}</code></dd>
              <dt>Body</dt><dd><code className="tiny">{'{"lat": -17.8292, "lng": 31.0522, "speed": 42}'}</code></dd>
              <dt>Positions</dt><dd>{detail.items.length} recorded</dd>
            </div>
            <div className="row wrap mt">
              <button className="btn btn-sm" onClick={createShare}><Icon name="share" size={14} /> Create 24h share link</button>
              {share && <CopyButton value={`${window.location.origin}${share.path}`} label="Copy share link" />}
            </div>
            {share && <p className="tiny muted mt">Anyone with that link can see this device's latest position until it expires.</p>}
            <div className="table-wrap mt">
              <table className="table">
                <thead><tr><th>Recorded</th><th className="right">Latitude</th><th className="right">Longitude</th><th className="right">Speed</th></tr></thead>
                <tbody>
                  {detail.items.length === 0 && <tr><td colSpan={4} className="muted small">No positions received yet. Send one with the endpoint above.</td></tr>}
                  {detail.items.map((l) => (
                    <tr key={l.id}>
                      <td className="small">{dateTime(l.recorded_at)}</td>
                      <td className="num">{Number(l.lat).toFixed(5)}</td>
                      <td className="num">{Number(l.lng).toFixed(5)}</td>
                      <td className="num">{l.speed ? `${Number(l.speed)} km/h` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={geoOpen}
        title="Add geofence"
        onClose={() => setGeoOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" onClick={() => setGeoOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="geo-form">Save</button>
          </>
        )}
      >
        <form id="geo-form" onSubmit={addFence} className="form-grid">
          <Field label="Name *" className="full"><input className="input" required value={geoForm.name} onChange={(e) => setGeoForm({ ...geoForm, name: e.target.value })} /></Field>
          <Field label="Latitude *"><input className="input" type="number" step="0.000001" required value={geoForm.lat} onChange={(e) => setGeoForm({ ...geoForm, lat: e.target.value })} /></Field>
          <Field label="Longitude *"><input className="input" type="number" step="0.000001" required value={geoForm.lng} onChange={(e) => setGeoForm({ ...geoForm, lng: e.target.value })} /></Field>
          <Field label="Radius (metres)"><input className="input" type="number" min="20" value={geoForm.radius_m} onChange={(e) => setGeoForm({ ...geoForm, radius_m: e.target.value })} /></Field>
        </form>
      </Modal>
    </div>
  );
}
