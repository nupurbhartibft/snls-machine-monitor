{
const $ = id => document.getElementById(id);
const LIM = {vib:[0.108,0.138], tmp:[46,51]};
const STATE = {0:['Normal','s0'],1:['Warning','s1'],2:['Danger','s2'],3:['Sensor fault','s3']};
const TZ = 'Asia/Kolkata';
let cfg = {chan:'', key:''}, feeds = [], timer = null;

try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem('snlsCfg') || '{}')); } catch(e){}
$('chan').value = cfg.chan; $('key').value = cfg.key;
if (!cfg.chan) $('setBox').open = true;

const pad = n => String(n).padStart(2,'0');
const tsStr = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const hms = d => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const num = v => { const x = parseFloat(v); return isFinite(x) ? x : null; };

function url(path, params){
  const p = new URLSearchParams(Object.assign({timezone:TZ}, params));
  if (cfg.key) p.set('api_key', cfg.key);
  return `https://api.thingspeak.com/channels/${encodeURIComponent(cfg.chan)}/${path}?${p}`;
}
async function get(path, params){
  const r = await fetch(url(path, params));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if (j === -1) throw new Error('Channel not found or key wrong');
  return j.feeds || [];
}

/* ---------- live + recent ---------- */
async function loadLive(){
  if (!cfg.chan) return;
  try {
    feeds = await get('feeds.json', {results: 100});
    renderLive(); drawCharts();
  } catch(e){
    $('updated').textContent = 'Could not load: ' + e.message;
  }
}

function renderLive(){
  const last = feeds[feeds.length-1];
  if (!last){ $('updated').textContent = 'Channel has no data yet'; return; }
  const t = new Date(last.created_at), v = num(last.field4), m = num(last.field3), a = num(last.field6), am = num(last.field1), ri = num(last.field7);
  $('vib').firstChild.textContent = v == null ? '-' : v.toFixed(3);
  $('tmp').firstChild.textContent = m == null ? '-' : m.toFixed(1);
  $('amb').firstChild.textContent = am == null ? '-' : am.toFixed(1);
  $('rise').firstChild.textContent = ri == null ? '-' : ri.toFixed(1);
  const ageS = (Date.now() - t) / 1000;
  const st = $('status');
  if (ageS > 90){ st.className = 'label sx'; st.lastChild.textContent = 'No recent data'; }
  else { const s = STATE[a] || ['Unknown','sx']; st.className = 'label ' + s[1]; st.lastChild.textContent = s[0]; }
  $('updated').textContent = `Last reading ${hms(t)} · ${t.toLocaleDateString('en-IN')}`;
}

