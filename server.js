const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { db, save } = require('./lib/store');

const app = express();
const PORT = process.env.PORT || 4600;

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d', extensions: false }));

// ---------- helpers ----------

const STATUSES = ['open', 'claimed', 'shopping', 'delivering', 'delivered'];
const SERVICE_FEE_RATE = 0.12;
const SERVICE_FEE_MIN = 2;
const DELIVERY_FEE = 4.99;

function newCode() {
  const alpha = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += alpha[crypto.randomInt(alpha.length)];
  return 'ERA-' + s;
}

function fees(budget) {
  const service = Math.max(SERVICE_FEE_MIN, +(budget * SERVICE_FEE_RATE).toFixed(2));
  return { service, delivery: DELIVERY_FEE, total: +(budget + service + DELIVERY_FEE).toFixed(2) };
}

function publicView(e) {
  // what anyone (board browsers) may see — no contacts, no exact address, no tokens
  return {
    code: e.code,
    items: e.items,
    city: e.city,
    country: e.country,
    budget: e.budget,
    fees: fees(e.budget),
    status: e.status,
    requesterName: e.requester.name.split(' ')[0],
    shopperName: e.shopper ? e.shopper.name.split(' ')[0] : null,
    createdAt: e.createdAt,
    timeline: e.timeline,
  };
}

function privateView(e) {
  return { ...publicView(e), address: e.address, dropNote: e.dropNote, requesterContact: e.requester.contact };
}

function findByCode(code) {
  return db.errands.find((e) => e.code === String(code || '').toUpperCase());
}

function clean(s, max = 200) {
  return String(s == null ? '' : s).trim().slice(0, max);
}

// ---------- API ----------

app.post('/api/errands', (req, res) => {
  const b = req.body || {};
  const items = (Array.isArray(b.items) ? b.items : [])
    .map((it) => ({ name: clean(it.name, 80), qty: clean(it.qty, 20) || '1', note: clean(it.note, 140) }))
    .filter((it) => it.name)
    .slice(0, 30);
  const city = clean(b.city, 60);
  const country = clean(b.country, 60);
  const address = clean(b.address, 240);
  const name = clean(b.requesterName, 80);
  const contact = clean(b.contact, 120);
  const budget = Math.min(2000, Math.max(1, Number(b.budget) || 0));

  if (!items.length) return res.status(400).json({ error: 'Add at least one item to your list.' });
  if (!city || !country) return res.status(400).json({ error: 'Tell us the city and country.' });
  if (!address) return res.status(400).json({ error: 'We need a delivery address.' });
  if (!name || !contact) return res.status(400).json({ error: 'Leave your name and a way to reach you.' });
  if (!Number.isFinite(budget) || budget < 1) return res.status(400).json({ error: 'Set an estimated budget for the items.' });

  let code = newCode();
  while (findByCode(code)) code = newCode();

  const errand = {
    id: crypto.randomUUID(),
    code,
    items,
    city,
    country,
    address,
    dropNote: clean(b.dropNote, 240),
    budget,
    requester: { name, contact },
    shopper: null,
    claimToken: null,
    status: 'open',
    createdAt: new Date().toISOString(),
    timeline: [{ status: 'open', at: new Date().toISOString() }],
  };
  db.errands.push(errand);
  save();
  res.status(201).json({ code: errand.code, fees: fees(budget) });
});

app.get('/api/errands', (req, res) => {
  const city = clean(req.query.city, 60).toLowerCase();
  const status = clean(req.query.status, 20) || 'open';
  let list = db.errands.filter((e) => (status === 'all' ? true : e.status === status));
  if (city) list = list.filter((e) => e.city.toLowerCase().includes(city));
  list = list.slice(-100).reverse();
  res.json({ errands: list.map(publicView), total: list.length });
});

app.get('/api/errands/:code', (req, res) => {
  const e = findByCode(req.params.code);
  if (!e) return res.status(404).json({ error: 'No errand with that code.' });
  const token = clean(req.query.token, 80);
  const authorized = token && e.claimToken && token === e.claimToken;
  res.json({ errand: authorized ? privateView(e) : publicView(e) });
});

app.post('/api/errands/:code/claim', (req, res) => {
  const e = findByCode(req.params.code);
  if (!e) return res.status(404).json({ error: 'No errand with that code.' });
  if (e.status !== 'open') return res.status(409).json({ error: 'Someone already picked this one up.' });
  const name = clean(req.body && req.body.name, 80);
  const contact = clean(req.body && req.body.contact, 120);
  if (!name || !contact) return res.status(400).json({ error: 'Your name and contact are required to claim.' });

  e.shopper = { name, contact };
  e.claimToken = crypto.randomBytes(16).toString('hex');
  e.status = 'claimed';
  e.timeline.push({ status: 'claimed', at: new Date().toISOString() });
  save();
  res.json({ claimToken: e.claimToken, errand: privateView(e) });
});

app.post('/api/errands/:code/advance', (req, res) => {
  const e = findByCode(req.params.code);
  if (!e) return res.status(404).json({ error: 'No errand with that code.' });
  const token = clean(req.body && req.body.token, 80);
  if (!token || token !== e.claimToken) return res.status(403).json({ error: 'Only the errandista who claimed this can update it.' });
  const idx = STATUSES.indexOf(e.status);
  if (idx < 1 || idx >= STATUSES.length - 1) return res.status(409).json({ error: 'Nothing to advance.' });
  e.status = STATUSES[idx + 1];
  e.timeline.push({ status: e.status, at: new Date().toISOString() });
  save();
  res.json({ errand: privateView(e) });
});

app.get('/api/stats', (_req, res) => {
  const open = db.errands.filter((e) => e.status === 'open').length;
  const delivered = db.errands.filter((e) => e.status === 'delivered').length;
  const cities = new Set(db.errands.map((e) => e.city.toLowerCase())).size;
  res.json({ open, delivered, cities, total: db.errands.length });
});

// ---------- pages ----------

const view = (f) => path.join(__dirname, 'views', f);
app.get('/', (_req, res) => res.sendFile(view('index.html')));
app.get('/request', (_req, res) => res.sendFile(view('request.html')));
app.get('/board', (_req, res) => res.sendFile(view('board.html')));
app.get('/e/:code', (_req, res) => res.sendFile(view('track.html')));

app.use((req, res) => req.path.startsWith('/api/') ? res.status(404).json({ error: 'Not found.' }) : res.status(404).sendFile(view('404.html')));

app.listen(PORT, () => console.log(`errandista listening on :${PORT}`));
