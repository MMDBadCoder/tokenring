import { useState } from 'react';
import { request } from '../lib/api';
import { useResource } from '../lib/useResource';
import { PageHeader } from '../components/PageHeader';

const blank = {
  name: '',
  description: '',
  enabled: true,
  models: [''],
  cooldown: 300,
  threshold: 1,
};
type Route = typeof blank;
type Data = {
  routes: Route[];
  suggestions: string[];
  health: { alias: string; model: string; source: string; until_ms: number }[];
};
const endpoint = '/api/model-routes';

export function VirtualModels() {
  const { data, error, reload } = useResource(() => request<Data>(endpoint), [], { pollMs: 5000 });
  const [draft, set] = useState<Route | null>(null);
  const [message, warn] = useState('');
  const [busy, lock] = useState(false);
  const [editing, edit] = useState(false);
  function open(r?: Route) {
    edit(!!r);
    set(r ?? blank);
    warn('');
  }
  async function save(remove?: string) {
    if (remove && !confirm('Delete virtual model ' + remove + '?')) return;
    if (!remove && !editing && data?.routes.some((r) => r.name === draft?.name.trim())) {
      warn('Choose a unique name.');
      return;
    }
    lock(true);
    try {
      await request(
        endpoint + (remove ? '?name=' + encodeURIComponent(remove) : ''),
        remove ? { method: 'DELETE' } : { method: 'PUT', body: JSON.stringify(draft) },
      );
      set(null);
      warn('');
      await reload();
    } catch (e) {
      warn(String(e));
    } finally {
      lock(false);
    }
  }
  function move(i: number, j: number) {
    if (!draft || i < 0 || j < 0 || j >= draft.models.length) return;
    const models = [...draft.models];
    models.splice(j, 0, ...models.splice(i, 1));
    set({ ...draft, models });
  }
  return (
    <>
      <PageHeader
        title="Virtual models"
        subtitle="Try models in priority order on the caller’s provider."
        actions={
          <button className="btn btn-primary" disabled={!!draft} onClick={() => open()}>
            New virtual model
          </button>
        }
      />
      <div className="page grid" style={{ maxWidth: 960 }}>
        {(message || error) && <p role="alert">{message || error}</p>}
        {draft && (
          <form
            className="card card-pad grid"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="grid grid-form">
              <label>
                Virtual model ID
                <input
                  className="input"
                  required
                  readOnly={editing}
                  value={draft.name}
                  onChange={(e) => set({ ...draft, name: e.target.value })}
                />
              </label>
              <label>
                Description
                <input
                  className="input"
                  value={draft.description}
                  onChange={(e) => set({ ...draft, description: e.target.value })}
                />
              </label>
              <label>
                Cooldown in seconds
                <input
                  className="input"
                  type="number"
                  required
                  min={1}
                  max={86400}
                  value={draft.cooldown}
                  onChange={(e) => set({ ...draft, cooldown: +e.target.value })}
                />
              </label>
              <label>
                Failures before cooldown
                <input
                  className="input"
                  required
                  type="number"
                  min={1}
                  max={20}
                  value={draft.threshold}
                  onChange={(e) => set({ ...draft, threshold: +e.target.value })}
                />
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => set({ ...draft, enabled: e.target.checked })}
              />{' '}
              Enabled
            </label>
            <b>Upstream models · first choice at the top</b>
            <datalist id="known">
              {data?.suggestions
                .filter((s) => !data.routes.some((r) => r.name === s))
                .map((s) => (
                  <option key={s}>{s}</option>
                ))}
            </datalist>
            {draft.models.map((m, i) => (
              <div
                key={i}
                style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('index', String(i))}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  move(parseInt(e.dataTransfer.getData('index')) || 0, i);
                }}
              >
                {i + 1}
                <input
                  required
                  className="input"
                  list="known"
                  aria-label={'Model ' + (i + 1)}
                  placeholder="Select or enter model ID"
                  value={m}
                  onChange={(e) =>
                    set({
                      ...draft,
                      models: draft.models.map((v, k) => (k === i ? e.target.value : v)),
                    })
                  }
                />
                <button
                  type="button"
                  className="btn"
                  aria-label="Move up"
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Move down"
                  disabled={i === draft.models.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Remove"
                  disabled={draft.models.length === 1}
                  onClick={() => set({ ...draft, models: draft.models.filter((_, k) => k !== i) })}
                >
                  ×
                </button>
              </div>
            ))}
            <div>
              <button
                type="button"
                className="btn"
                disabled={draft.models.length >= 16}
                onClick={() => set({ ...draft, models: [...draft.models, ''] })}
              >
                + Add model
              </button>
            </div>
            <div>
              <button className="btn btn-primary" disabled={busy}>
                Save model
              </button>{' '}
              <button type="button" className="btn" onClick={() => set(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
        {!draft && data?.routes.length === 0 && (
          <div className="card card-pad">
            Create a virtual model to give clients one model ID with automatic fallback.
          </div>
        )}
        {data?.routes.map((r) => (
          <section className="card card-pad grid" key={r.name}>
            <strong>
              {r.name} · {r.enabled ? 'Enabled' : 'Disabled'}
            </strong>
            {r.description}
            <div>{r.models.join(' → ')}</div>
            <div className="muted">
              {r.cooldown}s cooldown after {r.threshold} failed request(s)
            </div>
            {data.health
              .filter((h) => h.alias === r.name && r.models.includes(h.model))
              .map((h) => (
                <div key={h.model + h.source}>
                  ⚠ {h.model} on {h.source} paused until {new Date(h.until_ms).toLocaleTimeString()}
                </div>
              ))}
            {!draft && (
              <div>
                <button className="btn" onClick={() => open(r)}>
                  Edit
                </button>{' '}
                <button className="btn" disabled={busy} onClick={() => void save(r.name)}>
                  Delete
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
