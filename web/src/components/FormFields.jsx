import { Field } from './UI.jsx';
import { toDateInput, toDateTimeInput } from '../lib/format.js';

export function fieldValue(field, raw) {
  if (raw === undefined || raw === null) return field.type === 'checkbox' ? false : '';
  if (field.type === 'date') return toDateInput(raw);
  if (field.type === 'datetime') return toDateTimeInput(raw);
  return raw;
}

export function FormFields({ fields, values, onChange, errors = {}, columns = 2 }) {
  return (
    <div className="form-grid" style={columns === 1 ? { gridTemplateColumns: '1fr' } : undefined}>
      {fields.map((field) => {
        if (field.type === 'custom') {
          return (
            <Field key={field.name} label={field.label} hint={field.hint} error={errors[field.name]} className={field.full !== false ? 'full' : ''}>
              {field.render(values, (v) => onChange(field.name, v))}
            </Field>
          );
        }
        const common = {
          id: field.name,
          name: field.name,
          className: field.type === 'textarea' ? 'textarea' : field.type === 'select' ? 'select' : 'input',
          value: values[field.name] ?? '',
          onChange: (e) => onChange(field.name, field.type === 'checkbox' ? e.target.checked : e.target.value),
          placeholder: field.placeholder,
          required: field.required,
          disabled: field.disabled,
        };
        return (
          <Field
            key={field.name}
            label={field.label + (field.required ? ' *' : '')}
            hint={field.hint}
            error={errors[field.name]}
            className={field.full ? 'full' : ''}
          >
            {field.type === 'textarea' ? (
              <textarea {...common} rows={field.rows || 4} />
            ) : field.type === 'select' ? (
              <select {...common}>
                <option value="">{field.placeholder || 'Select…'}</option>
                {(field.options || []).map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            ) : field.type === 'checkbox' ? (
              <label className="checkbox">
                <input type="checkbox" checked={!!values[field.name]} onChange={(e) => onChange(field.name, e.target.checked)} />
                {field.checkboxLabel || field.label}
              </label>
            ) : (
              <input {...common} type={field.type || 'text'} step={field.step} min={field.min} max={field.max} />
            )}
          </Field>
        );
      })}
    </div>
  );
}

export function emptyValues(fields, defaults = {}) {
  const out = { ...defaults };
  for (const f of fields) {
    if (out[f.name] !== undefined) continue;
    out[f.name] = f.type === 'checkbox' ? false : f.default !== undefined ? f.default : '';
  }
  return out;
}

export function valuesFromRow(fields, row) {
  const out = {};
  for (const f of fields) {
    out[f.name] = fieldValue(f, row?.[f.name]);
  }
  return out;
}

export function buildPayload(fields, values) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'custom' || f.readOnly) continue;
    let v = values[f.name];
    if (v === '' || v === undefined) {
      if (f.optionalEmpty) out[f.name] = null;
      continue;
    }
    out[f.name] = v;
  }
  return out;
}
