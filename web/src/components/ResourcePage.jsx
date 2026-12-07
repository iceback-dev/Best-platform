import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { Badge, Empty, ErrorBox, LoadingBlock, Modal, PageHead } from './UI';
import Icon from './Icon';
import { FormFields, buildPayload, emptyValues, valuesFromRow } from './FormFields';

export default function ResourcePage({
  title,
  subtitle,
  endpoint,
  columns,
  fields,
  searchPlaceholder = 'Search…',
  searchable = true,
  filters = [],
  createLabel = 'New record',
  emptyIcon = 'layers',
  emptyTitle = 'Nothing here yet',
  emptyText,
  defaults = {},
  rowActions,
  headerActions,
  formTitle,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  onChanged,
  refreshToken,
  children,
}) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [filterState, setFilterState] = useState({});
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [values, setValues] = useState(() => emptyValues(fields, defaults));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      for (const [key, value] of Object.entries(filterState)) if (value) params.set(key, value);
      const data = await api(`${endpoint}?${params.toString()}`);
      setItems(data.items || []);
      setTotal(data.total ?? (data.items || []).length);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [endpoint, query, filterState]);

  useEffect(() => {
    const timer = setTimeout(load, query ? 280 : 0);
    return () => clearTimeout(timer);
  }, [load, query, tick, refreshToken]);

  const startCreate = () => {
    setEditing(null);
    setValues(emptyValues(fields, defaults));
    setFormError(null);
    setOpen(true);
  };

  const startEdit = (row) => {
    setEditing(row);
    setValues(valuesFromRow(fields, row));
    setFormError(null);
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload = buildPayload(fields, values);
      if (editing) await api(`${endpoint}/${editing.id}`, { method: 'PATCH', body: payload });
      else await api(endpoint, { method: 'POST', body: payload });
      setOpen(false);
      setTick((t) => t + 1);
      onChanged?.();
      toast.success(editing ? 'Changes saved.' : 'Record created.');
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete this ${title.toLowerCase().replace(/s$/, '')}? This cannot be undone.`)) return;
    try {
      await api(`${endpoint}/${row.id}`, { method: 'DELETE' });
      setTick((t) => t + 1);
      onChanged?.();
      toast.success('Deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const hasFilters = filters.length > 0;
  const formFields = useMemo(() => fields, [fields]);

  return (
    <div>
      <PageHead
        title={title}
        subtitle={subtitle}
        actions={(
          <>
            {headerActions}
            {canCreate && (
              <button className="btn btn-primary" onClick={startCreate}>
                <Icon name="plus" size={16} /> {createLabel}
              </button>
            )}
          </>
        )}
      />

      {(searchable || hasFilters) && (
        <div className="row wrap mb" style={{ gap: 10 }}>
          {searchable && (
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <input
                className="input"
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={searchPlaceholder}
              />
            </div>
          )}
          {filters.map((filter) => (
            <select
              key={filter.name}
              className="select"
              style={{ width: 180 }}
              value={filterState[filter.name] || ''}
              onChange={(e) => setFilterState((s) => ({ ...s, [filter.name]: e.target.value }))}
              aria-label={filter.label}
            >
              <option value="">{filter.label}: all</option>
              {filter.options.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          ))}
          <span className="muted small">{total} record{total === 1 ? '' : 's'}</span>
        </div>
      )}

      {error ? (
        <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />
      ) : loading ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <div className="card">
          <Empty
            icon={emptyIcon}
            title={query || Object.values(filterState).some(Boolean) ? 'No matching records' : emptyTitle}
            text={query || Object.values(filterState).some(Boolean) ? 'Try a different search or filter.' : emptyText}
            action={canCreate && !query ? <button className="btn btn-primary btn-sm" onClick={startCreate}><Icon name="plus" size={14} /> {createLabel}</button> : null}
          />
        </div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className={col.align === 'right' ? 'right' : ''}>{col.label}</th>
                  ))}
                  {(canEdit || canDelete || rowActions) && <th className="right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    {columns.map((col) => (
                      <td key={col.key} className={col.align === 'right' ? 'num' : ''}>
                        {col.render ? col.render(row) : row[col.key] ?? '—'}
                      </td>
                    ))}
                    {(canEdit || canDelete || rowActions) && (
                      <td>
                        <div className="actions">
                          {rowActions?.(row, { reload: () => setTick((t) => t + 1) })}
                          {canEdit && (
                            <button className="btn btn-sm" onClick={() => startEdit(row)} aria-label="Edit">
                              <Icon name="edit" size={14} />
                            </button>
                          )}
                          {canDelete && (
                            <button className="btn btn-sm btn-danger" onClick={() => remove(row)} aria-label="Delete">
                              <Icon name="trash" size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {children}

      <Modal
        open={open}
        title={editing ? `Edit ${formTitle || title.replace(/s$/, '')}` : createLabel}
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="resource-form" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
            </button>
          </>
        )}
      >
        <form id="resource-form" onSubmit={save}>
          {formError && <div className="alert error mb">{formError.message}</div>}
          <FormFields
            fields={formFields}
            values={values}
            onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))}
          />
        </form>
      </Modal>
    </div>
  );
}

export function StatusCell({ status }) {
  return <Badge>{status}</Badge>;
}
