// Pure analytics helpers. No DOM, no Node APIs: the browser and the server
// import this same file, so the numbers on screen and the numbers the API
// returns can never drift apart.

export function filterByDays(rows, days, anchor) {
  const end = new Date(`${anchor}T00:00:00Z`).getTime();
  const start = end - (days - 1) * 86400000;
  return rows.filter((row) => {
    const t = new Date(`${row.date}T00:00:00Z`).getTime();
    return t >= start && t <= end;
  });
}

export function previousPeriod(rows, days, anchor) {
  const end = new Date(`${anchor}T00:00:00Z`).getTime() - days * 86400000;
  const start = end - (days - 1) * 86400000;
  return rows.filter((row) => {
    const t = new Date(`${row.date}T00:00:00Z`).getTime();
    return t >= start && t <= end;
  });
}

export function totals(rows) {
  const out = rows.reduce(
    (acc, row) => {
      acc.sessions += row.sessions;
      acc.signups += row.signups;
      acc.revenue += row.revenue;
      return acc;
    },
    { sessions: 0, signups: 0, revenue: 0 },
  );
  out.revenue = Math.round(out.revenue * 100) / 100;
  out.conversion = out.sessions ? out.signups / out.sessions : 0;
  return out;
}

export function delta(current, previous) {
  if (!previous) return null;
  return (current - previous) / previous;
}

export function seriesByDate(rows) {
  const map = new Map();
  for (const row of rows) {
    const entry = map.get(row.date) || { date: row.date, sessions: 0, signups: 0, revenue: 0 };
    entry.sessions += row.sessions;
    entry.signups += row.signups;
    entry.revenue += row.revenue;
    map.set(row.date, entry);
  }
  return [...map.values()]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((entry) => ({ ...entry, revenue: Math.round(entry.revenue * 100) / 100 }));
}

export function groupByChannel(rows) {
  const map = new Map();
  for (const row of rows) {
    const entry = map.get(row.channel) || { channel: row.channel, sessions: 0, signups: 0, revenue: 0 };
    entry.sessions += row.sessions;
    entry.signups += row.signups;
    entry.revenue += row.revenue;
    map.set(row.channel, entry);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

export function groupByPlan(customers) {
  const map = new Map();
  for (const c of customers) {
    if (c.status !== 'active') continue;
    map.set(c.plan, (map.get(c.plan) || 0) + 1);
  }
  return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export function customerKpis(customers) {
  const mrr = customers.filter((c) => c.status === 'active').reduce((sum, c) => sum + c.mrr, 0);
  const churned = customers.filter((c) => c.status === 'churned').length;
  const trialing = customers.filter((c) => c.status === 'trialing').length;
  return {
    mrr,
    active: customers.filter((c) => c.status === 'active').length,
    trialing,
    churned,
    churnRate: customers.length ? churned / customers.length : 0,
    arpa: customers.length ? Math.round((mrr / Math.max(1, customers.filter((c) => c.status === 'active').length)) * 100) / 100 : 0,
  };
}

export function filterCustomers(customers, { query = '', status = 'all', plan = 'all' } = {}) {
  const needle = query.trim().toLowerCase();
  return customers.filter((c) => {
    if (status !== 'all' && c.status !== status) return false;
    if (plan !== 'all' && c.plan !== plan) return false;
    if (!needle) return true;
    return `${c.name} ${c.company} ${c.id} ${c.country}`.toLowerCase().includes(needle);
  });
}

export function sortRows(rows, key, direction = 'desc') {
  if (!key) return rows;
  const sign = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = a[key];
    const right = b[key];
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * sign;
    return String(left).localeCompare(String(right)) * sign;
  });
}

export function paginate(rows, page = 1, pageSize = 10) {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), page: current, pages, total: rows.length, pageSize };
}

export function toCsv(rows, columns) {
  const escape = (value) => {
    const str = value === null || value === undefined ? '' : String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const header = columns.map((c) => escape(c.label ?? c.key)).join(',');
  const body = rows.map((row) => columns.map((c) => escape(row[c.key])).join(',')).join('\n');
  return `${header}\n${body}`;
}

export const formatMoney = (value, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);

export const formatNumber = (value) => new Intl.NumberFormat('en-US').format(value);

export const formatPercent = (value, digits = 1) =>
  `${(value * 100).toFixed(digits)}%`;

export function sparkline(values, width = 120, height = 28) {
  if (!values.length) return '';
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / Math.max(1, values.length - 1)) * width;
      const y = height - ((value - min) / span) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}
