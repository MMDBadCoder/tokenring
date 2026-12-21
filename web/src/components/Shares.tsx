import { usageShares, type Slice } from '../lib/shares';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Overview } from '../lib/types';
const colors = [
  'var(--series-1)',
  'var(--series-2)',
  '#129682',
  '#9671db',
  '#d6a22a',
  '#ce568a',
  '#858e9c',
];
function Donut({ title, items, total }: { title: string; items: Slice[]; total: number }) {
  const shown = usageShares(items, total);
  let end = 0;
  const stops = shown.map(({ percent }, i) => {
    const start = end;
    end += percent;
    return colors[i] + ' ' + start + '% ' + end + '%';
  });
  return (
    <div className="card card-pad" style={{ minWidth: 0 }}>
      <strong>{title}</strong>
      {!total ? (
        <p className="muted">No usage in this window</p>
      ) : (
        <>
          <div
            aria-hidden
            style={{
              width: 138,
              height: 138,
              margin: '20px auto',
              borderRadius: '50%',
              background: 'conic-gradient(' + stops.join(',') + ')',
              maskImage: 'radial-gradient(circle, transparent 46%, black 47%)',
            }}
          />
          {shown.map(({ name, value, url, percent }, i) => (
            <div
              key={i}
              title={value.toLocaleString()}
              style={{ display: 'flex', gap: 8, marginTop: 8 }}
            >
              <span style={{ color: colors[i] }}>●</span>
              <span style={{ flex: 1, overflowWrap: 'anywhere' }}>
                {url ? <Link to={url}>{name}</Link> : name}
              </span>
              <span className="tnum">{percent.toFixed(1)}%</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
export function Shares({ data }: { data: Overview }) {
  const [metric, set] = useState<'requests' | 'totalTokens'>('requests');
  const total = data.totals[metric];
  return (
    <section className="page-section">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12,
        }}
      >
        <strong>Usage share</strong>
        <select
          aria-label="Usage metric"
          className="input"
          style={{ width: 'auto' }}
          value={metric}
          onChange={(e) => set(e.target.value === 'requests' ? 'requests' : 'totalTokens')}
        >
          <option value="requests">Requests</option>
          <option value="totalTokens">Tokens</option>
        </select>
      </div>
      <div
        className="grid"
        style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(240px,100%),1fr))' }}
      >
        <Donut
          title="Requested models"
          total={total}
          items={data.models.map((m) => ({
            name: m.id,
            value: m[metric],
            url: '/activity?model=' + encodeURIComponent(m.id),
          }))}
        />
        <Donut
          title="Upstream keys"
          total={total}
          items={data.upstreamKeys.map((k) => ({
            name: k.label,
            value: k.usage?.[metric] ?? 0,
            url: '/activity?upstreamKeyId=' + encodeURIComponent(k.id),
          }))}
        />
        <Donut
          title="TokenRing keys"
          total={total}
          items={data.virtualKeys.map((k) => ({
            name: k.name,
            value: k.usage?.[metric] ?? 0,
            url: '/activity?virtualKeyId=' + encodeURIComponent(k.id),
          }))}
        />
      </div>
    </section>
  );
}
