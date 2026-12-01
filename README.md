# Pulse: an analytics dashboard with no dependencies

[![ci](https://github.com/volex960/pulse-dashboard/actions/workflows/test.yml/badge.svg)](https://github.com/volex960/pulse-dashboard/actions/workflows/test.yml) [![license](https://img.shields.io/badge/license-MIT-blue.svg)](#licence)

A revenue and retention dashboard you can read end to end in one sitting: hand-drawn SVG charts, a sortable and filterable customer table, CSV export, light and dark themes, and a small JSON API behind it. No React, no chart library, no build step.

![Pulse dashboard](docs/screenshots/dashboard.png)

The same dashboard at 390px, where the cards stack and the range control moves to its own row:

<img src="docs/screenshots/dashboard-mobile.png" alt="Pulse on a phone" width="320">

## What it does

- **KPI cards** for revenue, signups, conversion and MRR, each with a period-over-period delta and a sparkline.
- **Charts drawn as SVG strings.** An area chart for revenue over time (hover any point for the value), a bar chart for revenue by channel, and a donut for the plan mix. About 120 lines of code, and the builders are pure functions you can unit test.
- **A real table.** Search across company, contact, id and country; filter by status and plan; sort by any column; paginate. Every one of those runs on the server through `/api/customers`, so the same rules hold when you point it at a database.
- **CSV export** of the current filter selection, with correct quoting for commas, quotes and newlines.
- **7 / 30 / 90 day ranges** with the previous period calculated for the deltas.
- **Dark mode** from `prefers-color-scheme`, and a print stylesheet that drops the chrome.

## Quick start

```bash
npm start          # http://127.0.0.1:3100
npm test           # 13 tests
npm run data       # regenerate the sample dataset (deterministic)
```

Node 20 or newer. There is nothing to install.

## How it is put together

```
server.js               static files + /api/summary + /api/customers
public/lib/analytics.js the maths: ranges, totals, deltas, grouping, filtering, sorting, paging, CSV
public/lib/chart.js     SVG builders: area, bars, donut
public/app.js           fetch, render, wire the controls
public/index.html       the markup
public/app.css          the design tokens and layout
data/*.json             180 days of channel metrics and 240 customers
tests/                  unit tests for the maths and the charts
```

The important idea is that `public/lib/analytics.js` is imported by **both** the server and the browser. The API and the screen cannot disagree about a number, because it is the same function.

## API

| Endpoint | Returns |
| --- | --- |
| `GET /api/summary?days=30` | totals, deltas, daily series, channel breakdown, plan mix, retention KPIs |
| `GET /api/customers?query=&status=&plan=&sort=&dir=&page=&pageSize=` | one page of customers plus the total and page count |
| `GET /api/health` | row counts |

```bash
curl 'http://127.0.0.1:3100/api/summary?days=7' | jq '.totals'
```

## Tests

```
# tests 13
# pass 13
# fail 0
```

They cover the rolling window boundaries, totals and conversion, deltas with a missing baseline, grouping and ranking, plan mix, churn and ARPA, combined filters, numeric and string sorting in both directions, pagination clamping, CSV escaping, and that each chart emits one element per datum.

## Using your own data

Replace the two files in `data/` with the same shapes: metrics rows of `{date, channel, sessions, signups, revenue}` and customer rows of `{id, name, company, plan, status, mrr, country, signedUp, lastSeen}`. Or point `server.js` at a database and return the same JSON. The front end does not change.

## Licence

MIT © 2026 Ahmed El Ghazaly. See [LICENSE](LICENSE).
