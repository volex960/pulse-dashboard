// SVG chart builders. They return strings, which makes them easy to test and
// keeps the rendering code in app.js boring.
import { formatMoney, formatNumber } from './analytics.js';

const esc = (value = '') => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function scale(values, height, padding) {
  const max = Math.max(...values, 1);
  const min = 0;
  const inner = height - padding * 2;
  return (value) => height - padding - ((value - min) / (max - min || 1)) * inner;
}

export function areaChart({ points, width = 720, height = 260, padding = 28, valueKey = 'revenue', format = formatMoney }) {
  if (!points.length) return '<p class="empty">No data for this range.</p>';
  const values = points.map((p) => p[valueKey]);
  const y = scale(values, height, padding);
  const x = (index) => padding + (index / Math.max(1, points.length - 1)) * (width - padding * 2);
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[valueKey]).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${height - padding} L${padding},${height - padding} Z`;
  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((ratio) => {
      const gy = (padding + ratio * (height - padding * 2)).toFixed(1);
      const label = format(Math.round(Math.max(...values) * (1 - ratio)));
      return `<line x1="${padding}" y1="${gy}" x2="${width - padding}" y2="${gy}" class="grid"/>
        <text x="${padding - 6}" y="${Number(gy) + 4}" class="axis" text-anchor="end">${esc(label)}</text>`;
    })
    .join('');
  const ticks = points
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => i % Math.ceil(points.length / 6) === 0)
    .map(({ p, i }) => `<text x="${x(i).toFixed(1)}" y="${height - 6}" class="axis" text-anchor="middle">${esc(p.date.slice(5))}</text>`)
    .join('');
  const dots = points
    .map(
      (p, i) =>
        `<circle cx="${x(i).toFixed(1)}" cy="${y(p[valueKey]).toFixed(1)}" r="9" class="hit"><title>${esc(p.date)} · ${esc(format(p[valueKey]))}</title></circle>
         <circle cx="${x(i).toFixed(1)}" cy="${y(p[valueKey]).toFixed(1)}" r="2.5" class="dot"/>`,
    )
    .join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Revenue over time">
    ${gridLines}
    <path d="${area}" class="area"/>
    <path d="${line}" class="line"/>
    ${dots}
    ${ticks}
  </svg>`;
}

export function barChart({ items, width = 520, height = 240, padding = 26, valueKey = 'revenue', format = formatMoney }) {
  if (!items.length) return '<p class="empty">No data for this range.</p>';
  const max = Math.max(...items.map((i) => i[valueKey]), 1);
  const barWidth = (width - padding * 2) / items.length;
  const bars = items
    .map((item, index) => {
      const h = ((item[valueKey] / max) * (height - padding * 2)).toFixed(1);
      const bx = (padding + index * barWidth + barWidth * 0.18).toFixed(1);
      const by = (height - padding - Number(h)).toFixed(1);
      const label = esc(item.channel ?? item.label ?? '');
      return `<g class="bar-group">
        <rect x="${bx}" y="${by}" width="${(barWidth * 0.64).toFixed(1)}" height="${h}" rx="6" class="bar">
          <title>${label} · ${esc(format(item[valueKey]))}</title>
        </rect>
        <text x="${(padding + index * barWidth + barWidth / 2).toFixed(1)}" y="${height - 8}" class="axis" text-anchor="middle">${esc(label.split(' ')[0])}</text>
      </g>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Revenue by channel">${bars}</svg>`;
}

export function donut({ slices, size = 180, thickness = 26 }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const rings = slices
    .map((slice, index) => {
      const length = (slice.value / total) * circumference;
      const dash = `<circle r="${radius}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke-width="${thickness}"
        stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}" class="ring ring-${index}" transform="rotate(-90 ${size / 2} ${size / 2})">
        <title>${esc(slice.label)} · ${formatNumber(slice.value)}</title></circle>`;
      offset += length;
      return dash;
    })
    .join('');
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Plan mix">${rings}
    <text x="${size / 2}" y="${size / 2 + 5}" text-anchor="middle" class="donut-total">${formatNumber(total)}</text></svg>`;
}
