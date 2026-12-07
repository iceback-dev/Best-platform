import { useRef, useState } from 'react';
import { upload } from '../lib/api';
import Icon from './Icon';
import { useToast } from '../lib/toast';

export default function Uploader({
  value, onChange, visibility = 'public', accept = 'image/*', label = 'Upload image',
  hint, preview = true, compact = false,
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const pick = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const result = await upload(file, visibility);
      onChange(result.url);
      toast.success('Uploaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const isImage = value && /\.(png|jpe?g|webp|gif|svg)$/i.test(value);

  return (
    <div className="col" style={{ gap: 8 }}>
      <div className="row wrap">
        <button type="button" className={`btn ${compact ? 'btn-sm' : ''}`} onClick={() => inputRef.current?.click()} disabled={busy}>
          <Icon name="upload" size={14} /> {busy ? 'Uploading…' : label}
        </button>
        {value && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange('')}>
            Remove
          </button>
        )}
        <input ref={inputRef} type="file" accept={accept} onChange={pick} style={{ display: 'none' }} />
      </div>
      {preview && isImage && (
        <img src={value} alt="Upload preview" style={{ maxWidth: 220, borderRadius: 10, border: '1px solid var(--line)' }} />
      )}
      {value && !isImage && (
        <a className="small link row" href={value} target="_blank" rel="noreferrer"><Icon name="file" size={14} /> View uploaded file</a>
      )}
      {hint && <span className="tiny muted">{hint}</span>}
    </div>
  );
}
