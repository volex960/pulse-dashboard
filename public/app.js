// The whole front end: fetch, render, listen. No framework, no build step.
import { areaChart, barChart, donut } from '/lib/chart.js';
import { formatMoney, formatNumber, formatPercent, toCsv, sparkline } from '/lib/analytics.js';

const state = {
  days: 30,
  query: '',
  status: 'all',
  plan: 'all',
  sort: 'mrr',
  dir: 'desc',
  page: 1,
  pageSize: 10,
};

const $ = (sel) => document.querySelector(sel);

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

function deltaChip(value) {
  if (value === null || Number.isNaN(value)) return '<span class="delta flat">n/a</span>';
  const cls = Math.abs(value) < 0.005 ? 'flat' : value > 0 ? 'up' : 'down';
  const arrow = cls === 'up' ? '↑' : cls === 'down' ? '↓' : '→';
  return `<span class="delta ${cls}">${arrow} ${Math.abs(value * 100).toFixed(1)}%</span>`;
}

function renderKpis(summary) {
  const revenueSpark = sparkline(summary.series.map((s) => s.revenue));
  const signupSpark = sparkline(summary.series.map((s) => s.signups));
  const cards = [
    {
      label: 'Revenue',
      value: formatMoney(summary.totals.revenue),
      foot: `${deltaChip(summary.deltas.revenue)}<span class="muted">vs previous ${summary.days}d</span>`,
      spark: revenueSpark,
    },
    {
      label: 'Signups',
      value: formatNumber(summary.totals.signups),
      foot: `${deltaChip(summary.deltas.signups)}<span class="muted">vs previous ${summary.days}d</span>`,
      spark: signupSpark,
    },
    {
      label: 'Conversion',
      value: formatPercent(summary.totals.conversion, 2),
      foot: `${deltaChip(summary.deltas.conversion)}<span class="muted">vs previous ${summary.days}d</span>`,
    },
    {
      label: 'MRR',
      value: formatMoney(summary.customers.mrr),
      foot: `<span class="delta flat">${formatNumber(summary.customers.active)} active</span><span class="muted">ARPA ${formatMoney(summary.customers.arpa)}</span>`,
    },
  ];
  $('#kpis').innerHTML = cards
    .map(
      (card) => `<article class="kpi">
        <p class="label">${card.label}</p>
        <p class="value">${card.value}</p>
        <p class="foot">${card.foot}</p>
        ${card.spark ? `<svg class="spark" viewBox="0 0 120 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="${card.spark}" fill="none" stroke="var(--accent)" stroke-width="1.6"/></svg>` : ''}
      </article>`,
    )
    .join('');
}

function renderCharts(summary) {
  $('#revenue-chart').innerHTML = areaChart({ points: summary.series });
  $('#revenue-total').textContent = `${formatMoney(summary.totals.revenue)} over ${summary.days} days`;
  $('#channel-chart').innerHTML = barChart({ items: summary.channels });

  const colors = ['var(--accent)', 'var(--teal)', 'var(--violet)'];
  $('#plan-donut').innerHTML = donut({ slices: summary.planMix });
  $('#plan-legend').innerHTML = summary.planMix
    .map((slice, index) => `<li><span class="swatch" style="background:${colors[index % colors.length]}"></span>${slice.label} <span class="muted small">${formatNumber(slice.value)}</span></li>`)
    .join('');

  const kpis = summary.customers;
  $('#retention').innerHTML = [
    ['Churn rate', formatPercent(kpis.churnRate)],
    ['Churned', formatNumber(kpis.churned)],
    ['Trialing', formatNumber(kpis.trialing)],
    ['ARPA', formatMoney(kpis.arpa)],
  ]
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join('');

  $('#as-of').textContent = `data through ${summary.anchor}`;
}

async function renderTable() {
  const params = new URLSearchParams({
    query: state.query,
    status: state.status,
    plan: state.plan,
    sort: state.sort,
    dir: state.dir,
    page: String(state.page),
    pageSize: String(state.pageSize),
  });
  const data = await getJson(`/api/customers?${params}`);
  const tbody = $('#customers tbody');
  tbody.innerHTML = data.rows.length
    ? data.rows
        .map(
          (c) => `<tr>
            <td><strong>${escapeHtml(c.company)}</strong><div class="sub">${escapeHtml(c.name)} · ${escapeHtml(c.id)}</div></td>
            <td>${escapeHtml(c.plan)}</td>
            <td><span class="pill ${escapeHtml(c.status)}">${escapeHtml(c.status.replace('_', ' '))}</span></td>
            <td class="mono">${formatMoney(c.mrr)}</td>
            <td>${escapeHtml(c.country)}</td>
            <td class="sub">${escapeHtml(c.signedUp)}</td>
          </tr>`,
        )
        .join('')
    : '<tr><td colspan="6" class="muted">No customers match these filters.</td></tr>';

  $('#table-summary').textContent = `${data.total} customers · showing ${data.rows.length}`;
  $('#page-label').textContent = `Page ${data.page} of ${data.pages}`;
  $('#prev').disabled = data.page <= 1;
  $('#next').disabled = data.page >= data.pages;

  document.querySelectorAll('th button').forEach((button) => {
    const isCurrent = button.dataset.sort === state.sort;
    button.classList.toggle('sorted', isCurrent);
    button.classList.toggle('asc', isCurrent && state.dir === 'asc');
  });
}

function escapeHtml(value = '') {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function refreshSummary() {
  const summary = await getJson(`/api/summary?days=${state.days}`);
  renderKpis(summary);
  renderCharts(summary);
}

async function exportCsv() {
  const params = new URLSearchParams({ query: state.query, status: state.status, plan: state.plan, sort: state.sort, dir: state.dir, page: '1', pageSize: '500' });
  const data = await getJson(`/api/customers?${params}`);
  const csv = toCsv(data.rows, [
    { key: 'id', label: 'ID' },
    { key: 'company', label: 'Company' },
    { key: 'name', label: 'Contact' },
    { key: 'plan', label: 'Plan' },
    { key: 'status', label: 'Status' },
    { key: 'mrr', label: 'MRR' },
    { key: 'country', label: 'Country' },
    { key: 'signedUp', label: 'Signed up' },
  ]);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pulse-customers-${state.days}d.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

let searchTimer;
function wire() {
  document.querySelectorAll('.segmented button').forEach((button) => {
    button.addEventListener('click', async () => {
      document.querySelectorAll('.segmented button').forEach((b) => b.classList.remove('active'));
      button.classList.add('active');
      state.days = Number(button.dataset.days);
      await refreshSummary();
    });
  });

  $('#search').addEventListener('input', (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      state.query = event.target.value;
      state.page = 1;
      await renderTable();
    }, 180);
  });

  $('#status').addEventListener('change', async (event) => {
    state.status = event.target.value;
    state.page = 1;
    await renderTable();
  });

  $('#plan').addEventListener('change', async (event) => {
    state.plan = event.target.value;
    state.page = 1;
    await renderTable();
  });

  document.querySelectorAll('th button').forEach((button) => {
    button.addEventListener('click', async () => {
      const key = button.dataset.sort;
      state.dir = state.sort === key && state.dir === 'desc' ? 'asc' : 'desc';
      state.sort = key;
      state.page = 1;
      await renderTable();
    });
  });

  $('#prev').addEventListener('click', async () => {
    state.page = Math.max(1, state.page - 1);
    await renderTable();
  });

  $('#next').addEventListener('click', async () => {
    state.page += 1;
    await renderTable();
  });

  $('#export').addEventListener('click', exportCsv);
}

async function boot() {
  wire();
  await refreshSummary();
  await renderTable();
}

boot().catch((error) => {
  console.error(error);
  $('#kpis').innerHTML = '<p class="muted">Could not load the dashboard data.</p>';
});
