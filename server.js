const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8000;
const ADMIN_CODE = process.env.ADMIN_ACCESS_CODE;
const ADMIN_CHARACTERS = new Set(['toji', 'mahito']);
const CHARACTERS = new Set(['gojo', 'sukuna', 'yuji', 'megumi', 'yuta', 'maki', 'nanami', 'todo', 'toji', 'mahito']);
const rooms = new Map();
const adminTokens = new Set();
const adminAttempts = new Map();
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

function send(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; if (data.length > 12_000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { reject(new Error('Invalid JSON body')); } });
    req.on('error', reject);
  });
}
function makeId(bytes = 16) { return crypto.randomBytes(bytes).toString('hex'); }
function makeCode() { return crypto.randomBytes(3).toString('hex').toUpperCase(); }
function cleanRoom(room) {
  const now = Date.now();
  for (const [id, player] of room.players) {
    if (now - player.lastSeen > 30_000) room.players.delete(id);
  }
}
function snapshot(room) {
  cleanRoom(room);
  return JSON.stringify({ type: 'players', players: [...room.players.values()].map(({ token, lastSeen, ...p }) => p) });
}
function broadcast(room, message, except) {
  for (const [id, client] of room.clients) {
    if (id === except || client.destroyed) continue;
    client.write(`data: ${message}\n\n`);
  }
}
function playerFor(room, token) {
  for (const p of room.players.values()) if (p.token === token) return p;
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type' });
      return res.end();
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      return send(res, 200, { status: 'ok' });
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/unlock') {
      if (!ADMIN_CODE) return send(res, 503, { error: 'Admin access is not configured on this server.' });
      const body = await readBody(req);
      const ip = req.socket.remoteAddress || 'unknown', now = Date.now();
      const attempt = adminAttempts.get(ip) || { count: 0, resetAt: now + 15 * 60_000 };
      if (now > attempt.resetAt) { attempt.count = 0; attempt.resetAt = now + 15 * 60_000; }
      if (attempt.count >= 8) return send(res, 429, { error: 'Too many attempts. Try again later.' });
      const candidate = typeof body.code === 'string' ? Buffer.from(body.code) : Buffer.alloc(0);
      const expected = Buffer.from(ADMIN_CODE);
      if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) {
        attempt.count++;
        adminAttempts.set(ip, attempt);
        return send(res, 403, { error: 'Access code not accepted.' });
      }
      adminAttempts.delete(ip);
      const token = makeId(24);
      adminTokens.add(token);
      return send(res, 200, { token });
    }
    const createMatch = url.pathname.match(/^\/api\/rooms\/([A-F0-9]{6})\/(join|events|state|action)$/);
    if (req.method === 'POST' && url.pathname === '/api/rooms') {
      const body = await readBody(req);
      const isAdmin = adminTokens.has(body.adminToken);
      const character = String(body.character || 'gojo');
      if (!CHARACTERS.has(character)) return send(res, 400, { error: 'Unknown character.' });
      if (ADMIN_CHARACTERS.has(character) && !isAdmin) return send(res, 403, { error: 'Admin access is required for this character.' });
      const code = makeCode(), id = makeId(8), token = makeId();
      const room = { code, players: new Map(), clients: new Map() };
      room.players.set(id, { id, token, name: String(body.name || 'Player').slice(0, 20), character, x: 0, y: 0, z: 12, yaw: Math.PI, health: 100, isAdmin, lastSeen: Date.now() });
      rooms.set(code, room);
      return send(res, 201, { code, id, token, x: 0, z: 12 });
    }
    if (createMatch) {
      const [, code, action] = createMatch, room = rooms.get(code);
      if (!room) return send(res, 404, { error: 'Room not found. Check the code or create a new room.' });
      if (action === 'join' && req.method === 'POST') {
        const body = await readBody(req);
        cleanRoom(room);
        if (room.players.size >= 8) return send(res, 409, { error: 'This room is full (maximum 8 players).' });
        const isAdmin = adminTokens.has(body.adminToken), character = String(body.character || 'gojo');
        if (!CHARACTERS.has(character)) return send(res, 400, { error: 'Unknown character.' });
        if (ADMIN_CHARACTERS.has(character) && !isAdmin) return send(res, 403, { error: 'Admin access is required for this character.' });
        const id = makeId(8), token = makeId();
        const slot = room.players.size, angle = slot * Math.PI / 4;
        const x = slot === 0 ? 0 : Math.cos(angle) * 8, z = slot === 0 ? 12 : 12 + Math.sin(angle) * 8;
        room.players.set(id, { id, token, name: String(body.name || 'Player').slice(0, 20), character, x, y: 0, z, yaw: Math.PI, health: 100, isAdmin, lastSeen: Date.now() });
        broadcast(room, snapshot(room), id);
        return send(res, 200, { code, id, token, x, z, players: JSON.parse(snapshot(room)).players });
      }
      if (action === 'events' && req.method === 'GET') {
        const player = playerFor(room, url.searchParams.get('token'));
        if (!player) return send(res, 401, { error: 'Room session expired.' });
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'access-control-allow-origin': '*' });
        res.write(`data: ${snapshot(room)}\n\n`);
        room.clients.set(player.id, res);
        req.on('close', () => { if (room.clients.get(player.id) === res) room.clients.delete(player.id); });
        return;
      }
      if ((action === 'state' || action === 'action') && req.method === 'POST') {
        const body = await readBody(req), player = playerFor(room, body.token);
        if (!player) return send(res, 401, { error: 'Room session expired.' });
        player.lastSeen = Date.now();
        if (action === 'state') {
          if (!CHARACTERS.has(body.character)) return send(res, 400, { error: 'Unknown character.' });
          if (ADMIN_CHARACTERS.has(body.character) && !player.isAdmin) return send(res, 403, { error: 'Admin access is required for this character.' });
          for (const key of ['x', 'y', 'z', 'yaw', 'health']) {
            if (typeof body[key] !== 'number' || !Number.isFinite(body[key])) return send(res, 400, { error: 'Invalid player state.' });
          }
          Object.assign(player, { name: String(body.name || player.name).slice(0, 20), character: body.character, x: Math.max(-100, Math.min(100, body.x)), y: Math.max(0, Math.min(20, body.y)), z: Math.max(-100, Math.min(100, body.z)), yaw: body.yaw, health: Math.max(0, Math.min(100, body.health)) });
          broadcast(room, snapshot(room), player.id);
          return send(res, 204, {});
        }
        const event = body.event;
        if (!event || !['hit', 'domain', 'instant-domain'].includes(event.type)) return send(res, 400, { error: 'Unsupported room event.' });
        if (event.type === 'instant-domain' && !player.isAdmin) return send(res, 403, { error: 'Admin access is required.' });
        if (event.type === 'hit') {
          const target = room.players.get(String(event.target || ''));
          if (!target || target.id === player.id) return send(res, 404, { error: 'Target player not found.' });
          event.damage = Math.max(0, Math.min(60, Number(event.damage) || 0));
          broadcast(room, JSON.stringify({ type: 'action', event: { ...event, from: player.id } }));
        } else {
          const radius = event.type === 'instant-domain' ? 100 : Math.max(1, Math.min(40, Number(event.radius) || 20));
          const x = Math.max(-100, Math.min(100, Number(event.x) || 0)), z = Math.max(-100, Math.min(100, Number(event.z) || 0));
          broadcast(room, JSON.stringify({ type: 'action', event: { type: 'domain', from: player.id, character: player.character, x, z, radius } }));
        }
        return send(res, 204, {});
      }
    }
    if (req.method === 'GET') {
      const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
      const file = path.resolve(ROOT, relative);
      if (!file.startsWith(`${ROOT}${path.sep}`)) return send(res, 403, { error: 'Forbidden.' });
      const ext = path.extname(file);
      if (!mime[ext] || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found.' });
      res.writeHead(200, { 'content-type': mime[ext], 'cache-control': 'no-store' });
      return fs.createReadStream(file).pipe(res);
    }
    send(res, 404, { error: 'Not found.' });
  } catch (error) {
    if (!res.headersSent) send(res, error.message === 'Invalid JSON body' ? 400 : 500, { error: error.message });
  }
});

server.listen(PORT, '0.0.0.0', () => console.log(`Cursed//District server listening on http://0.0.0.0:${PORT}`));