function lineChart(svg, pts, lim, dec){
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !pts.length){ svg.innerHTML = `<text x="10" y="24" fill="#666" font-size="14">No readings</text>`; return; }
  const L = 48, R = 12, T = 10, B = 26;
  const vals = pts.map(p => p.v);
  let lo = Math.min(...vals, ...lim), hi = Math.max(...vals, ...lim);
  const padY = (hi - lo) * 0.08 || 1; lo = lo >= 0 ? Math.max(0, lo - padY) : lo - padY; hi += padY;
  const x = i => L + (pts.length === 1 ? 0 : i * (W - L - R) / (pts.length - 1));
  const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
  let g = '';
  for (let k = 0; k <= 4; k++){
    const v = lo + (hi - lo) * k / 4, yy = y(v).toFixed(1);
    g += `<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="#eee"/><text x="${L-6}" y="${+yy+4}" text-anchor="end" font-size="11" fill="#666">${v.toFixed(dec)}</text>`;
  }
  lim.forEach((v,i) => { const yy = y(v).toFixed(1); g += `<line x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}" stroke="${i ? '#c62828' : '#b26b00'}" stroke-dasharray="5 4"/>`; });
  const step = Math.max(1, Math.ceil(pts.length / (W < 520 ? 3 : 6)));
  pts.forEach((p,i) => { if (i % step === 0 || i === pts.length-1) g += `<text x="${x(i).toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="11" fill="#666">${hms(p.t).slice(0,5)}</text>`; });
  const d = pts.map((p,i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  g += `<path d="${d}" fill="none" stroke="#000" stroke-width="1.6"/>`;
  pts.forEach((p,i) => { const c = !lim.length ? null : p.v >= lim[1] ? '#c62828' : p.v >= lim[0] ? '#b26b00' : null; if (c) g += `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.5" fill="${c}"/>`; });
  svg.innerHTML = g;
}

function series(field){
  const n = +$('count').value;
  return feeds.slice(-n).map(f => ({t: new Date(f.created_at), v: num(f[field])})).filter(p => p.v != null);
}
function drawCharts(){
  lineChart($('cV'), series('field4'), LIM.vib, 3);
  lineChart($('cT'), series('field3'), LIM.tmp, 1);
  lineChart($('cA'), series('field1'), [], 1);
  lineChart($('cR'), series('field7'), [], 1);
}
const ro = new ResizeObserver(drawCharts); ro.observe($('cV')); ['cT','cA','cR'].forEach(id => ro.observe($(id)));
$('count').addEventListener('change', drawCharts);

/* ---------- search ---------- */
$('findForm').addEventListener('submit', async e => {
  e.preventDefault();
  const tb = $('findTable'), body = tb.tBodies[0], msg = $('findMsg');
  if (!cfg.chan){ msg.textContent = 'Connect a channel first.'; return; }
  if (!$('when').value){ msg.textContent = 'Pick a date and time.'; return; }
  const target = new Date($('when').value);
  msg.textContent = 'Searching…';
  try {
    const rows = await get('feeds.json', {start: tsStr(new Date(target - 6e5)), end: tsStr(new Date(+target + 6e5)), results: 8000});
    body.textContent = '';
    if (!rows.length){ tb.hidden = true; msg.textContent = 'No readings within 10 minutes of that time.'; return; }
    let best = 0;
    rows.forEach((r,i) => { if (Math.abs(new Date(r.created_at) - target) < Math.abs(new Date(rows[best].created_at) - target)) best = i; });
    rows.forEach((r,i) => {
      const tr = body.insertRow(); if (i === best) tr.className = 'hit';
      const t = new Date(r.created_at), s = STATE[num(r.field6)];
      [hms(t), fmt(r.field4,3), fmt(r.field3,1), fmt(r.field1,1), fmt(r.field7,1), s ? s[0] : '-'].forEach((v,k) => {
        const td = tr.insertCell(); td.textContent = v; if (k && k < 5) td.className = 'n';
      });
    });
    tb.hidden = false;
    msg.textContent = `${rows.length} readings found. Nearest: ${hms(new Date(rows[best].created_at))}.`;
    body.rows[best].scrollIntoView({block:'nearest'});
  } catch(err){ msg.textContent = 'Search failed: ' + err.message; }
});
const fmt = (v,d) => { const x = num(v); return x == null ? '-' : x.toFixed(d); };

/* ---------- weekly ---------- */
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function monday(d){ const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return m; }
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
(function fillWeeks(){
  const sel = $('week'), m0 = monday(new Date());
  for (let i = 0; i < 26; i++){
    const s = new Date(m0); s.setDate(s.getDate() - 7*i);
    const e = new Date(s); e.setDate(e.getDate() + 6);
    const o = document.createElement('option');
    o.value = dstr(s);
    o.textContent = `${s.toLocaleDateString('en-IN',{day:'numeric',month:'short'})} - ${e.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}${i ? '' : ' (this week)'}`;
    sel.appendChild(o);
  }
})();
$('prevW').addEventListener('click', () => { const s = $('week'); if (s.selectedIndex < s.options.length-1){ s.selectedIndex++; loadWeek(); } });
$('nextW').addEventListener('click', () => { const s = $('week'); if (s.selectedIndex > 0){ s.selectedIndex--; loadWeek(); } });
$('week').addEventListener('change', loadWeek);

async function loadWeek(){
  if (!cfg.chan) return;
  const box = $('bars'); box.innerHTML = '<div class="mute">Loading…</div>';
  const [y,mo,da] = $('week').value.split('-').map(Number);
  try {
    const days = await Promise.all(DAYS.map((_,i) => {
      const d = new Date(y, mo-1, da + i);
      return get('fields/6.json', {start: dstr(d) + ' 00:00:00', end: dstr(d) + ' 23:59:59', results: 8000});
    }));
    const counts = days.map(rows => ({w: rows.filter(r => num(r.field6) === 1).length, d: rows.filter(r => num(r.field6) === 2).length}));
    const max = Math.max(1, ...counts.map(c => Math.max(c.w, c.d)));
    const tw = counts.reduce((a,c) => a + c.w, 0), td = counts.reduce((a,c) => a + c.d, 0);
    $('weekTotal').textContent = `Week total: ${tw} warning · ${td} danger`;
    box.innerHTML = counts.map((c,i) => {
      const d = new Date(y, mo-1, da + i);
      return `<div class="bar"><div>${DAYS[i]} ${d.getDate()}</div><div class="track"><span style="width:${c.w/max*100}%;background:var(--warn)"></span><span style="width:${c.d/max*100}%;background:var(--danger)"></span></div><div class="mute" style="text-align:right">${c.w} · ${c.d}</div></div>`;
    }).join('');
  } catch(e){ box.innerHTML = ''; const p = document.createElement('div'); p.className = 'mute'; p.textContent = 'Could not load week: ' + e.message; box.appendChild(p); }
}

/* ---------- connect ---------- */
$('setForm').addEventListener('submit', e => {
  e.preventDefault();
  cfg.chan = $('chan').value.trim(); cfg.key = $('key').value.trim();
  try { localStorage.setItem('snlsCfg', JSON.stringify(cfg)); } catch(err){}
  $('setBox').open = false;
  start();
});
function start(){
  if (!cfg.chan) return;
  const link = $('tsLink');
  link.href = 'https://thingspeak.mathworks.com/channels/' + encodeURIComponent(cfg.chan);
  link.hidden = false;
  $('updated').textContent = 'Connecting…';
  loadLive(); loadWeek();
  clearInterval(timer); timer = setInterval(loadLive, 20000);
}
start();
}
