// Deterministic sample data: 180 days of channel metrics plus 240 customers.
// Run `npm run data` to regenerate; the committed JSON is the same output.
import { writeFile, mkdir } from 'node:fs/promises';

// Small deterministic PRNG (mulberry32) so the dataset is reproducible.
function rng(seed) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = rng(20261201);
const channels = ['Organic search', 'Paid social', 'Referral', 'Email', 'Direct'];
const plans = ['Starter', 'Growth', 'Scale'];
const countries = ['Egypt', 'United Arab Emirates', 'Saudi Arabia', 'United Kingdom', 'Germany', 'United States'];
const statuses = ['active', 'trialing', 'past_due', 'churned'];
const companies = ['Northwind', 'Vizora', 'Cedar Labs', 'Atlas Studio', 'Blue Harbor', 'Kite & Co', 'Meridian', 'Saffron', 'Delta Works', 'Lumen'];

const pick = (list) => list[Math.floor(random() * list.length)];
const round = (n) => Math.round(n * 100) / 100;

const today = new Date('2026-12-01T00:00:00Z');
const metrics = [];
for (let d = 179; d >= 0; d -= 1) {
  const date = new Date(today.getTime() - d * 86400000).toISOString().slice(0, 10);
  const weekend = [0, 6].includes(new Date(date).getUTCDay());
  const trend = 1 + (179 - d) * 0.004; // gentle growth over the period
  for (const channel of channels) {
    const base = { 'Organic search': 420, 'Paid social': 260, Referral: 150, Email: 190, Direct: 210 }[channel];
    const sessions = Math.round(base * trend * (weekend ? 0.72 : 1) * (0.85 + random() * 0.3));
    const conversion = 0.018 + random() * 0.02 + (channel === 'Email' ? 0.012 : 0);
    const signups = Math.max(0, Math.round(sessions * conversion));
    const revenue = round(signups * (38 + random() * 46));
    metrics.push({ date, channel, sessions, signups, revenue });
  }
}

const firstNames = ['Ahmed', 'Sara', 'Omar', 'Layla', 'Youssef', 'Mariam', 'Karim', 'Nour', 'Hassan', 'Dina', 'Tarek', 'Rana'];
const lastNames = ['El Ghazaly', 'Haddad', 'Nabil', 'Fahmy', 'Salem', 'Kamal', 'Mansour', 'Rashid', 'Halabi', 'Zaki'];
const customers = [];
for (let i = 0; i < 240; i += 1) {
  const plan = pick(plans);
  const status = i < 168 ? 'active' : pick(statuses);
  const mrr = { Starter: 29, Growth: 99, Scale: 299 }[plan] + Math.round(random() * 40);
  customers.push({
    id: `cus_${String(1000 + i)}`,
    name: `${pick(firstNames)} ${pick(lastNames)}`,
    company: `${pick(companies)} ${['Studio', 'Labs', 'Group', 'Digital', 'Partners'][Math.floor(random() * 5)]}`,
    plan,
    status,
    mrr,
    country: pick(countries),
    signedUp: new Date(today.getTime() - Math.floor(random() * 300) * 86400000).toISOString().slice(0, 10),
    lastSeen: new Date(today.getTime() - Math.floor(random() * 12) * 86400000).toISOString().slice(0, 10),
  });
}

await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(new URL('../data/metrics.json', import.meta.url), JSON.stringify(metrics));
await writeFile(new URL('../data/customers.json', import.meta.url), JSON.stringify(customers, null, 1));
console.log(`Wrote ${metrics.length} metric rows and ${customers.length} customers.`);
