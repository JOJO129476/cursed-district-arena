(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const canvas = document.createElement('canvas');
  canvas.id = 'arena';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const chars = {
    gojo: { name: 'Satoru Gojo', title: 'SPECIAL GRADE<br>LIMITLESS', color: '#75eaff', kanji: '無', skills: ['Lapse: Blue', 'Reversal: Red', 'Infinity', 'Hollow Purple'], ultimate: 'Unlimited Void', cds: [5, 6, 12, 10], speed: 8 },
    sukuna: { name: 'Ryomen Sukuna', title: 'KING OF CURSES<br>SHRINE', color: '#ff5467', kanji: '宿', skills: ['Dismantle', 'Cleave', 'Divine Flame', 'Reverse CT'], ultimate: 'Malevolent Shrine', cds: [3, 7, 11, 15], speed: 8.5 },
    yuji: { name: 'Yuji Itadori', title: 'GRADE 1 SORCERER<br>BLACK FLASH', color: '#ffbd70', kanji: '虎', skills: ['Divergent Fist', 'Manji Kick', 'Piercing Blood', 'Black Flash'], ultimate: 'Soul Resonance', cds: [5, 7, 9, 8], speed: 9 },
    megumi: { name: 'Megumi Fushiguro', title: 'TEN SHADOWS<br>SHIKIGAMI USER', color: '#aa87ff', kanji: '影', skills: ['Divine Dogs', 'Nue', 'Toad', 'Max Elephant'], ultimate: 'Chimera Garden', cds: [8, 10, 9, 13], speed: 8 },
    yuta: { name: 'Yuta Okkotsu', title: 'SPECIAL GRADE<br>RING OF RIKA', color: '#b7d5ff', kanji: '乙', skills: ['Rika: Crush', 'Cursed Speech', 'Katana Rush', 'Copy'], ultimate: 'Authentic Love', cds: [6, 8, 7, 12], speed: 8.5 },
    maki: { name: 'Maki Zenin', title: 'HEAVENLY RESTRICTION<br>WEAPON MASTER', color: '#63e2a1', kanji: '真', skills: ['Dragon-Bone', 'Spear Breaker', 'Staff Sweep', 'Heavenly Strike'], ultimate: 'Playful Cloud', cds: [5, 7, 8, 11], speed: 10 },
    nanami: { name: 'Kento Nanami', title: 'GRADE 1<br>OVERTIME', color: '#e7ca74', kanji: '七', skills: ['Ratio Strike', 'Collapse', 'Overtime', 'Blunt Blade'], ultimate: '7:3 Overtime', cds: [5, 7, 9, 10], speed: 7.5 },
    todo: { name: 'Aoi Todo', title: 'GRADE 1<br>BOOGIE WOOGIE', color: '#e18cfa', kanji: '葵', skills: ['Boogie Woogie', 'Heavy Palm', 'Clap Swap', 'Idol Punch'], ultimate: 'Vibraslap', cds: [6, 5, 8, 10], speed: 9 },
    toji: { name: 'Toji Fushiguro', title: 'ADMIN ACCESS<br>SORCERER KILLER', color: '#c4edb0', kanji: '甚', skills: ['Inventory Curse', 'Chain Rush', 'Split Soul', 'Worm Feint'], ultimate: 'Heavenly Arsenal', cds: [4, 7, 8, 10], speed: 11, admin: true },
    mahito: { name: 'Mahito', title: 'ADMIN ACCESS<br>DISASTER CURSE', color: '#a5dcff', kanji: '真人', skills: ['Idle Transfiguration', 'Body Repel', 'Soul Touch', 'Instant Spirit'], ultimate: 'Self-Embodiment', cds: [5, 7, 8, 11], speed: 8.5, admin: true }
  };
  const keys = new Set(), buildings = [], enemies = [], remotes = new Map(), particles = [], texts = [], projectiles = [], debris = [];
  let selected = 'gojo', started = false, player = { x: 0, y: 0, z: 12, vx: 0, vy: 0, vz: 0, yaw: Math.PI }, camYaw = 0, camPitch = .36;
  let health = 100, energy = 0, domain = 0, kills = 0, cooldowns = [0, 0, 0, 0];
  let jumpCount = 0, blocking = false, invulnerable = 0, attackTimer = 0, combo = 0, comboClock = 0;
  let domainTimer = 0, cinematicTimer = 0, cinematic = false, shake = 0, hitStop = 0, lastTime = performance.now(), worldTime = 0;
  let attackAnim = null, adminToken = '', adminMode = false, gameMode = 'training', room = null, eventStream = null, syncTimer = 0, roomCode = '';
  const accent = () => chars[selected].color;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.65);
    canvas.width = Math.floor(innerWidth * dpr); canvas.height = Math.floor(innerHeight * dpr);
    canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize); resize();
  function project(x, y, z) {
    const yaw = camYaw, pitch = camPitch, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const cx = player.x + Math.sin(yaw) * 9, cy = player.y + 5.3, cz = player.z + Math.cos(yaw) * 9;
    const dx = x - cx, dy = y - cy, dz = z - cz;
    const forward = dx * fx + dz * fz, side = dx * rx + dz * rz;
    const depth = forward * Math.cos(pitch) - dy * Math.sin(pitch);
    const vertical = forward * Math.sin(pitch) + dy * Math.cos(pitch);
    if (depth < .4) return null;
    const f = Math.min(innerWidth, innerHeight) * .98;
    return { x: innerWidth / 2 + side * f / depth, y: innerHeight * .48 - vertical * f / depth, depth };
  }
  function path(points, fill, stroke, width = 1) {
    const ps = points.map(p => project(p[0], p[1], p[2]));
    if (ps.some(p => !p)) return;
    ctx.beginPath(); ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function line3(a, b, color, width = 1) {
    const p = project(...a), q = project(...b); if (!p || !q) return;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  function building(x, z, w, d, h, color, sign) { buildings.push({ x, z, w, d, h, color, sign, alive: true }); }
  for (let x = -54; x <= 54; x += 24) for (let z = -54; z <= 54; z += 24) {
    if (Math.abs(x) < 20 && Math.abs(z) < 20) continue;
    building(x + rand(-3, 3), z + rand(-3, 3), rand(13, 19), rand(13, 19), rand(17, 44),
      ['#191c27', '#20212b', '#25222a', '#1d2530'][Math.floor(Math.random() * 4)],
      ['#fb365d', '#47dbea', '#f7b55c', '#9c71ff'][Math.floor(Math.random() * 4)]);
  }
  function spawnDummy() {
    enemies.length = 0;
    enemies.push({ x: 0, z: 1, hp: 100, maxHp: 100, alive: true, dummy: true, stun: 0, swing: 0, knockX: 0, knockZ: 0 });
  }
  spawnDummy();
  function burst(x, y, z, color, count = 14, velocity = 5) {
    for (let i = 0; i < count; i++) particles.push({ x, y, z, vx: rand(-velocity, velocity), vy: rand(.1, velocity), vz: rand(-velocity, velocity), life: rand(.35, .9), max: .9, color, size: rand(2, 6) });
  }
  function floatText(x, y, z, text, color = '#fff', size = 22) { texts.push({ x, y, z, text, color, size, life: .9 }); }
  function popup(title, sub = '', color = '#fff', ms = 1000) {
    const el = $('#announce'); el.style.color = color; el.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`; el.classList.add('show');
    clearTimeout(popup.timer); popup.timer = setTimeout(() => el.classList.remove('show'), ms);
  }
  function toast(text) {
    const el = $('#toast'); el.textContent = text; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 1700);
  }
  function nearest(range = 7) {
    let best = null, d = range;
    for (const e of enemies) if (e.alive) { const n = Math.hypot(e.x - player.x, e.z - player.z); if (n < d) { d = n; best = e; } }
    for (const r of remotes.values()) { const n = Math.hypot(r.x - player.x, r.z - player.z); if (r.id !== room?.id && n < d) { d = n; best = { ...r, remote: true }; } }
    return best;
  }
  function forTargets(range, callback) {
    for (const e of enemies) if (e.alive && Math.hypot(e.x - player.x, e.z - player.z) < range) callback(e);
    for (const r of remotes.values()) if (r.id !== room?.id && Math.hypot(r.x - player.x, r.z - player.z) < range) callback({ ...r, remote: true });
  }
  function hit(e, damage, force = 4, special = false) {
    if (!e) return;
    if (e.remote) {
      sendRoomEvent({ type: 'hit', target: e.id, damage });
      floatText(e.x, 2.4, e.z, Math.round(damage), '#ffd28a', 24);
      burst(e.x, 1.1, e.z, accent(), 12, 6);
      energy = clamp(energy + damage * .12, 0, 100); domain = clamp(domain + damage * .14, 0, 100);
      return;
    }
    if (!e.alive) return;
    e.hp -= damage; e.stun = special ? .45 : .16;
    const dx = e.x - player.x, dz = e.z - player.z, l = Math.hypot(dx, dz) || 1;
    e.knockX = dx / l * force; e.knockZ = dz / l * force;
    floatText(e.x, 2.4, e.z, Math.round(damage), special ? '#ffd28a' : '#fff', special ? 27 : 21);
    burst(e.x, 1.1, e.z, accent(), special ? 22 : 10, special ? 8 : 5);
    energy = clamp(energy + damage * .16, 0, 100); domain = clamp(domain + damage * .27, 0, 100);
    if (special) { hitStop = .06; shake = Math.max(shake, .17); }
    if (e.dummy) { kills++; $('#kills').textContent = kills; }
    if (e.hp <= 0) { e.alive = false; setTimeout(() => { e.hp = e.maxHp; e.alive = true; e.stun = 0; }, 1400); }
  }
  async function api(path, body) {
    const response = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = response.status === 204 ? {} : await response.json();
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  }
  async function authenticateAdmin() {
    const code = $('#admin-code').value.trim();
    try {
      const result = await api('/api/admin/unlock', { code });
      adminToken = result.token; adminMode = true; $('#admin-status').textContent = 'ADMIN VERIFIED';
      $('#admin-status').style.color = '#8ff4c1'; $('#admin-code').value = '';
      renderRoster(); toast('ADMIN ACCESS ENABLED · DOMAIN READY');
    } catch (error) {
      $('#admin-status').textContent = error.message; $('#admin-status').style.color = '#ff7183';
    }
  }
  async function connectRoom(action) {
    const button = action === 'host' ? $('#host-room') : $('#join-room'), code = $('#room-code').value.trim().toUpperCase();
    button.disabled = true;
    try {
      if (action === 'join' && !/^[A-F0-9]{6}$/.test(code)) throw new Error('Enter a valid six-character room code.');
      const path = action === 'host' ? '/api/rooms' : `/api/rooms/${code}/join`;
      room = await api(path, { name: chars[selected].name, character: selected, adminToken });
      roomCode = room.code; gameMode = 'online';
      player.x = room.x ?? 0; player.z = room.z ?? 12; player.vx = player.vz = 0;
      $('#room-code').value = roomCode; $('#room-label').textContent = roomCode;
      $('#mode-label').textContent = 'ONLINE · ROOM'; $('#kills-label').textContent = 'PLAYERS';
      remotes.clear(); for (const r of room.players || []) if (r.id !== room.id) remotes.set(r.id, r);
      eventStream?.close();
      eventStream = new EventSource(`/api/rooms/${roomCode}/events?token=${encodeURIComponent(room.token)}`);
      eventStream.onmessage = event => {
        const message = JSON.parse(event.data);
        if (message.type === 'players') {
          remotes.clear(); for (const p of message.players) if (p.id !== room.id) remotes.set(p.id, p);
          $('#kills').textContent = remotes.size;
        } else if (message.type === 'action') {
          if (message.event.type === 'hit' && message.event.target === room.id) {
            health = clamp(health - message.event.damage, 0, 100);
            energy = clamp(energy + message.event.damage * .25, 0, 100); domain = clamp(domain + message.event.damage * .2, 0, 100);
            shake = Math.max(shake, .16); burst(player.x, 1.2, player.z, '#ff5467', 14, 6);
            if (health <= 0) { health = 100; toast('KNOCKED OUT · RESPAWNING'); }
          } else if (message.event.type === 'domain' && message.event.from !== room.id && Math.hypot(player.x - message.event.x, player.z - message.event.z) < message.event.radius) {
            health = clamp(health - 24, 0, 100); shake = .3; burst(player.x, 2, player.z, '#b78aff', 36, 10);
            popup('DOMAIN HIT', chars[message.event.character]?.ultimate || 'SURE-HIT', '#d2a4ff', 1400);
          }
        }
      };
      eventStream.onerror = () => { if (gameMode === 'online') toast('ROOM CONNECTION LOST · CHECK SERVER'); };
      startGame();
    } catch (error) { toast(error.message); }
    finally { button.disabled = false; }
  }
  function sendRoomEvent(event) {
    if (room && gameMode === 'online') api(`/api/rooms/${roomCode}/action`, { token: room.token, event }).catch(error => toast(error.message));
  }
  function syncRoom(dt) {
    if (!room || gameMode !== 'online') return;
    syncTimer += dt; if (syncTimer < .075) return; syncTimer = 0;
    api(`/api/rooms/${roomCode}/state`, {
      token: room.token, name: chars[selected].name, character: selected,
      x: player.x, y: player.y, z: player.z, yaw: player.yaw, health
    }).catch(error => { toast(error.message); eventStream?.close(); room = null; });
  }
  function renderRoster() {
    const roster = $('#roster'); roster.innerHTML = '';
    const entries = Object.entries(chars);
    $('#roster-count').textContent = `${entries.filter(([, c]) => !c.admin || adminMode).length} AVAILABLE`;
    for (const [id, data] of entries) {
      const locked = data.admin && !adminMode, card = document.createElement('button');
      card.type = 'button'; card.className = `fighter${id === selected ? ' active' : ''}${locked ? ' locked' : ''}`;
      card.dataset.id = id; card.dataset.kanji = data.kanji; card.style.setProperty('--accent', data.color);
      card.innerHTML = `<span class="num">${locked ? 'ADMIN ONLY' : `${String(entries.findIndex(x => x[0] === id) + 1).padStart(2, '0')} / ${data.title.split('<br>')[0]}`}</span><strong>${data.name}</strong><small>${data.skills[0]} · ${data.skills[1]}</small>`;
      card.addEventListener('click', () => {
        if (locked) { toast('ADMIN ACCESS REQUIRED'); return; }
        selected = id; renderRoster(); updatePreview();
      });
      roster.append(card);
    }
    updatePreview();
  }
  function updatePreview() {
    const data = chars[selected], preview = $('#preview');
    preview.style.setProperty('--accent', data.color); preview.dataset.kanji = data.kanji;
    $('#preview-name').textContent = data.name; $('#preview-title').textContent = data.title.replace('<br>', ' · ');
    $('#preview-domain').textContent = data.ultimate;
    $('#start').textContent = gameMode === 'online' ? 'Start online match ↗' : 'Enter training ↗';
  }
  function forward() { return { x: Math.sin(player.yaw), z: Math.cos(player.yaw) }; }
  function melee() {
    if (!started || attackTimer > 0 || cinematic) return;
    combo = comboClock > 0 ? combo % 4 + 1 : 1; comboClock = 1; attackTimer = .3;
    attackAnim = { time: 0, duration: combo === 4 ? .46 : .34, combo, hit: false };
    energy = clamp(energy + 6, 0, 100);
    if (combo === 4) { popup('BLACK IMPACT', 'COMBO FINISHER', accent(), 520); shake = .22; }
  }
  function shoot(color, damage, range, size, explosive = false, dir = forward()) {
    projectiles.push({ x: player.x + dir.x * 1.4, y: 1.5, z: player.z + dir.z * 1.4, vx: dir.x * 34, vz: dir.z * 34, color, damage, range, travelled: 0, size, explosive });
  }
  function cast(i) {
    if (!started || cinematic) return;
    if (cooldowns[i] > 0) { toast(`${chars[selected].skills[i]} · ${cooldowns[i].toFixed(1)}s`); return; }
    if (energy < 12) { toast('NOT ENOUGH CURSED ENERGY'); return; }
    const f = forward(), target = nearest(32); energy = Math.max(0, energy - 12); cooldowns[i] = chars[selected].cds[i]; domain = clamp(domain + 7, 0, 100);
    if (selected === 'gojo') {
      if (i === 0) { forTargets(11, e => { if (!e.remote) { e.x += (player.x - e.x) * .24; e.z += (player.z - e.z) * .24; } hit(e, 19, 0, true); }); popup('LAPSE: BLUE', 'COLLAPSE', accent(), 700); burst(player.x + f.x * 5, 1.2, player.z + f.z * 5, '#50ddff', 40, 10); }
      if (i === 1) { shoot('#ff3559', 23, 38, .85, true); popup('REVERSAL: RED', 'REPULSION', accent(), 650); }
      if (i === 2) { invulnerable = 3.3; burst(player.x, 1, player.z, '#5de7ef', 30, 5); toast('INFINITY BARRIER · 3.3s'); }
      if (i === 3) { shoot('#ab6bff', 43, 42, 1.3, true); popup('HOLLOW PURPLE', 'ERASURE', accent(), 700); }
    } else if (selected === 'sukuna') {
      if (i === 0) { forTargets(29, e => hit(e, 17, 5, true)); popup('DISMANTLE', 'SLICE THROUGH SPACE', accent(), 650); }
      if (i === 1) { if (target) { player.x += f.x * Math.min(5, Math.hypot(target.x - player.x, target.z - player.z) - 1); player.z += f.z * Math.min(5, Math.hypot(target.x - player.x, target.z - player.z) - 1); for (let n = 0; n < 4; n++) setTimeout(() => hit(target, 9, 5, n === 3), n * 100); } popup('CLEAVE', '', accent(), 500); }
      if (i === 2) { setTimeout(() => shoot('#ff932d', 40, 30, 1.3, true), 300); popup('DIVINE FLAME', 'FUGA', accent(), 650); }
      if (i === 3) { health = clamp(health + 34, 0, 100); burst(player.x, 1, player.z, '#ff5467', 30, 5); toast('REVERSE CURSED TECHNIQUE · +34 VITALITY'); }
    } else if (selected === 'yuji') {
      if (i === 0) { if (target) { hit(target, 17, 5, true); setTimeout(() => hit(target, 19, 7, true), 350); } }
      if (i === 1) { invulnerable = 1.2; if (target) hit(target, 27, 9, true); popup('MANJI KICK', 'COUNTER', accent(), 600); }
      if (i === 2) { shoot('#bd4d70', 22, 38, .42); popup('PIERCING BLOOD', '', accent(), 550); }
      if (i === 3) { if (target) { player.x += f.x * Math.min(6, Math.hypot(target.x - player.x, target.z - player.z) - 1); player.z += f.z * Math.min(6, Math.hypot(target.x - player.x, target.z - player.z) - 1); hit(target, 42, 10, true); } burst(player.x, 1.2, player.z, '#ff365d', 38, 10); popup('BLACK FLASH', 'DISTORTION × 2.5', accent(), 700); }
    } else if (selected === 'megumi') {
      if (i === 0 && target) hit(target, 27, 7, true);
      if (i === 1 && target) { hit(target, 23, 5, true); burst(target.x, 2, target.z, '#75eaff', 20, 9); }
      if (i === 2 && target) { hit(target, 12, 0); player.x += (target.x - player.x) * -.12; player.z += (target.z - player.z) * -.12; }
      if (i === 3) { forTargets(12, e => hit(e, 34, 5, true)); burst(player.x, 6, player.z, '#b8c5dd', 32, 12); popup('MAX ELEPHANT', '', accent(), 600); }
      burst(player.x + f.x, 1.5, player.z + f.z, '#8271d2', 18, 6);
    } else {
      const damage = selected === 'toji' || selected === 'mahito' ? [22, 27, 31, 38][i] : [17, 20, 24, 32][i];
      if (target && i !== 3) hit(target, damage, [5, 7, 8, 10][i], true);
      if (i === 3) {
        forTargets(11, e => hit(e, damage, 8, true));
      }
      if (selected === 'todo' && i === 0 && target) {
        const oldX = player.x, oldZ = player.z; player.x = target.x; player.z = target.z; target.x = oldX; target.z = oldZ;
      }
      if (selected === 'nanami' && i === 2) energy = clamp(energy + 20, 0, 100);
      if (selected === 'maki' || selected === 'toji') { player.x += f.x * (i === 3 ? 5 : 2); player.z += f.z * (i === 3 ? 5 : 2); }
      burst(player.x + f.x * 2, 1.4, player.z + f.z * 2, accent(), 24, 8);
      popup(chars[selected].skills[i], i === 3 ? 'CURSED TECHNIQUE' : '', accent(), 550);
    }
  }
  function domainCast() {
    if (!started || cinematic) return;
    if (domain < 100 && !adminMode) { toast(`DOMAIN INCOMPLETE · ${Math.floor(domain)}%`); return; }
    domain = 0; cinematic = true; cinematicTimer = 2.45;
    const data = chars[selected], cin = $('#cinematic');
    cin.style.setProperty('--accent', data.color);
    $('#cine-copy').innerHTML = `<div class="kanji">${data.kanji}</div><h2>Domain Expansion</h2><p>${data.ultimate}</p>`;
    cin.classList.add('show'); $('#domain-label').textContent = 'A SURE-HIT IS GUARANTEED'; $('#domain-flash').classList.add('active');
    popup('DOMAIN EXPANSION', data.ultimate, data.color, 1800);
  }
  function startGame() {
    if (started) return;
    started = true;
    $('#select-screen').style.display = 'none'; $('#hud').classList.add('visible'); $('#hint').classList.add('visible');
    $('#mode-label').textContent = gameMode === 'online' ? 'ONLINE · ROOM' : 'TRAINING · DUMMY';
    $('#kills-label').textContent = gameMode === 'online' ? 'PLAYERS' : 'DUMMY HITS';
    $('#room-label').textContent = gameMode === 'online' ? roomCode : 'OFFLINE';
    makeSkills(); $('#admin-domain').classList.toggle('visible', adminMode);
    toast(gameMode === 'online' ? `ROOM ${roomCode} · ${remotes.size + 1} PLAYER(S)` : 'TRAINING MODE · HIT THE DUMMY');
  }
  function makeSkills() {
    const data = chars[selected], el = $('#skills'); el.innerHTML = '';
    data.skills.forEach((s, i) => { const d = document.createElement('div'); d.className = 'skill'; d.id = `skill${i}`; d.innerHTML = `<div class="key">${i + 1}</div><div class="skillname">${s}</div><div class="cd"></div>`; el.append(d); });
    const d = document.createElement('div'); d.className = 'skill ultimate'; d.id = 'skill4'; d.innerHTML = `<div class="key">${adminMode ? 'G · ADMIN' : 'G · DOMAIN'}</div><div class="skillname">${data.ultimate}</div><div class="cd"></div>`; el.append(d);
    $('#player-name').textContent = data.name; $('#player-title').innerHTML = data.title;
  }
  renderRoster();
  if (location.hostname.endsWith('.github.io')) {
    $('#online-toggle').hidden = true;
    $('#admin-toggle').hidden = true;
  }
  $('#start').addEventListener('click', startGame);
  $('#online-toggle').addEventListener('click', () => {
    const controls = $('#room-controls'), enabled = !controls.classList.contains('visible');
    controls.classList.toggle('visible', enabled); $('#online-toggle').classList.toggle('selected', enabled);
    if (enabled) toast('CREATE A ROOM OR ENTER A SIX-CHARACTER CODE');
  });
  $('#host-room').addEventListener('click', () => connectRoom('host'));
  $('#join-room').addEventListener('click', () => connectRoom('join'));
  $('#admin-toggle').addEventListener('click', () => $('#admin-panel').classList.toggle('visible'));
  $('#admin-unlock').addEventListener('click', authenticateAdmin);
  $('#admin-code').addEventListener('keydown', e => { if (e.key === 'Enter') authenticateAdmin(); });
  $('#admin-domain').addEventListener('click', () => { if (adminMode) { domain = 100; domainCast(); } });
  addEventListener('keydown', e => {
    keys.add(e.code);
    if (e.code === 'Space') { e.preventDefault(); jump(); }
    if (/^Digit[1-4]$/.test(e.code)) cast(Number(e.code.slice(-1)) - 1);
    if (e.code === 'KeyG') domainCast();
    if (e.code === 'KeyH' && adminMode) { domain = 100; domainCast(); }
    if (e.code === 'KeyF') blocking = true;
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyF') blocking = false; });
  addEventListener('mousedown', e => { if (e.button === 0 && started) { if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); melee(); } });
  addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { camYaw -= e.movementX * .0022; camPitch = clamp(camPitch + e.movementY * .0014, -.16, .43); } });
  function jump() {
    if (!started) return;
    if (jumpCount < 2) { player.vy = jumpCount === 0 ? 9.8 : 9; jumpCount++; if (jumpCount === 2) { const f = forward(); player.vx += f.x * 5; player.vz += f.z * 5; burst(player.x, .7, player.z, accent(), 13, 5); } }
  }
  function update(dt) {
    worldTime += dt;
    if (!started) return;
    const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
    const f = { x: -sy, z: -cy }, r = { x: cy, z: -sy };
    let mx = 0, mz = 0;
    if (keys.has('KeyW')) { mx += f.x; mz += f.z; } if (keys.has('KeyS')) { mx -= f.x; mz -= f.z; }
    if (keys.has('KeyD')) { mx += r.x; mz += r.z; } if (keys.has('KeyA')) { mx -= r.x; mz -= r.z; }
    const ml = Math.hypot(mx, mz); if (ml) { mx /= ml; mz /= ml; player.yaw = Math.atan2(mx, mz); }
    const speed = chars[selected].speed * (keys.has('ShiftLeft') ? 1.72 : 1), drag = Math.exp(-8 * dt);
    player.vx = player.vx * drag + mx * speed * (1 - drag); player.vz = player.vz * drag + mz * speed * (1 - drag);
    player.x = clamp(player.x + player.vx * dt, -95, 95); player.z = clamp(player.z + player.vz * dt, -95, 95);
    if (player.y > 0 || player.vy > 0) { player.vy -= 22 * dt; player.y += player.vy * dt; if (player.y <= 0) { player.y = player.vy = 0; jumpCount = 0; } }
    if (attackTimer > 0) attackTimer -= dt; if (comboClock > 0) comboClock -= dt; else combo = 0;
    if (attackAnim) {
      attackAnim.time += dt;
      if (!attackAnim.hit && attackAnim.time >= attackAnim.duration * .38) {
        attackAnim.hit = true; const target = nearest(5.2);
        if (target) hit(target, [10, 12, 14, 25][attackAnim.combo - 1], attackAnim.combo === 4 ? 8 : 4, attackAnim.combo === 4);
        const f = forward();
        burst(player.x + f.x * 1.4, 1.45, player.z + f.z * 1.4, accent(), attackAnim.combo === 4 ? 22 : 9, attackAnim.combo === 4 ? 8 : 4);
      }
      if (attackAnim.time >= attackAnim.duration) attackAnim = null;
    }
    if (invulnerable > 0) invulnerable -= dt;
    cooldowns = cooldowns.map(n => Math.max(0, n - dt));
    energy = clamp(energy + dt * .34, 0, 100);
    if ((keys.has('ShiftLeft') || keys.has('ShiftRight')) && ml && Math.random() < dt * 14) burst(player.x, .3, player.z, accent(), 1, 1);
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = player.x - e.x, dz = player.z - e.z, d = Math.hypot(dx, dz) || 1;
      if (e.stun > 0) { e.stun -= dt; e.x += e.knockX * dt; e.z += e.knockZ * dt; e.knockX *= Math.exp(-4 * dt); e.knockZ *= Math.exp(-4 * dt); continue; }
      if (!e.dummy && d > 1.8 && d < 56 && domainTimer <= 0) { e.x += dx / d * dt * 1.7; e.z += dz / d * dt * 1.7; }
      e.swing += dt * 3;
      e.attack = (e.attack || 0) - dt;
      if (!e.dummy && d < 2 && e.attack <= 0) {
        e.attack = 1.3;
        if (invulnerable <= 0 && !blocking) { health = clamp(health - 7, 0, 100); energy = clamp(energy + 9, 0, 100); domain = clamp(domain + 4, 0, 100); floatText(player.x, 2.5, player.z, '−7', '#ff5770'); shake = .12; if (!health) { health = 65; popup('REINFORCEMENTS', 'THE CURTAIN HOLDS', accent(), 1400); } }
        else { energy = clamp(energy + 6, 0, 100); domain = clamp(domain + 4, 0, 100); }
      }
    }
    for (const p of projectiles) {
      p.x += p.vx * dt; p.z += p.vz * dt; p.travelled += Math.hypot(p.vx, p.vz) * dt;
      const localTarget = enemies.find(e => e.alive && Math.hypot(e.x - p.x, e.z - p.z) < 1.7);
      const remoteTarget = localTarget ? null : [...remotes.values()].find(e => e.id !== room?.id && Math.hypot(e.x - p.x, e.z - p.z) < 1.7);
      if (localTarget || remoteTarget) {
        hit(localTarget || { ...remoteTarget, remote: true }, p.damage, 10, true);
        if (p.explosive) forTargets(6, e => { if (e.remote ? e.id !== remoteTarget?.id : e !== localTarget) hit(e, p.damage * .6, 6, true); });
        p.dead = true;
      }
      if (p.travelled > p.range) { if (p.explosive) burst(p.x, 1, p.z, p.color, 28, 8); p.dead = true; }
      if (!p.dead) for (const b of buildings) if (b.alive && Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2 && p.y < b.h) { destroy(b); p.dead = true; break; }
    }
    for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].dead) projectiles.splice(i, 1);
    if (cinematic) {
      cinematicTimer -= dt;
      if (cinematicTimer <= 0) {
        cinematic = false; $('#cinematic').classList.remove('show'); $('#domain-flash').classList.remove('active'); domainTimer = 9;
        if (gameMode === 'online') sendRoomEvent({ type: adminMode ? 'instant-domain' : 'domain', x: player.x, z: player.z, radius: 22 });
        for (const e of enemies) if (e.alive && dist2(e, player) < (selected === 'sukuna' ? 34 : 23)) { e.stun = 2.3; hit(e, selected === 'sukuna' ? 48 : 38, 0, true); }
        burst(player.x, 2, player.z, accent(), 85, 15); popup(chars[selected].ultimate, 'SURE-HIT ACTIVE', accent(), 1700);
      }
    }
    if (domainTimer > 0) { domainTimer -= dt; if (Math.random() < .32) for (const e of enemies) if (e.alive && dist2(e, player) < 28) hit(e, 1.4, 0, true); }
    for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 5 * dt; }
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
    for (const t of texts) { t.life -= dt; t.y += dt * 1.5; }
    for (let i = texts.length - 1; i >= 0; i--) if (texts[i].life <= 0) texts.splice(i, 1);
    if (shake > 0) shake = Math.max(0, shake - dt * .8);
    syncRoom(dt);
  }
  function destroy(b) {
    if (!b.alive) return; b.alive = false; burst(b.x, b.h * .65, b.z, '#ff8559', 40, 13); shake = .45; toast('STRUCTURE BREACHED');
    for (let i = 0; i < 10; i++) debris.push({ x: b.x + rand(-b.w / 2, b.w / 2), y: b.h * rand(.25, .75), z: b.z + rand(-b.d / 2, b.d / 2), vx: rand(-5, 5), vy: rand(3, 11), vz: rand(-5, 5), life: 3 });
  }
  function updateHUD() {
    $('#health-fill').style.width = `${health}%`; $('#health-text').textContent = `${Math.round(health)} / 100`;
    $('#energy-fill').style.width = `${energy}%`; $('#energy-text').textContent = `${Math.round(energy)} / 100`;
    $('#domain-fill').style.width = `${domain}%`; $('#domain-text').textContent = `${Math.round(domain)}%`;
    for (let i = 0; i < 4; i++) { const el = $(`#skill${i}`); if (!el) continue; el.classList.toggle('cooling', cooldowns[i] > 0); el.querySelector('.cd').textContent = cooldowns[i] > 0 ? cooldowns[i].toFixed(1) : ''; }
    if ($('#skill4')) $('#skill4').classList.toggle('ready', domain >= 100);
  }
  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, innerHeight);
    grad.addColorStop(0, '#090b16'); grad.addColorStop(.55, '#171421'); grad.addColorStop(1, '#28212a');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, innerWidth, innerHeight);
    const moon = ctx.createRadialGradient(innerWidth * .77, innerHeight * .14, 2, innerWidth * .77, innerHeight * .14, innerWidth * .27);
    moon.addColorStop(0, 'rgba(255,66,103,.20)'); moon.addColorStop(1, 'rgba(255,30,70,0)');
    ctx.fillStyle = moon; ctx.fillRect(0, 0, innerWidth, innerHeight);
    // Neon skyline silhouettes behind the playable street.
    for (let i = 0; i < 36; i++) {
      const x = (i / 36) * innerWidth, h = 30 + ((i * 43) % 120), w = innerWidth / 40;
      ctx.fillStyle = i % 4 === 0 ? '#191722' : '#11131d'; ctx.fillRect(x, innerHeight * .35 - h, w, h + innerHeight * .2);
    }
  }
  function drawGround() {
    path([[-110, 0, -110], [110, 0, -110], [110, 0, 110], [-110, 0, 110]], '#202027');
    path([[-9.5, .02, -110], [9.5, .02, -110], [9.5, .02, 110], [-9.5, .02, 110]], '#14181e');
    path([[-110, .02, -9.5], [110, .02, -9.5], [110, .02, 9.5], [-110, .02, 9.5]], '#14181e');
    for (let n = -96; n <= 96; n += 12) {
      line3([n, .035, -100], [n, .035, 100], 'rgba(230,204,143,.25)', .8);
      line3([-100, .035, n], [100, .035, n], 'rgba(230,204,143,.25)', .8);
    }
    for (const s of [-1, 1]) for (let n = -7; n <= 7; n += 2) {
      path([[n - .45, .05, s * 10], [n + .45, .05, s * 10], [n + .45, .05, s * 14], [n - .45, .05, s * 14]], '#aaa9a5');
      path([[s * 10, .05, n - .45], [s * 14, .05, n - .45], [s * 14, .05, n + .45], [s * 10, .05, n + .45]], '#aaa9a5');
    }
  }
  function drawBuilding(b) {
    if (!b.alive) return;
    const { x, z, w, d, h } = b, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    const faces = [
      { pts: [[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]], side: 0 },
      { pts: [[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]], side: 1 },
      { pts: [[x1, 0, z1], [x0, 0, z1], [x0, h, z1], [x1, h, z1]], side: 2 },
      { pts: [[x0, 0, z1], [x0, 0, z0], [x0, h, z0], [x0, h, z1]], side: 3 }
    ].map(f => ({ ...f, dep: f.pts.reduce((a, p) => a + (project(...p)?.depth || 0), 0) / 4 })).sort((a, b) => b.dep - a.dep);
    for (const face of faces) {
      const tint = face.side % 2 ? .72 : 1, color = shade(b.color, tint);
      path(face.pts, color, 'rgba(7,8,14,.8)', 1);
      const isZFace = face.side === 0 || face.side === 2;
      const faceVisible = isZFace ? (face.side === 0 ? Math.cos(camYaw) < .35 : Math.cos(camYaw) > -.35) : (face.side === 1 ? Math.sin(camYaw) < .35 : Math.sin(camYaw) > -.35);
      if (!faceVisible) continue;
      const cols = Math.max(2, Math.floor((isZFace ? w : d) / 2.3)), rows = Math.floor(h / 3.1);
      for (let row = 1; row < rows; row++) for (let col = 0; col < cols; col++) {
        const u = (col + .5) / cols, yy = row * 2.75;
        let px, pz;
        if (isZFace) { px = face.side === 0 ? x0 + u * w : x1 - u * w; pz = face.side === 0 ? z0 - .035 : z1 + .035; }
        else { px = face.side === 3 ? x0 - .035 : x1 + .035; pz = face.side === 3 ? z1 - u * d : z0 + u * d; }
        const p = project(px, yy, pz); if (!p) continue;
        const size = clamp(29 / p.depth, .6, 5);
        ctx.fillStyle = ((col * 5 + row * 7 + Math.floor(x + z)) % 5 === 0) ? 'rgba(38,42,52,.9)' : b.sign;
        ctx.globalAlpha = ((col + row + Math.floor(Math.abs(x))) % 4 === 0) ? .65 : .26;
        ctx.fillRect(p.x - size, p.y - size * 1.35, size * 1.7, size * 1.3); ctx.globalAlpha = 1;
      }
    }
    path([[x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]], '#33313c', 'rgba(255,255,255,.07)');
    const sign = project(x, h * .54, z + d / 2 + .08);
    if (sign && sign.depth < 65) { ctx.globalAlpha = .8; ctx.fillStyle = b.sign; ctx.shadowColor = b.sign; ctx.shadowBlur = 18; ctx.fillRect(sign.x - 22, sign.y - 5, 44, 11); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
  }
  function shade(hex, mult) {
    const n = parseInt(hex.slice(1), 16), r = clamp(((n >> 16) & 255) * mult, 0, 255), g = clamp(((n >> 8) & 255) * mult, 0, 255), b = clamp((n & 255) * mult, 0, 255);
    return `rgb(${r},${g},${b})`;
  }
  function drawFigure(x, y, z, color, isEnemy = false, angle = 0, glow = false, entity = null) {
    const foot = project(x, y, z); if (!foot) return;
    const head = project(x, y + (isEnemy ? 2 : 2.35), z); if (!head) return;
    const s = clamp(105 / foot.depth, .42, 2.1), height = Math.abs(foot.y - head.y);
    ctx.save(); ctx.translate(foot.x, foot.y); ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 1, height * .32, height * .10, 0, 0, TAU); ctx.fill();
    if (glow) { const halo = ctx.createRadialGradient(0, -height * .55, 1, 0, -height * .55, height * .8); halo.addColorStop(0, `${color}66`); halo.addColorStop(1, `${color}00`); ctx.fillStyle = halo; ctx.fillRect(-height, -height * 1.45, height * 2, height * 1.8); }
    ctx.lineWidth = Math.max(1, 2.4 * s); ctx.lineCap = 'round';
    const swing = isEnemy ? Math.sin(worldTime * 4 + x) * .12 : (keys.size ? Math.sin(worldTime * 13) * .18 : Math.sin(worldTime * 2) * .025);
    const characterId = entity?.character || selected;
    const dummy = entity?.dummy;
    ctx.strokeStyle = dummy ? '#927a4e' : isEnemy ? '#504353' : (characterId === 'gojo' ? '#18243b' : characterId === 'megumi' ? '#222332' : '#38232d');
    ctx.beginPath(); ctx.moveTo(-height * .1, -height * .32); ctx.lineTo(-height * .13 + swing * height, 0); ctx.moveTo(height * .1, -height * .32); ctx.lineTo(height * .13 - swing * height, 0); ctx.stroke();
    ctx.fillStyle = dummy ? '#b49560' : isEnemy ? '#514252' : ctx.strokeStyle; ctx.fillRect(-height * .17, -height * .76, height * .34, height * .45);
    ctx.fillStyle = color; ctx.fillRect(-height * .18, -height * .69, height * .36, height * .09);
    ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.moveTo(-height * .17, -height * .68); ctx.lineTo(-height * .28 - swing * height, -height * .38); ctx.moveTo(height * .17, -height * .68); ctx.lineTo(height * .29 + swing * height, -height * .4); ctx.stroke();
    ctx.fillStyle = dummy ? '#c1a06a' : isEnemy ? '#30242f' : (characterId === 'gojo' ? '#d9e7f2' : characterId === 'sukuna' ? '#21181d' : characterId === 'yuji' ? '#8e3833' : '#17151f');
    ctx.beginPath(); ctx.arc(0, -height * .86, height * .14, 0, TAU); ctx.fill();
    if (isEnemy) { ctx.fillStyle = '#ff3c65'; ctx.shadowColor = '#ff164d'; ctx.shadowBlur = 9; ctx.fillRect(-height * .09, -height * .88, height * .045, height * .035); ctx.fillRect(height * .05, -height * .88, height * .045, height * .035); ctx.shadowBlur = 0; }
    else if (characterId === 'gojo') { ctx.fillStyle = '#151824'; ctx.fillRect(-height * .14, -height * .9, height * .28, height * .07); ctx.fillStyle = '#8ff4ff'; ctx.fillRect(-height * .1, -height * .88, height * .2, height * .025); }
    if (isEnemy) {
      const hp = clamp((entity?.hp ?? entity?.health ?? 100) / (entity?.maxHp || 100), 0, 1), p = project(x, 2.8, z);
      if (p && p.depth < 30) {
        ctx.fillStyle = '#17131c'; ctx.fillRect(p.x - 18 * s, p.y, 36 * s, 4 * s);
        ctx.fillStyle = dummy ? '#e2ba6e' : '#ff405e'; ctx.fillRect(p.x - 18 * s, p.y, 36 * s * hp, 4 * s);
        ctx.fillStyle = '#eee8e0'; ctx.textAlign = 'center'; ctx.font = `700 ${Math.max(9, 9 * s)}px sans-serif`;
        ctx.fillText(dummy ? 'TRAINING DUMMY' : (entity?.name || 'CURSE'), p.x, p.y - 5 * s);
      }
    }
    if (!isEnemy && entity?.name) { ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '700 11px sans-serif'; ctx.fillText(entity.name, 0, -height * 1.12); }
    ctx.restore();
  }
  function drawStreetProps() {
    // Subway station mouth and its cyan-lit canopy.
    path([[-5, .1, -26], [5, .1, -26], [5, .1, -31], [-5, .1, -31]], '#111a22', '#5ad9e8');
    const sign = project(0, 3.3, -30); if (sign) { ctx.fillStyle = '#2cdbeb'; ctx.shadowColor = '#25d6ea'; ctx.shadowBlur = 15; ctx.fillRect(sign.x - 34, sign.y - 5, 68, 10); ctx.shadowBlur = 0; }
    // Distant elevated rail viaduct.
    path([[-34, 10, -62], [34, 10, -62], [34, 10.8, -62], [-34, 10.8, -62]], '#46414b');
    for (let x = -32; x <= 32; x += 8) path([[x - .3, 0, -61.7], [x + .3, 0, -61.7], [x + .3, 10, -61.7], [x - .3, 10, -61.7]], '#3d3942');
    // Broken cars and scattered concrete.
    for (let i = 0; i < 12; i++) {
      const x = -44 + i * 8.2, z = (i % 2 ? -13 : 13);
      const p = project(x, .8, z); if (!p) continue; const s = clamp(85 / p.depth, .35, 2);
      ctx.fillStyle = ['#713c48', '#3d515d', '#73583f'][i % 3]; ctx.fillRect(p.x - 28 * s, p.y - 15 * s, 56 * s, 25 * s);
      ctx.fillStyle = '#202b36'; ctx.fillRect(p.x - 13 * s, p.y - 21 * s, 30 * s, 12 * s);
    }
  }
  function drawEffects() {
    if (attackAnim) {
      const q = project(player.x, player.y + 1.35, player.z);
      if (q) {
        const progress = clamp(attackAnim.time / attackAnim.duration, 0, 1), size = clamp(125 / q.depth, 20, 130);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.sin(progress * Math.PI) * .9;
        ctx.strokeStyle = attackAnim.combo === 4 ? '#ff477b' : accent(); ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18;
        ctx.lineWidth = attackAnim.combo === 4 ? 5 : 3; ctx.beginPath();
        const a = -Math.PI * .83 + progress * .45;
        ctx.arc(q.x, q.y, size, a, a + Math.PI * 1.15); ctx.stroke();
        if (attackAnim.combo === 4) { ctx.strokeStyle = '#f6f1ff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(q.x, q.y, size * 1.14, a + .2, a + Math.PI * .95); ctx.stroke(); }
        ctx.restore();
      }
    }
    for (const p of projectiles) {
      const q = project(p.x, p.y, p.z); if (!q) continue; const r = clamp(90 * p.size / q.depth, 3, 42);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowBlur = r * 2; ctx.shadowColor = p.color; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill(); ctx.restore();
    }
    for (const p of particles) { const q = project(p.x, p.y, p.z); if (!q) continue; ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = p.size * 3; ctx.fillRect(q.x - p.size / 2, q.y - p.size / 2, p.size, p.size); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
    for (const t of texts) { const q = project(t.x, t.y, t.z); if (!q) continue; ctx.globalAlpha = clamp(t.life * 1.7, 0, 1); ctx.textAlign = 'center'; ctx.font = `900 ${t.size}px "Barlow Condensed",sans-serif`; ctx.lineWidth = 3; ctx.strokeStyle = '#09090f'; ctx.strokeText(t.text, q.x, q.y); ctx.fillStyle = t.color; ctx.fillText(t.text, q.x, q.y); ctx.globalAlpha = 1; }
    for (const d of debris) { d.life -= .016; d.vy -= .25; d.x += d.vx * .016; d.y += d.vy * .016; d.z += d.vz * .016; const q = project(d.x, d.y, d.z); if (q) { ctx.fillStyle = '#62565b'; ctx.fillRect(q.x - 5, q.y - 5, 10, 10); } }
    for (let i = debris.length - 1; i >= 0; i--) if (debris[i].life <= 0) debris.splice(i, 1);
  }
  function render() {
    ctx.setTransform(Math.min(devicePixelRatio || 1, 1.65), 0, 0, Math.min(devicePixelRatio || 1, 1.65), 0, 0);
    ctx.save();
    if (shake > .015) ctx.translate(rand(-shake, shake) * 35, rand(-shake, shake) * 28);
    drawBackground(); drawGround(); drawStreetProps();
    for (const b of buildings.slice().sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z))) drawBuilding(b);
    if (started) {
      const actors = [
        ...enemies.filter(e => e.alive).map(e => ({ x: e.x, z: e.z, e })),
        ...[...remotes.values()].filter(r => r.id !== room?.id).map(r => ({ x: r.x, z: r.z, remote: r })),
        { x: player.x, z: player.z, p: true }
      ].sort((a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z));
      for (const a of actors) {
        if (a.p) drawFigure(player.x, player.y, player.z, accent(), false, -player.yaw, invulnerable > 0 || blocking);
        else if (a.remote) drawFigure(a.remote.x, a.remote.y || 0, a.remote.z, chars[a.remote.character]?.color || '#75eaff', false, -a.remote.yaw, false, a.remote);
        else drawFigure(a.e.x, 0, a.e.z, a.e.dummy ? '#d2ad6c' : '#806378', true, Math.atan2(player.x - a.e.x, player.z - a.e.z), false, a.e);
      }
    }
    drawEffects(); ctx.restore();
    const vignette = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, innerHeight * .22, innerWidth / 2, innerHeight / 2, innerHeight * .82);
    vignette.addColorStop(0, 'rgba(3,4,10,0)'); vignette.addColorStop(1, 'rgba(3,4,10,.4)'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, innerWidth, innerHeight);
    if (blocking) { ctx.strokeStyle = 'rgba(107,230,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(innerWidth / 2, innerHeight * .48, 37, 0, TAU); ctx.stroke(); }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min((now - lastTime) / 1000, .05); lastTime = now;
    if (hitStop > 0) { hitStop -= dt; dt *= .1; }
    update(dt); render(); if (started) updateHUD();
  }
  requestAnimationFrame(frame);
})();
