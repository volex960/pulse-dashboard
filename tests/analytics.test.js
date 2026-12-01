import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterByDays,
  totals,
  delta,
  seriesByDate,
  groupByChannel,
  groupByPlan,
  customerKpis,
  filterCustomers,
  sortRows,
  paginate,
  toCsv,
  formatPercent,
  sparkline,
} from '../public/lib/analytics.js';
import { areaChart, barChart, donut } from '../public/lib/chart.js';

const metrics = [
  { date: '2026-11-01', channel: 'Email', sessions: 100, signups: 10, revenue: 200 },
  { date: '2026-11-02', channel: 'Email', sessions: 100, signups: 5, revenue: 100 },
  { date: '2026-11-03', channel: 'Referral', sessions: 50, signups: 5, revenue: 50 },
  { date: '2026-10-01', channel: 'Email', sessions: 80, signups: 4, revenue: 80 },
];

const customers = [
  { id: 'c1', name: 'Sara Haddad', company: 'Cedar Labs', plan: 'Growth', status: 'active', mrr: 99, country: 'Egypt', signedUp: '2026-01-02' },
  { id: 'c2', name: 'Omar Nabil', company: 'Atlas Studio', plan: 'Starter', status: 'churned', mrr: 29, country: 'Germany', signedUp: '2026-02-03' },
  { id: 'c3', name: 'Layla Fahmy', company: 'Vizora', plan: 'Scale', status: 'active', mrr: 299, country: 'Egypt', signedUp: '2026-03-04' },
];

test('filterByDays keeps a rolling window ending at the anchor', () => {
  const window = filterByDays(metrics, 3, '2026-11-03');
  assert.deepEqual(window.map((r) => r.date), ['2026-11-01', '2026-11-02', '2026-11-03']);
});

test('totals and conversion add up', () => {
  const t = totals(metrics.slice(0, 3));
  assert.equal(t.sessions, 250);
  assert.equal(t.signups, 20);
  assert.equal(t.revenue, 350);
  assert.equal(Math.round(t.conversion * 1000) / 1000, 0.08);
});

test('delta reports change and handles a missing baseline', () => {
  assert.equal(delta(150, 100), 0.5);
  assert.equal(delta(50, 100), -0.5);
  assert.equal(delta(10, 0), null);
});

test('series groups rows per day in order', () => {
  const series = seriesByDate(metrics.slice(0, 3));
  assert.deepEqual(series.map((s) => s.date), ['2026-11-01', '2026-11-02', '2026-11-03']);
  assert.equal(series[0].revenue, 200);
});

test('channels are grouped and ranked by revenue', () => {
  const channels = groupByChannel(metrics.slice(0, 3));
  assert.equal(channels[0].channel, 'Email');
  assert.equal(channels[0].revenue, 300);
});

test('plan mix counts active customers only', () => {
  const mix = groupByPlan(customers);
  assert.equal(mix.length, 2);
  assert.deepEqual(mix.map((m) => m.label).sort(), ['Growth', 'Scale']);
  assert.ok(mix.every((m) => m.value === 1));
});

test('customer KPIs compute MRR, churn and ARPA', () => {
  const kpis = customerKpis(customers);
  assert.equal(kpis.mrr, 398);
  assert.equal(kpis.active, 2);
  assert.equal(kpis.churned, 1);
  assert.equal(Math.round(kpis.churnRate * 100), 33);
  assert.equal(kpis.arpa, 199);
});

test('customer filters combine query, status and plan', () => {
  assert.equal(filterCustomers(customers, { query: 'egypt' }).length, 2);
  assert.equal(filterCustomers(customers, { status: 'active' }).length, 2);
  assert.equal(filterCustomers(customers, { query: 'vizora', plan: 'Scale' }).length, 1);
  assert.equal(filterCustomers(customers, { query: 'nobody' }).length, 0);
});

test('sorting handles numbers and strings in both directions', () => {
  assert.deepEqual(sortRows(customers, 'mrr', 'asc').map((c) => c.mrr), [29, 99, 299]);
  assert.deepEqual(sortRows(customers, 'company', 'asc').map((c) => c.company), ['Atlas Studio', 'Cedar Labs', 'Vizora']);
});

test('pagination clamps and reports page count', () => {
  const page = paginate([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(page.rows, [3, 4]);
  assert.equal(page.pages, 3);
  const clamped = paginate([1, 2, 3], 99, 2);
  assert.equal(clamped.page, 2);
});

test('CSV quotes commas, quotes and newlines', () => {
  const csv = toCsv([{ a: 'plain', b: 'with,comma' }, { a: 'say "hi"', b: 'line\nbreak' }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]);
  assert.equal(csv, 'A,B\nplain,"with,comma"\n"say ""hi""","line\nbreak"');
});

test('percent and sparkline helpers', () => {
  assert.equal(formatPercent(0.1234, 1), '12.3%');
  assert.equal(sparkline([1, 2, 3]).split(' ').length, 3);
  assert.equal(sparkline([]), '');
});

test('charts produce SVG with a point per datum', () => {
  const series = seriesByDate(metrics.slice(0, 3));
  const area = areaChart({ points: series });
  assert.match(area, /^<svg/);
  assert.equal((area.match(/class="hit"/g) || []).length, 3);
  const bars = barChart({ items: groupByChannel(metrics.slice(0, 3)) });
  assert.equal((bars.match(/class="bar"/g) || []).length, 2);
  const ring = donut({ slices: [{ label: 'A', value: 3 }, { label: 'B', value: 1 }] });
  assert.equal((ring.match(/class="ring/g) || []).length, 2);
  assert.match(areaChart({ points: [] }), /No data/);
});
