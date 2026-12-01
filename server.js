// Pulse, static dashboard plus a tiny JSON API. No dependencies.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  filterByDays,
  previousPeriod,
  totals,
  delta,
  seriesByDate,
  groupByChannel,
  customerKpis,
  groupByPlan,
  filterCustomers,
  sortRows,
  paginate,
} from './public/lib/analytics.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = join(ROOT, 'public');
const DATA_DIR = join(ROOT, 'data');

const metrics = JSON.parse(await readFile(join(DATA_DIR, 'metrics.json'), 'utf8'));
const customers = JSON.parse(await readFile(join(DATA_DIR, 'customers.json'), 'utf8'));
const ANCHOR = metrics.reduce((max, row) => (row.date > max ? row.date : max), '0000-00-00');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body) });
  res.end(body);
}

function summary(days) {
  const current = filterByDays(metrics, days, ANCHOR);
  const previous = previousPeriod(metrics, days, ANCHOR);
  const now = totals(current);
  const before = totals(previous);
  return {
    anchor: ANCHOR,
    days,
    totals: now,
    deltas: {
      revenue: delta(now.revenue, before.revenue),
      signups: delta(now.signups, before.signups),
      sessions: delta(now.sessions, before.sessions),
      conversion: delta(now.conversion, before.conversion),
    },
    series: seriesByDate(current),
    channels: groupByChannel(current),
    customers: customerKpis(customers),
    planMix: groupByPlan(customers),
  };
}

async function serveStatic(res, pathname) {
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const file = join(PUBLIC_DIR, safe === '/' ? 'index.html' : safe);
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-length': body.length, 'cache-control': 'public, max-age=60' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/summary') {
      const days = Math.min(180, Math.max(7, Number(url.searchParams.get('days')) || 30));
      return sendJson(res, 200, summary(days));
    }

    if (url.pathname === '/api/customers') {
      const params = url.searchParams;
      const filtered = filterCustomers(customers, {
        query: params.get('query') || '',
        status: params.get('status') || 'all',
        plan: params.get('plan') || 'all',
      });
      const sorted = sortRows(filtered, params.get('sort') || 'mrr', params.get('dir') || 'desc');
      const page = paginate(sorted, Number(params.get('page')) || 1, Math.min(500, Number(params.get('pageSize')) || 10));
      return sendJson(res, 200, page);
    }

    if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true, rows: metrics.length, customers: customers.length });

    return serveStatic(res, url.pathname);
  } catch (error) {
    console.error(error);
    return sendJson(res, 500, { error: 'internal error' });
  }
});

const port = Number(process.env.PORT) || 3100;
server.listen(port, '127.0.0.1', () => {
  console.log(`Pulse dashboard on http://127.0.0.1:${port}`);
});

export { summary, server };
