const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readDb, writeDb, hash } = require('./db');

const PORT = process.env.PORT || 3000;
const TOKEN_SECRET = process.env.TOKEN_SECRET || 'qeemat-secret';

const publicDir = path.join(__dirname, 'public');

const send = (res, code, payload, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type.includes('json') ? JSON.stringify(payload) : payload);
};

const parseBody = (req) => new Promise((resolve) => {
  let body = '';
  req.on('data', (chunk) => body += chunk);
  req.on('end', () => {
    try { resolve(body ? JSON.parse(body) : {}); } catch { resolve({}); }
  });
});

const tokenFor = (admin) => {
  const raw = `${admin.id}:${admin.username}:${Date.now()}`;
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(raw).digest('hex');
  return Buffer.from(`${raw}:${sig}`).toString('base64url');
};

const verifyToken = (token, db) => {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const [id, username, issuedAt, sig] = decoded.split(':');
    const raw = `${id}:${username}:${issuedAt}`;
    const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(raw).digest('hex');
    if (sig !== expected) return null;
    return db.admins.find((a) => a.id === Number(id) && a.username === username) || null;
  } catch {
    return null;
  }
};

const latestPrice = (db, itemId, cityId) => {
  const rows = db.prices.filter((p) => p.item_id === itemId && p.city_id === cityId)
    .sort((a, b) => b.effective_date.localeCompare(a.effective_date));
  return { today: rows[0] || null, yesterday: rows[1] || null };
};

const serveStatic = (req, res) => {
  const rel = req.url === '/' ? '/index.html' : req.url;
  const file = path.join(publicDir, rel);
  if (!file.startsWith(publicDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
  const ext = path.extname(file);
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript' };
  send(res, 200, fs.readFileSync(file, 'utf8'), types[ext] || 'text/plain');
  return true;
};

const server = http.createServer(async (req, res) => {
  const db = readDb();
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && serveStatic(req, res)) return;

  if (req.method === 'GET' && url.pathname === '/api/cities') return send(res, 200, db.cities);
  if (req.method === 'GET' && url.pathname === '/api/categories') return send(res, 200, db.categories);

  if (req.method === 'GET' && url.pathname === '/api/items') {
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const lang = (url.searchParams.get('lang') || 'ur').toLowerCase();
    const cityId = Number(url.searchParams.get('cityId') || 0);

    const items = db.items.filter((i) => !q || i.name_en.toLowerCase().includes(q) || i.name_ur.includes(q));
    if (q) {
      items.forEach((item) => db.searches.push({ query: q, city_id: cityId || null, item_id: item.id, created_at: new Date().toISOString() }));
      writeDb(db);
    }

    const payload = items.map((item) => {
      const category = db.categories.find((c) => c.id === item.category_id);
      const { today, yesterday } = cityId ? latestPrice(db, item.id, cityId) : { today: null, yesterday: null };
      return {
        ...item,
        category_en: category.name_en,
        category_ur: category.name_ur,
        display_name: lang === 'en' ? item.name_en : item.name_ur,
        display_unit: lang === 'en' ? item.unit_en : item.unit_ur,
        latest_price: today?.price ?? null,
        yesterday_price: yesterday?.price ?? null,
        source_label: today?.source_label ?? null,
        source_url: today?.source_url ?? null,
        effective_date: today?.effective_date ?? null
      };
    });

    return send(res, 200, payload);
  }

  if (req.method === 'POST' && url.pathname === '/api/reports') {
    const body = await parseBody(req);
    if (!body.city_id || !body.complaint_text) return send(res, 400, { error: 'city_id and complaint_text are required' });
    const report = {
      id: db.counters.report++,
      city_id: Number(body.city_id),
      item_id: body.item_id ? Number(body.item_id) : null,
      reported_price: body.reported_price ? Number(body.reported_price) : null,
      official_price: body.official_price ? Number(body.official_price) : null,
      shop_name: body.shop_name || null,
      area: body.area || null,
      complaint_text: body.complaint_text,
      photo_url: body.photo_url || null,
      location_lat: body.location_lat ? Number(body.location_lat) : null,
      location_lng: body.location_lng ? Number(body.location_lng) : null,
      status: 'pending',
      created_at: new Date().toISOString(),
      verified_by: null,
      verified_at: null
    };
    db.reports.push(report);
    writeDb(db);
    return send(res, 201, { success: true, reportId: report.id });
  }

  if (req.method === 'POST' && url.pathname === '/api/admin/login') {
    const body = await parseBody(req);
    const admin = db.admins.find((a) => a.username === body.username && a.password_hash === hash(body.password || ''));
    if (!admin) return send(res, 401, { error: 'Invalid credentials' });
    return send(res, 200, { token: tokenFor(admin), admin: { id: admin.id, username: admin.username, role: admin.role } });
  }

  if (url.pathname.startsWith('/api/admin/')) {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const admin = verifyToken(token, db);
    if (!admin) return send(res, 401, { error: 'Unauthorized' });

    if (req.method === 'GET' && url.pathname === '/api/admin/reports') {
      const rows = db.reports.map((r) => {
        const city = db.cities.find((c) => c.id === r.city_id);
        const item = db.items.find((i) => i.id === r.item_id);
        return { ...r, city_en: city?.name_en, city_ur: city?.name_ur, item_en: item?.name_en, item_ur: item?.name_ur };
      }).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return send(res, 200, rows);
    }

    if (req.method === 'PATCH' && url.pathname.match(/^\/api\/admin\/reports\/\d+\/status$/)) {
      const id = Number(url.pathname.split('/')[4]);
      const body = await parseBody(req);
      if (!['pending', 'verified', 'rejected'].includes(body.status)) return send(res, 400, { error: 'Invalid status' });
      const report = db.reports.find((r) => r.id === id);
      if (!report) return send(res, 404, { error: 'Not found' });
      report.status = body.status;
      report.verified_by = admin.id;
      report.verified_at = new Date().toISOString();
      writeDb(db);
      return send(res, 200, { success: true });
    }

    if (req.method === 'POST' && url.pathname === '/api/admin/prices') {
      const body = await parseBody(req);
      const required = ['city_id', 'item_id', 'price', 'source_label', 'effective_date'];
      if (required.some((k) => !body[k])) return send(res, 400, { error: 'Missing required fields' });
      db.prices.push({
        id: db.prices.length + 1,
        city_id: Number(body.city_id),
        item_id: Number(body.item_id),
        price: Number(body.price),
        source_label: body.source_label,
        source_url: body.source_url || null,
        effective_date: body.effective_date
      });
      writeDb(db);
      return send(res, 201, { success: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/admin/analytics') {
      const searchMap = new Map();
      db.searches.forEach((s) => searchMap.set(s.query, (searchMap.get(s.query) || 0) + 1));
      const areaMap = new Map();
      db.reports.forEach((r) => areaMap.set(r.area || 'Unknown', (areaMap.get(r.area || 'Unknown') || 0) + 1));
      const mostSearched = [...searchMap.entries()].map(([query, total]) => ({ query, total })).sort((a, b) => b.total - a.total).slice(0, 10);
      const reportedAreas = [...areaMap.entries()].map(([area, total]) => ({ area, total })).sort((a, b) => b.total - a.total).slice(0, 10);
      return send(res, 200, { mostSearched, reportedAreas });
    }
  }

  if (req.method === 'GET') {
    const indexPath = path.join(publicDir, 'index.html');
    return send(res, 200, fs.readFileSync(indexPath, 'utf8'), 'text/html');
  }

  return send(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`Qeemat.pk running at http://localhost:${PORT}`);
});
