/* NIMEX Fleet Transport Operator — หน้าตาใหม่ (ไม่เปลี่ยนสูตร: ใช้ calcSummary / getFiltered ของหน้าเดิม)
   • ตัวกรองย้ายจากแถบซ้ายไปแถวด้านบน + เพิ่ม: รอบ/เดือน · ผลทั้งหมด/ไม่รวมติดลบสะสม · โซน
   • สรุปผู้บริหาร: กรอบหลัก 8 ตัว + แถวรองเทียบงวด/เดือนก่อน · แยกชนิดรถ 2 ฝั่ง · 8 ด้านรายโซน
   • ประชุมทีม: 8 ตัวหลัก รายโซน / ราย DC · เทรนด์: ผลรายงวด/รายเดือน (ตัวอย่าง) · ความเสี่ยง: เริ่มติดลบตั้งแต่งวดไหน */
(function () {
'use strict';
var M = [
  { id: 'n', l: 'รถทั้งหมด', s: 'จำนวนรถ', icon: '🚛', unit: 'คัน', dir: 0, f: function (s) { return s.n; } },
  { id: 'rev', l: 'รายได้รวม', s: 'รายได้', icon: '💰', money: 1, dir: 1, f: function (s) { return s.total_rev; } },
  { id: 'exp', l: 'ค่าใช้จ่ายรวม', s: 'ค่าใช้จ่าย', icon: '📋', money: 1, dir: -1, sub: 'รวมค่าเช่ารถ', f: function (s) { return s.total_exp + s.total_rental; } },
  { id: 'net', l: 'กำไรสุทธิรวม', s: 'กำไรสุทธิ', icon: '📈', money: 1, dir: 1, f: function (s) { return s.total_net; } },
  { id: 'pc', l: 'รถกำไร', icon: '✅', unit: 'คัน', dir: 1, share: 1, f: function (s) { return s.profit_count; } },
  { id: 'lc', l: 'รถขาดทุน', icon: '🔴', unit: 'คัน', dir: -1, share: 1, f: function (s) { return s.loss_count; } },
  { id: 'ar', l: 'เฉลี่ยรายได้/คัน', s: 'รายได้/คัน', icon: '📊', money: 1, dir: 1, f: function (s) { return s.avg_rev; } },
  { id: 'an', l: 'เฉลี่ยกำไรสุทธิ/คัน', s: 'กำไร/คัน', icon: '💹', money: 1, dir: 1, f: function (s) { return s.avg_net; } }
];
var ZONE = '', TEAM = { by: 'zone', sort: 'net', desc: false }, TREND = { m: 'an' };
function $(id) { return document.getElementById(id); }
function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function nf(v) { return Number.isFinite(v) ? Math.round(v).toLocaleString('th-TH') : '–'; }
function fv(m, v, full) { if (!Number.isFinite(v)) return '–'; return m.money ? (full ? nf(v) : '฿' + fmtK(v)) : nf(v); }
function FP() { return window.ftoPeriod; }
function Z(dc) { return window.ftoFleet ? ftoFleet.zoneOf(dc) : '-'; }
function vtName(t) { return String(t || '').replace(/^\d+\s+/, ''); }

/* ---------- ข้อมูล + ช่วงก่อนหน้า (ใช้ตัวกรองเดิมของหน้าโดยสลับ DB ชั่วคราว) ---------- */
function filtered(rows) { var keep = DB; DB = rows; try { return getFiltered(); } finally { DB = keep; } }
function prevRows() { var p = FP(), k = p.prevFor(p.cur); return k ? filtered(p.dataset(k)) : null; }
function prevLabel() { var p = FP(), k = p.prevFor(p.cur); return k ? p.spanLabel(k) : ''; }
function deltaHtml(m, v, pv, s, ps, short) {
  if (!Number.isFinite(pv)) return '<span class="vw-d">ไม่มีช่วงก่อนหน้า</span>';
  var d = v - pv; if (Math.abs(d) < 0.5 && !m.share) return '<span class="vw-d">เท่าเดิม</span>';
  var good = m.dir === 0 ? null : (m.dir > 0 ? d > 0 : d < 0), pct = pv ? d / Math.abs(pv) * 100 : NaN;
  var txt = (d > 0 ? '▲ +' : d < 0 ? '▼ ' : '± ') + (m.money ? fmtK(d) : nf(d)) + (Number.isFinite(pct) && !m.share && !short ? ' (' + (pct > 0 ? '+' : '') + pct.toFixed(1) + '%)' : '');
  if (m.share && s && ps && s.n && ps.n && !short) { var sp = m.f(s) / s.n * 100 - m.f(ps) / ps.n * 100; txt += ' · ' + (sp > 0 ? '+' : '') + sp.toFixed(1) + ' จุด'; }
  return '<span class="vw-d ' + (good === null || d === 0 ? '' : good ? 'up' : 'down') + '">' + txt + '</span>';
}
function groupStats(rows, key) { var g = {}; rows.forEach(function (r) { var k = key(r); (g[k] = g[k] || []).push(r); }); var o = {}; Object.keys(g).forEach(function (k) { o[k] = calcSummary(g[k]); }); return o; }

/* ---------- แถบตัวกรองด้านบน ---------- */
function buildBar() {
  var sb = $('sidebar'), content = $('content'); if (!sb || !content || $('vw-bar')) return;
  var bar = document.createElement('div'); bar.id = 'vw-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'ตัวกรองข้อมูล');
  bar.innerHTML = '<div class="vw-grp vw-fix"><span class="vw-l">งวด</span><span id="vw-slot-p"></span></div>' +
    '<div class="vw-grp vw-fix"><span class="vw-l">เทียบแบบ</span><div class="vw-seg" data-k="span"><button type="button" data-v="round">รอบ</button><button type="button" data-v="month">เดือน</button></div></div>' +
    '<div class="vw-grp vw-fix"><span class="vw-l">ผล</span><div class="vw-seg" data-k="res"><button type="button" data-v="all">ทั้งหมด</button><button type="button" data-v="excl" title="ผลไม่รวมติดลบสะสม = คงเหลือสุทธิ + ยอดยกมา (คอลัมน์ S)">ไม่รวมติดลบสะสม</button></div></div>' +
    '<div class="vw-grp"><span class="vw-l">โซน</span><select id="vw-zone" class="slicer-dropdown" aria-label="โซน"></select></div>' +
    '<div class="vw-grp"><span class="vw-l">DC</span><span id="vw-slot-dc"></span></div><div class="vw-grp"><span class="vw-l">ประเภทรถ</span><span id="vw-slot-vt"></span></div><div class="vw-grp"><span class="vw-l">กำไร/ขาดทุน</span><span id="vw-slot-pl"></span></div>' +
    '<div class="vw-grp vw-end"><span id="vw-slot-reset"></span><span class="vw-cnt" id="vw-slot-cnt"></span></div>';
  content.insertBefore(bar, content.firstChild);
  var mv = function (sel, slot) { var e = typeof sel === 'string' ? sb.querySelector(sel) : sel; if (e) $(slot).appendChild(e); };
  mv('#fp-sel', 'vw-slot-p'); mv('#dc-select', 'vw-slot-dc'); mv('#vtype-select', 'vw-slot-vt'); mv('#pl-select', 'vw-slot-pl');
  var rb = Array.prototype.find.call(sb.querySelectorAll('button'), function (b) { return /ล้าง/.test(b.textContent); }); if (rb) { rb.classList.add('vw-reset'); rb.textContent = '🔄 ล้าง'; rb.title = 'ล้างตัวกรองทั้งหมด'; mv(rb, 'vw-slot-reset'); }
  mv('#filter-count', 'vw-slot-cnt');
  sb.hidden = true; document.body.classList.add('vw-nosb');
  bar.addEventListener('click', function (e) { var b = e.target.closest('.vw-seg button'); if (!b) return; FP().setView(b.parentNode.dataset.k, b.dataset.v); syncBar(); });
  $('vw-zone').onchange = function () { ZONE = this.value; renderCurrentPage(); if (typeof updateFilterCount === 'function') updateFilterCount(); };
}
function syncBar() {
  document.querySelectorAll('#vw-bar .vw-seg').forEach(function (s) { var v = FP().view[s.dataset.k]; s.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v); }); });
  var z = $('vw-zone'); if (z) z.innerHTML = '<option value="">— ทุกโซน —</option>' + (window.ftoFleet ? ftoFleet.zoneList() : []).map(function (x) { return '<option' + (x === ZONE ? ' selected' : '') + '>' + E(x) + '</option>'; }).join('');
}

/* ---------- สรุปผู้บริหาร ---------- */
function cards(s, ps, compact) {
  return M.map(function (m) {
    var v = m.f(s), pv = ps ? m.f(ps) : NaN, neg = m.id === 'net' || m.id === 'an' ? v < 0 : false;
    return '<div class="kpi-card vw-card' + (compact ? ' sm' : '') + '"><div class="kpi-label">' + (compact ? (m.s || m.l) : m.icon + ' ' + m.l) + '</div><div class="kpi-value' + (neg ? ' vw-neg' : '') + '">' + fv(m, v) + '</div>' +
      '<div class="kpi-sub">' + (m.share ? (s.n ? (v / s.n * 100).toFixed(1) : '0.0') + (compact ? '%' : '% ของทั้งหมด') : m.sub || (m.unit || (m.money ? 'บาท' + (m.id === 'ar' || m.id === 'an' ? '/คัน' : '') : ''))) + '</div>' +
      '<div class="vw-cmp" title="' + E(deltaHtml(m, v, pv, s, ps).replace(/<[^>]+>/g, '')) + '">' + deltaHtml(m, v, pv, s, ps, compact) + '</div></div>';
  }).join('');
}
function renderExec() {
  var pg = $('page-executive'); if (!pg) return;
  var cur = getFiltered(), prev = prevRows(), s = calcSummary(cur), ps = prev ? calcSummary(prev) : null, p = FP();
  var types = {}; cur.forEach(function (r) { types[r.vehicle_type] = (types[r.vehicle_type] || 0) + 1; });
  var two = Object.keys(types).sort(function (a, b) { return types[b] - types[a]; }).slice(0, 2).sort(), rest = Object.keys(types).filter(function (t) { return two.indexOf(t) < 0; });
  var h = '<div class="vw-head"><div class="section-head" style="margin-bottom:0">สรุปภาพรวมสำหรับผู้บริหาร</div><div class="vw-sub">' + E(p.spanLabel(p.cur)) + (prevLabel() ? ' · เทียบ ' + E(prevLabel()) : ' · ไม่มีช่วงก่อนหน้า') + (p.view.res === 'excl' ? ' · <b>ไม่รวมติดลบสะสม</b>' : '') + (ZONE ? ' · โซน ' + E(ZONE) : '') + '</div></div>';
  h += '<div class="vw-grid8">' + cards(s, ps) + '</div>';
  h += '<div class="section-head">🚚 แยกชนิดรถ</div><div class="vw-two">' + two.map(function (t) {
    var c = cur.filter(function (r) { return r.vehicle_type === t; }), pr = prev ? prev.filter(function (r) { return r.vehicle_type === t; }) : null;
    return '<div class="vw-side"><div class="vw-side-h">' + E(vtName(t)) + ' <small>' + nf(c.length) + ' คัน</small></div><div class="vw-grid4">' + cards(calcSummary(c), pr ? calcSummary(pr) : null, 1) + '</div></div>';
  }).join('') + '</div>' + (rest.length ? '<p class="fl-note">ชนิดอื่นที่รวมอยู่ในยอดรวมด้านบน: ' + rest.map(function (t) { return E(vtName(t)) + ' ' + types[t] + ' คัน'; }).join(' · ') + '</p>' : '');
  var zs = groupStats(cur, function (r) { return Z(r.dc_name); }), zp = prev ? groupStats(prev, function (r) { return Z(r.dc_name); }) : {};
  var order = (window.ftoFleet ? ftoFleet.zoneList() : []).filter(function (z) { return zs[z]; }).concat(Object.keys(zs).filter(function (z) { return !window.ftoFleet || ftoFleet.zoneList().indexOf(z) < 0; }));
  h += '<div class="section-head">🗺️ ผล 8 ด้าน รายโซน</div>' + table8('โซน', order.map(function (z) { return { k: z, s: zs[z], ps: zp[z] }; }), { k: 'รวม', s: s, ps: ps }, 'zone');
  pg.innerHTML = h;
  pg.querySelectorAll('[data-zone]').forEach(function (tr) { tr.onclick = function () { ZONE = ZONE === tr.dataset.zone ? '' : tr.dataset.zone; syncBar(); renderCurrentPage(); }; });
}
function table8(head, rows, total, click) {
  var cell = function (m, s, ps) { var v = m.f(s); return '<td class="text-right' + ((m.id === 'net' || m.id === 'an') && v < 0 ? ' fl-bad' : '') + '"><b>' + fv(m, v, 1) + '</b>' + (m.share && s.n ? ' <small>(' + (v / s.n * 100).toFixed(0) + '%)</small>' : '') + '<div>' + (ps ? deltaHtml(m, v, m.f(ps), s, ps).replace('ไม่มีช่วงก่อนหน้า', '') : '') + '</div></td>'; };
  return '<div class="table-wrap fl-tw"><div style="overflow-x:auto"><table class="fl-t vw-t"><thead><tr><th>' + head + '</th>' + M.map(function (m) { return '<th class="text-right' + (TEAM.sort === m.id && click === 'team' ? ' vw-sorted' : '') + '"' + (click === 'team' ? ' data-sort="' + m.id + '" tabindex="0"' : '') + '>' + m.l + (click === 'team' && TEAM.sort === m.id ? (TEAM.desc ? ' ▼' : ' ▲') : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr' + (click === 'zone' ? ' class="fl-click' + (ZONE === r.k ? ' vw-on' : '') + '" data-zone="' + E(r.k) + '"' : '') + '><td><b>' + E(r.k) + '</b>' + (r.z ? '<div class="fl-note">' + E(r.z) + '</div>' : '') + '</td>' + M.map(function (m) { return cell(m, r.s, r.ps); }).join('') + '</tr>'; }).join('') +
    '</tbody>' + (total ? '<tfoot><tr><td><b>' + total.k + '</b></td>' + M.map(function (m) { return cell(m, total.s, total.ps); }).join('') + '</tr></tfoot>' : '') + '</table></div></div>';
}

/* ---------- ประชุมทีม: 8 ตัวหลัก รายโซน / ราย DC ---------- */
function renderTeam() {
  var pg = $('page-team'); if (!pg) return;
  var cur = getFiltered(), prev = prevRows(), p = FP(), key = TEAM.by === 'zone' ? function (r) { return Z(r.dc_name); } : function (r) { return r.dc_name.replace(/\s+/g, ' ').trim(); };
  var gs = groupStats(cur, key), gp = prev ? groupStats(prev, key) : {}, m = M.filter(function (x) { return x.id === TEAM.sort; })[0] || M[3];
  var rows = Object.keys(gs).map(function (k) { return { k: k, s: gs[k], ps: gp[k], z: TEAM.by === 'dc' ? Z(k) : '' }; }).sort(function (a, b) { return (TEAM.desc ? -1 : 1) * (m.f(a.s) - m.f(b.s)); });
  var h = '<div class="vw-head"><div class="section-head" style="margin-bottom:0">📊 ประชุมทีม · 8 ตัวหลัก</div><div class="vw-sub">' + E(p.spanLabel(p.cur)) + (prevLabel() ? ' · เทียบ ' + E(prevLabel()) : '') + (ZONE ? ' · โซน ' + E(ZONE) : '') + '</div></div>' +
    '<div class="fl-bar"><div class="vw-seg" id="vw-teamby"><button type="button" data-v="zone" aria-pressed="' + (TEAM.by === 'zone') + '">รายโซน</button><button type="button" data-v="dc" aria-pressed="' + (TEAM.by === 'dc') + '">ราย DC</button></div><span class="fl-note">คลิกหัวคอลัมน์เพื่อเรียง · เรียงตาม ' + E(m.l) + (TEAM.desc ? ' มาก → น้อย' : ' น้อย → มาก') + '</span></div>' +
    '<div class="chart-card"><div class="chart-title">' + E(m.l) + ' ' + (TEAM.by === 'zone' ? 'รายโซน' : 'ราย DC') + '</div><div style="height:' + Math.max(240, rows.length * 26) + 'px"><canvas id="vw-team-chart"></canvas></div></div>' +
    table8(TEAM.by === 'zone' ? 'โซน' : 'DC', rows, { k: 'รวม', s: calcSummary(cur), ps: prev ? calcSummary(prev) : null }, 'team');
  pg.innerHTML = h;
  pg.querySelectorAll('#vw-teamby button').forEach(function (b) { b.onclick = function () { TEAM.by = b.dataset.v; renderTeam(); }; });
  pg.querySelectorAll('[data-sort]').forEach(function (th) { var go = function () { if (TEAM.sort === th.dataset.sort) TEAM.desc = !TEAM.desc; else { TEAM.sort = th.dataset.sort; TEAM.desc = false; } renderTeam(); }; th.onclick = go; th.onkeydown = function (e) { if (e.key === 'Enter') go(); }; });
  if (window.Chart) {
    if (charts['vw-team']) { charts['vw-team'].destroy(); delete charts['vw-team']; }
    var vals = rows.map(function (r) { return m.f(r.s); });
    charts['vw-team'] = new Chart($('vw-team-chart'), { type: 'bar', data: { labels: rows.map(function (r) { return r.k; }), datasets: [{ data: vals, backgroundColor: vals.map(function (v) { return v < 0 ? '#b8334a' : '#1d57b8'; }), borderRadius: 4 }] },
      options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return fv(m, c.raw, 1); } } } }, scales: { x: { ticks: { callback: function (v) { return m.money ? fmtK(v) : v; } } } } } });
  }
}

/* ---------- เทรนด์ (ตัวอย่าง): ผลรายงวด / รายเดือน ---------- */
function renderTrend() {
  var pg = $('page-trend'); if (!pg) return;
  var p = FP(), span = p.view.span, keys = span === 'month' ? p.months().map(function (mo) { return p.monthKeys(mo)[0]; }) : p.keys.slice();
  keys = keys.slice(-24);
  var m = M.filter(function (x) { return x.id === TREND.m; })[0];
  var series = keys.map(function (k) { return filtered(p.dataset(k)); });
  var types = {}; series.forEach(function (rs) { rs.forEach(function (r) { types[r.vehicle_type] = (types[r.vehicle_type] || 0) + 1; }); });
  var two = Object.keys(types).sort(function (a, b) { return types[b] - types[a]; }).slice(0, 2).sort();
  var lab = keys.map(function (k) { return p.spanLabel(k).replace(/^งวด |^เดือน /, ''); });
  var h = '<div class="vw-head"><div class="section-head" style="margin-bottom:0">📈 เทรนด์ ' + (span === 'month' ? 'รายเดือน' : 'รายงวด') + '</div><div class="vw-sub">' + keys.length + ' ' + (span === 'month' ? 'เดือน' : 'งวด') + ' · ตามตัวกรองด้านบน' + (p.view.res === 'excl' ? ' · ไม่รวมติดลบสะสม' : '') + '</div></div>' +
    '<div class="fl-bar vw-chips">' + M.map(function (x) { return '<button type="button" data-tm="' + x.id + '" aria-pressed="' + (x.id === TREND.m) + '">' + x.icon + ' ' + x.l + '</button>'; }).join('') + '</div>' +
    (keys.length < 2 ? '<div class="fl-warn">มีข้อมูล ' + keys.length + ' ' + (span === 'month' ? 'เดือน' : 'งวด') + ' — เติมไฟล์ย้อนหลังเพื่อดูแนวโน้ม</div>' : '') +
    '<div class="chart-card"><div class="chart-title">' + E(m.l) + ' · ทั้งหมด เทียบ ' + two.map(vtName).join(' / ') + '</div><div style="height:320px"><canvas id="vw-trend-chart"></canvas></div></div>' +
    '<div class="section-head">📋 8 ตัวหลัก ราย' + (span === 'month' ? 'เดือน' : 'งวด') + '</div>' + table8(span === 'month' ? 'เดือน' : 'งวด', keys.map(function (k, i) { return { k: lab[i], s: calcSummary(series[i]), ps: i ? calcSummary(series[i - 1]) : null }; }).reverse(), null);
  pg.innerHTML = h;
  pg.querySelectorAll('[data-tm]').forEach(function (b) { b.onclick = function () { TREND.m = b.dataset.tm; renderTrend(); }; });
  if (window.Chart) {
    if (charts['vw-trend']) { charts['vw-trend'].destroy(); delete charts['vw-trend']; }
    var ds = [{ label: 'ทั้งหมด', data: series.map(function (rs) { return m.f(calcSummary(rs)); }), borderColor: '#0a2a5e', backgroundColor: '#0a2a5e', borderWidth: 3, tension: .25 }]
      .concat(two.map(function (t, i) { return { label: vtName(t), data: series.map(function (rs) { return m.f(calcSummary(rs.filter(function (r) { return r.vehicle_type === t; }))); }), borderColor: ['#1d57b8', '#d4a72c'][i], backgroundColor: ['#1d57b8', '#d4a72c'][i], borderWidth: 2, borderDash: [5, 4], tension: .25 }; }));
    charts['vw-trend'] = new Chart($('vw-trend-chart'), { type: 'line', data: { labels: lab, datasets: ds }, options: { maintainAspectRatio: false, plugins: { tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + fv(m, c.raw, 1); } } } }, scales: { y: { ticks: { callback: function (v) { return m.money ? fmtK(v) : v; } } } } } });
  }
}

/* ---------- ความเสี่ยง: เริ่มติดลบตั้งแต่งวดไหน ---------- */
function streaks() {
  var p = FP(), keys = p.keys, ci = keys.indexOf(p.cur); if (ci < 0) return [];
  var byK = {}; var netOf = function (k) { if (byK[k]) return byK[k]; var o = {}; p.dataset(k, 'round', 'all').forEach(function (r) { var q = r.plate.replace(/[\s\-]/g, ''); o[q] = (o[q] || 0) + r.net_balance; }); return (byK[k] = o); };
  var cur = filtered(p.dataset(p.cur, 'round', 'all')), seen = {}, out = [];
  cur.forEach(function (r) {
    var q = r.plate.replace(/[\s\-]/g, ''); if (seen[q]) return; seen[q] = 1;
    if (!(netOf(p.cur)[q] < 0)) return;
    var i = ci; while (i - 1 >= 0 && netOf(keys[i - 1])[q] < 0) i--;
    var rows = cur.filter(function (x) { return x.plate.replace(/[\s\-]/g, '') === q; });
    out.push({ plate: r.plate, dc: rows.map(function (x) { return x.dc_name.replace(/\s+/g, ' ').trim(); }).join(' / '), zone: Z(r.dc_name), from: keys[i], n: ci - i + 1, net: netOf(p.cur)[q], carry: rows.reduce(function (a, x) { return a + (x.carry_over || 0); }, 0), first: i === 0 });
  });
  return out.sort(function (a, b) { return b.n - a.n || a.net - b.net; });
}
/* สถานะหน้าติดลบต่อเนื่อง: มุมมอง (รายชื่อ / ตารางทุกงวด) · ช่วงงวด · ค้นหา · ทะเบียนที่เปิดดู */
var STK = { mode: 'list', from: '', to: '', q: '', sel: '', code: '' };
function pq(s) { return String(s || '').replace(/[\s\-]/g, ''); }
function stkAll() { var p = FP(); return p.keys.filter(function (k) { return k <= p.cur; }); }
function stkKeys() {
  var ks = stkAll(), f = ks.indexOf(STK.from) >= 0 ? STK.from : ks[0], t = ks.indexOf(STK.to) >= 0 ? STK.to : ks[ks.length - 1];
  if (f > t) { var x = f; f = t; t = x; }
  return ks.filter(function (k) { return k >= f && k <= t; });
}
/* ยอดรายทะเบียนต่องวด (ทุก DC รวมกัน) จากทุกแถวในไฟล์หลังตัด DC/ประเภทที่ไม่นับ (รวมงวดที่ไม่มีรายได้) — ไม่ใช้ตัวกรองด้านบน เพื่อให้เห็นประวัติเต็มของคันนั้น */
var PIDX = {}, PIDXK = '';
function pidx(k) {
  var p = FP(), sig = p.keys.join(',') + '|' + p.cur; if (sig !== PIDXK) { PIDX = {}; PIDXK = sig; }
  if (PIDX[k]) return PIDX[k];
  var o = {}; p.stage(k).rows.forEach(function (r) {
    var q = pq(r.plate), x = o[q] || (o[q] = { plate: r.plate, dc: [], code: [], rev: 0, net: 0, carry: 0, parts: [] });
    var d = String(r.dc_name || '').replace(/\s+/g, ' ').trim(); if (x.dc.indexOf(d) < 0) x.dc.push(d);
    var c = String(r.dc_code || '').trim(); if (c && x.code.indexOf(c) < 0) x.code.push(c);
    x.rev += r.total_revenue || 0; x.net += r.net_balance || 0; x.carry += r.carry_over || 0;
    var pt = x.parts.filter(function (y) { return y.code === c && y.dc === d; })[0]; if (!pt) x.parts.push(pt = { code: c, dc: d, rev: 0, net: 0, carry: 0 });
    pt.rev += r.total_revenue || 0; pt.net += r.net_balance || 0; pt.carry += r.carry_over || 0;
  });
  return (PIDX[k] = o);
}
function plateHist(q, ks) { return ks.map(function (k) { var x = pidx(k)[q]; return { k: k, x: x || null }; }); }
function allPlates() { var o = {}; stkAll().forEach(function (k) { var m = pidx(k); Object.keys(m).forEach(function (q) { o[q] = m[q].plate; }); }); return o; }
/* ดัชนีค้นหาทุกทะเบียน: ทะเบียน · รหัสรถ · DC/ยอดงวดล่าสุดที่มีข้อมูล */
var SIDX = null, SIDXK = '';
function searchIdx() {
  var p = FP(), sig = p.keys.join(',') + '|' + p.cur; if (SIDX && SIDXK === sig) return SIDX;
  var o = {}; stkAll().forEach(function (k) { var m = pidx(k); Object.keys(m).forEach(function (q) { var x = m[q], y = o[q] || (o[q] = { q: q, plate: x.plate, codes: [], n: 0, neg: 0 }); x.code.forEach(function (c) { var d = c.replace(/\D/g, ''); if (d && y.codes.indexOf(d) < 0) y.codes.push(d); }); y.n++; if (x.net < 0) y.neg++; y.k = k; y.dc = x.dc.join(' / '); y.net = x.net; y.rev = x.rev; }); });
  SIDX = Object.keys(o).map(function (q) { return o[q]; }); SIDXK = sig; return SIDX;
}
/* ค้นด้วยทะเบียน (บางส่วน เช่น 2824 / 3ฒฒ-2824) หรือรหัสรถ (ตัวเลข ≥ 4 หลัก มี/ไม่มี 0 นำหน้า) — คืนรายการทะเบียน พร้อมรหัสที่ตรง (mc) */
function searchPlates(v) {
  v = pq(v).toLowerCase(); if (!v) return [];
  var d = /^\d+$/.test(v) && v.length >= 4 ? v.replace(/^0+/, '') : '', out = [];
  searchIdx().forEach(function (y) {
    var mp = y.q.toLowerCase().indexOf(v) >= 0, mc = d ? y.codes.filter(function (c) { return c.indexOf(d) >= 0; }) : [];
    if (mp || mc.length) out.push({ y: y, mp: mp, mc: mc, ex: mc.some(function (c) { return c.replace(/^0+/, '') === d; }) ? 0 : ((y.q.match(/(\d+)$/) || [])[1] === v ? 1 : 2) });
  });
  return out.sort(function (a, b) { return a.ex - b.ex || a.y.q.localeCompare(b.y.q, 'th'); }).map(function (o) { var r = Object.create(o.y); r.mc = o.mc; r.mp = o.mp; r.ex = o.ex; return r; });
}
function shortK(k) { return FP().label(k); }
function resL(x) { return !(x.rev > 0) ? (x.net < 0 ? 'ติดลบ (ไม่มีรายได้)' : 'ไม่มีรายได้') : x.net < 0 ? 'ติดลบ' : x.net > 0 ? 'กำไร' : '0'; }
function moneyTd(v, bad) { return '<td class="text-right' + (bad ? ' fl-bad' : '') + '">' + nf(v) + '</td>'; }

function renderStreak() {
  var pg = $('page-risk'); if (!pg) return; var box = $('vw-streak'); if (!box) { box = document.createElement('div'); box.id = 'vw-streak'; var a = $('risk-alerts'); a.parentNode.insertBefore(box, a.nextSibling); }
  var p = FP(), L = streaks(), b = { '1 งวด': 0, '2–3 งวด': 0, '4–6 งวด': 0, 'มากกว่า 6 งวด': 0 };
  L.forEach(function (x) { b[x.n === 1 ? '1 งวด' : x.n <= 3 ? '2–3 งวด' : x.n <= 6 ? '4–6 งวด' : 'มากกว่า 6 งวด']++; });
  var all = stkAll(), ks = stkKeys(), AP = allPlates();
  var opt = function (sel) { return all.map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + E(shortK(k)) + '</option>'; }).join(''); };
  var h = '<div class="chart-card vw-streak"><div class="chart-title">⏳ ติดลบต่อเนื่อง · เริ่มติดลบตั้งแต่งวดไหน <small class="fl-note">(คงเหลือสุทธิรายงวด &lt; 0 ติดต่อกันจนถึง ' + E(p.spanLabel(p.cur, 'round')) + ')</small></div>' +
    (p.keys.length < 2 ? '<div class="fl-warn">มีข้อมูล ' + p.keys.length + ' งวด — เติมไฟล์ย้อนหลังเพื่อหางวดแรกที่เริ่มติดลบ</div>' : '') +
    '<div class="vw-buckets">' + Object.keys(b).map(function (k, i) { return '<div class="vw-bk' + (i >= 2 && b[k] ? ' bad' : '') + '"><b>' + b[k] + '</b><span>ติดลบ ' + k + '</span></div>'; }).join('') + '</div>' +
    '<div class="fl-bar vw-chips"><button type="button" data-sm="list" aria-pressed="' + (STK.mode === 'list') + '">📋 รายชื่อ</button><button type="button" data-sm="matrix" aria-pressed="' + (STK.mode === 'matrix') + '">🗓️ ตารางทุกงวด</button>' +
    '<label>ตั้งแต่งวด <select id="stk-from">' + opt(ks[0]) + '</select></label><label>ถึงงวด <select id="stk-to">' + opt(ks[ks.length - 1]) + '</select></label>' +
    (ks.length !== all.length ? '<button type="button" id="stk-allk">ทุกงวด (' + all.length + ')</button>' : '') + '</div>' +
    '<div class="fl-bar"><input type="search" id="stk-q" placeholder="🔎 ดูรถ (ทุกคัน): ทะเบียน เช่น 2824 หรือรหัสรถ" value="' + E(STK.q) + '" aria-label="ค้นหาทะเบียนหรือรหัสรถ ทุกคัน" autocomplete="off" style="width:300px">' +
    '<button type="button" class="btn btn-gold" id="vw-streak-xlsx"' + (L.length ? '' : ' disabled') + '>⬇️ Excel รายชื่อรถที่ติดลบ</button><span class="fl-note">' + nf(L.length) + ' คัน · ตามตัวกรองด้านบน · ช่วง ' + ks.length + ' งวด · กดทะเบียนเพื่อดูทุกงวด</span></div><div id="stk-res" class="vw-res" hidden></div>';
  if (STK.sel) h += plateCard(STK.sel, ks, AP);
  h += '<details class="fl-list"' + (L.length <= 30 || STK.q ? ' open' : '') + '><summary>รายชื่อรถที่ติดลบงวดนี้ (' + L.length + ' คัน)' + (STK.mode === 'matrix' ? ' · คงเหลือสุทธิรายงวด ' + E(shortK(ks[0])) + ' – ' + E(shortK(ks[ks.length - 1])) : '') + '</summary><div style="overflow-x:auto;max-height:70vh">' +
    (STK.mode === 'matrix' ? matrixHtml(L, ks) : listHtml(L)) + '<p class="fl-note" id="stk-nomatch" hidden>ทะเบียน/รหัสที่ค้นไม่อยู่ในรายชื่อรถที่ติดลบงวดนี้ — ดูทุกงวดของคันนั้นได้จากผลค้นหาด้านบน</p></div></details></div>';
  box.innerHTML = h;
  box.querySelectorAll('[data-sm]').forEach(function (x) { x.onclick = function () { STK.mode = x.dataset.sm; renderStreak(); }; });
  $('stk-from').onchange = function () { STK.from = this.value; renderStreak(); };
  $('stk-to').onchange = function () { STK.to = this.value; renderStreak(); };
  if ($('stk-allk')) $('stk-allk').onclick = function () { STK.from = STK.to = ''; renderStreak(); };
  var qi = $('stk-q'), filt = function () { var raw = qi.value.trim(), v = AP[pq(raw)] ? '' : raw, hit = {}, shown = 0; if (v) searchPlates(v).forEach(function (y) { hit[y.q] = 1; }); box.querySelectorAll('tr[data-q]').forEach(function (tr) { tr.style.display = !v || hit[tr.dataset.q] || (tr.dataset.dc || '').toLowerCase().indexOf(v.toLowerCase()) >= 0 ? (shown++, '') : 'none'; }); var nm = $('stk-nomatch'); if (nm) nm.hidden = !(v && !shown); };
  var open = function (q, code) { STK.sel = q; STK.code = code || ''; renderStreak(); var c = $('stk-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
  var res = function () {
    var el = $('stk-res'), v = qi.value.trim(), R = searchPlates(v); if (!el) return;
    if (!v || (R.length === 1 && R[0].q === STK.sel)) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = !R.length ? '<span class="fl-note">ไม่พบทะเบียนหรือรหัสรถที่มี “' + E(v) + '” ในทุกงวด (รหัสรถพิมพ์ตัวเลขอย่างน้อย 4 หลัก)</span>' :
      '<span class="fl-note">พบ ' + R.length + ' ทะเบียน' + (R.length > 40 ? ' (แสดง 40 แรก พิมพ์เพิ่มเพื่อให้แคบลง)' : '') + ' · กดเพื่อดูทุกงวด</span><div class="vw-res-l">' +
      R.slice(0, 40).map(function (y) { var one = y.mc.length === 1 && !y.mp ? y.mc[0] : '';
        return '<button type="button" data-open="' + E(y.q) + '" data-code="' + E(one) + '"' + (y.q === STK.sel ? ' aria-pressed="true"' : '') + '><b>' + E(y.plate) + (y.codes.length > 1 ? ' <small class="fl-note">' + y.codes.length + ' รหัส</small>' : '') + '</b>' +
          '<span>รหัส ' + y.codes.map(function (c) { var t = c.length < 10 ? ('0000000000' + c).slice(-10) : c; return y.mc.indexOf(c) >= 0 ? '<mark>' + E(t) + '</mark>' : E(t); }).join(', ') + '</span>' +
          '<span>' + E(y.dc) + ' · ' + E(FP().label(y.k)) + ' <em class="' + (y.net < 0 ? 'fl-bad' : '') + '">' + nf(y.net) + '</em></span></button>'; }).join('') + '</div>';
    el.querySelectorAll('[data-open]').forEach(function (bt) { bt.onclick = function () { open(bt.dataset.open, bt.dataset.code); }; });
  };
  qi.oninput = function () { STK.q = qi.value; filt(); res(); };
  qi.onkeydown = function (e) { if (e.key !== 'Enter') return; var R = searchPlates(qi.value), cd = function (y) { return y.mc.length === 1 && !y.mp ? y.mc[0] : ''; }, best = R.filter(function (y) { return y.ex === R[0].ex; }); if (R.length === 1) open(R[0].q, cd(R[0])); else if (R.length && R[0].ex < 2 && best.length === 1) open(R[0].q, cd(R[0])); };
  filt(); res();
  box.querySelectorAll('tr[data-q]').forEach(function (tr) { tr.onclick = function () { STK.sel = tr.dataset.q; STK.code = ''; renderStreak(); var c = $('stk-card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }; });
  var cl = $('stk-close'); if (cl) cl.onclick = function () { STK.sel = STK.code = ''; renderStreak(); };
  box.querySelectorAll('[data-pc]').forEach(function (x) { x.onclick = function () { STK.code = x.dataset.pc; renderStreak(); }; });
  var px = $('stk-pxlsx'); if (px) px.onclick = function () { plateXlsx(STK.sel, ks, STK.code); };
  var xb = $('vw-streak-xlsx'); if (xb) xb.onclick = function () { streakXlsx(L, b, ks); };
}
function listHtml(L) {
  var p = FP();
  return '<table class="fl-t"><thead><tr><th>ทะเบียน</th><th>DC</th><th>โซน</th><th>เริ่มติดลบตั้งแต่งวด</th><th class="text-right">ติดลบติดต่อกัน</th><th class="text-right">คงเหลือสุทธิงวดนี้</th><th class="text-right">ยอดยกมา (สะสม)</th></tr></thead><tbody>' +
    L.map(function (x) { var q = pq(x.plate); return '<tr class="fl-click' + (STK.sel === q ? ' vw-sel' : '') + '" data-q="' + E(q) + '" data-dc="' + E(x.dc) + '" title="ดูทุกงวดของ ' + E(x.plate) + '"><td><b>' + E(x.plate) + '</b></td><td>' + E(x.dc) + '</td><td>' + E(x.zone) + '</td><td>' + E(p.label(x.from, true)) + (x.first && p.keys.length ? ' <span class="fl-note">(งวดแรกที่มีข้อมูล)</span>' : '') + '</td><td class="text-right' + (x.n >= 4 ? ' fl-bad' : '') + '"><b>' + x.n + '</b> งวด</td><td class="text-right fl-bad">' + nf(x.net) + '</td><td class="text-right">' + nf(x.carry) + '</td></tr>'; }).join('') + '</tbody></table>';
}
function matrixHtml(L, ks) {
  return '<table class="fl-t vw-mx"><thead><tr><th>ทะเบียน</th><th>DC</th><th class="text-right">ติดลบ</th>' + ks.map(function (k) { return '<th class="text-right">' + E(shortK(k)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    L.map(function (x) { var q = pq(x.plate); return '<tr class="fl-click' + (STK.sel === q ? ' vw-sel' : '') + '" data-q="' + E(q) + '" data-dc="' + E(x.dc) + '"><td><b>' + E(x.plate) + '</b></td><td>' + E(x.dc) + '</td><td class="text-right' + (x.n >= 4 ? ' fl-bad' : '') + '">' + x.n + ' งวด</td>' +
      plateHist(q, ks).map(function (h) { return h.x ? '<td class="text-right' + (h.x.net < 0 ? ' fl-bad' : '') + (h.x.rev > 0 ? '' : ' vw-norev') + '"' + (h.x.rev > 0 ? '' : ' title="ไม่มีรายได้งวดนี้"') + '>' + nf(h.x.net) + '</td>' : '<td class="text-right fl-note">·</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
    '<p class="fl-note">ตัวเลข = คงเหลือสุทธิรายงวด (บาท) รวมทุกรหัสรถของทะเบียน · สีแดง = ติดลบ · ตัวเอียง = งวดที่ไม่มีรายได้ (ไม่นับใน “ติดลบติดต่อกัน”) · “·” = ไม่มีในไฟล์งวดนั้น</p>';
}
/* ประวัติรายทะเบียนแบบแยกรหัส: กรองตามรหัสรถที่เลือก (STK.code) — '' = ทุกรหัส */
function plateRows(q, ks, code) {
  var cn = function (c) { return String(c || '').replace(/\D/g, '').replace(/^0+/, ''); }, want = cn(code);
  return plateHist(q, ks).map(function (h) { return { k: h.k, inFile: !!h.x, parts: h.x ? h.x.parts.filter(function (y) { return !want || cn(y.code) === want; }) : [] }; });
}
function plateCodes(q, ks) { var o = []; plateHist(q, ks).forEach(function (h) { if (h.x) h.x.parts.forEach(function (y) { if (y.code && o.indexOf(y.code) < 0) o.push(y.code); }); }); return o.sort(); }
function rowsSum(H) { var t = { rev: 0, net: 0, n: 0, neg: 0, last: null }; H.forEach(function (h) { if (!h.parts.length) return; var net = 0; h.parts.forEach(function (y) { t.rev += y.rev; t.net += y.net; net += y.net; }); t.n++; if (net < 0) t.neg++; t.last = h.parts.reduce(function (a, y) { return a + y.carry; }, 0); }); return t; }
function plateCard(q, ks, AP) {
  var codes = plateCodes(q, ks), cn = function (c) { return String(c || '').replace(/\D/g, '').replace(/^0+/, ''); };
  var code = STK.code && codes.some(function (c) { return cn(c) === cn(STK.code); }) ? codes.filter(function (c) { return cn(c) === cn(STK.code); })[0] : '';
  var H = plateRows(q, ks, code), t = rowsSum(H), multi = H.some(function (h) { return h.parts.length > 1; });
  return '<div class="fl-imp" id="stk-card" style="margin:0 0 12px"><div class="fl-row" style="justify-content:space-between;align-items:center;margin-top:0"><b style="font-size:15px">🚚 ' + E(AP[q] || q) + (code ? ' · รหัส ' + E(code) : '') + '</b><span><button type="button" class="btn btn-gold" id="stk-pxlsx"' + (t.n ? '' : ' disabled') + '>⬇️ Excel ' + (code ? 'รหัสนี้' : 'ทะเบียนนี้') + '</button> <button type="button" class="btn" id="stk-close">ปิด</button></span></div>' +
    (codes.length > 1 ? '<div class="fl-bar vw-chips" style="margin:6px 0"><span class="fl-note">ทะเบียนนี้มี ' + codes.length + ' รหัสรถ:</span><button type="button" data-pc="" aria-pressed="' + !code + '">ทุกรหัส</button>' + codes.map(function (c) { return '<button type="button" data-pc="' + E(c) + '" aria-pressed="' + (c === code) + '">' + E(c) + '</button>'; }).join('') + '</div>' : '') +
    '<p class="fl-note">' + E(shortK(ks[0])) + ' – ' + E(shortK(ks[ks.length - 1])) + ' · มีข้อมูล ' + t.n + '/' + ks.length + ' งวด · ติดลบ ' + t.neg + ' งวด · รายได้รวม ' + nf(t.rev) + ' · คงเหลือสุทธิรวม ' + nf(t.net) + (t.last !== null ? ' · ยอดยกมาล่าสุด ' + nf(t.last) : '') + '</p>' +
    (multi && !code ? '<p class="fl-note">บางงวดมีมากกว่า 1 รหัสรถ/DC จึงแสดงแยกบรรทัด · รายชื่อด้านล่างนับเฉพาะรหัสที่มีรายได้ในงวดนั้น</p>' : '') +
    '<div style="overflow-x:auto;max-height:60vh"><table class="fl-t"><thead><tr><th>งวด</th><th>DC</th><th>รหัสรถ</th><th class="text-right">รายได้</th><th class="text-right">คงเหลือสุทธิ</th><th class="text-right">ยอดยกมา</th><th>ผล</th></tr></thead><tbody>' +
    H.slice().reverse().map(function (h) { return h.parts.length ? h.parts.map(function (y, i) { return '<tr>' + (i ? '' : '<td rowspan="' + h.parts.length + '">' + E(FP().label(h.k, true)) + '</td>') + '<td>' + E(y.dc) + '</td><td>' + E(y.code) + '</td>' + moneyTd(y.rev) + moneyTd(y.net, y.net < 0) + moneyTd(y.carry) + '<td' + (y.net < 0 ? ' class="fl-bad"' : '') + '>' + resL(y) + '</td></tr>'; }).join('') : '<tr><td>' + E(FP().label(h.k, true)) + '</td><td colspan="6" class="fl-note">' + (h.inFile ? 'งวดนี้ไม่มีรหัสนี้ (มีรหัสอื่นของทะเบียนนี้)' : 'ไม่มีในไฟล์งวดนี้') + '</td></tr>'; }).join('') +
    '</tbody><tfoot><tr><td colspan="3">รวม ' + t.n + ' งวด</td>' + moneyTd(t.rev) + moneyTd(t.net, t.net < 0) + '<td></td><td></td></tr></tfoot></table></div></div>';
}
/* ---------- ส่งออก Excel ---------- */
function r2(v) { return Math.round((v || 0) * 100) / 100; }
function fmtCols(ws, cols, r1, r2_) { for (var r = r1; r <= r2_; r++) cols.forEach(function (c) { var cell = ws[c + r]; if (cell && cell.t === 'n') cell.z = '#,##0;-#,##0;0'; }); }
function colL(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
/* ชีต 1 = รายชื่อตามตาราง · ชีต 2 = คงเหลือสุทธิทุกงวด (ตามช่วงที่เลือก) · ชีต 3 = รายงวดรายคัน */
function streakXlsx(L, b, ks) {
  if (!window.XLSX) { alert('โหลดตัวส่งออก Excel ไม่สำเร็จ ลองรีเฟรชหน้า'); return; }
  var p = FP(), H = ['ทะเบียน', 'DC', 'โซน', 'เริ่มติดลบตั้งแต่งวด', 'ติดลบติดต่อกัน (งวด)', 'คงเหลือสุทธิงวดนี้', 'ยอดยกมา (สะสม)'], rng = shortK(ks[0]) + ' – ' + shortK(ks[ks.length - 1]);
  var aoa = [['รายชื่อรถที่ติดลบงวดนี้ (' + L.length + ' คัน) · ' + p.spanLabel(p.cur, 'round')],
    ['คงเหลือสุทธิรายงวด < 0 ติดต่อกันจนถึงงวดนี้ · ตามตัวกรองด้านบน' + (ZONE ? ' (โซน ' + ZONE + ')' : '') + ' · ส่งออก ' + new Date().toLocaleString('th-TH')],
    [Object.keys(b).map(function (k) { return 'ติดลบ ' + k + ': ' + b[k]; }).join(' · ')], [], H];
  L.forEach(function (x) { aoa.push([x.plate, x.dc, x.zone, p.label(x.from, true) + (x.first && p.keys.length ? ' (งวดแรกที่มีข้อมูล)' : ''), x.n, r2(x.net), r2(x.carry)]); });
  var sum = function (f) { return r2(L.reduce(function (a, x) { return a + x[f]; }, 0)); }, n = aoa.length;
  aoa.push(['รวม', '', '', '', '', { t: 'n', f: 'SUM(F6:F' + n + ')', v: sum('net') }, { t: 'n', f: 'SUM(G6:G' + n + ')', v: sum('carry') }]);
  var ws = XLSX.utils.aoa_to_sheet(aoa); fmtCols(ws, ['F', 'G'], 6, n + 1);
  ws['!cols'] = [{ wch: 13 }, { wch: 26 }, { wch: 11 }, { wch: 30 }, { wch: 12 }, { wch: 16 }, { wch: 16 }]; ws['!autofilter'] = { ref: 'A5:G' + n };
  /* ชีต 2: ตารางทุกงวด */
  var m = [['คงเหลือสุทธิรายงวด (บาท) · รถที่ติดลบงวดนี้ ' + L.length + ' คัน · ' + rng], ['ช่องว่าง = ไม่มีในไฟล์งวดนั้น · รวมทุกรหัสรถ/DC ของทะเบียน รวมงวดและรหัสที่ไม่มีรายได้ จึงอาจต่างจาก คงเหลือสุทธิงวดนี้ ในชีตแรก (ดูแยกบรรทัดในชีต รายงวดรายคัน)'], [], ['ทะเบียน', 'DC', 'ติดลบติดต่อกัน (งวด)'].concat(ks.map(shortK)).concat(['รวมช่วงนี้', 'จำนวนงวดที่ติดลบ'])];
  L.forEach(function (x, i) { var hs = plateHist(pq(x.plate), ks), r = 5 + i, a = colL(3), z = colL(2 + ks.length);
    m.push([x.plate, x.dc, x.n].concat(hs.map(function (h) { return h.x ? r2(h.x.net) : null; })).concat([{ t: 'n', f: 'SUM(' + a + r + ':' + z + r + ')', v: r2(hs.reduce(function (s, h) { return s + (h.x ? h.x.net : 0); }, 0)) }, { t: 'n', f: 'COUNTIF(' + a + r + ':' + z + r + ',"<0")', v: hs.filter(function (h) { return h.x && h.x.net < 0; }).length }])); });
  var ws2 = XLSX.utils.aoa_to_sheet(m), lastC = colL(3 + ks.length); fmtCols(ws2, ks.map(function (k, i) { return colL(3 + i); }).concat([lastC]), 5, 4 + L.length);
  ws2['!cols'] = [{ wch: 13 }, { wch: 24 }, { wch: 10 }].concat(ks.map(function () { return { wch: 11 }; })).concat([{ wch: 13 }, { wch: 10 }]);
  ws2['!freeze'] = { xSplit: 1, ySplit: 4 }; ws2['!views'] = [{ state: 'frozen', xSplit: 1, ySplit: 4 }];
  /* ชีต 3: รายงวดรายคัน */
  var d = [['รายงวดรายคัน · รถที่ติดลบงวดนี้ ' + L.length + ' คัน · ' + rng], [], ['ทะเบียน', 'งวด', 'รหัสงวด', 'DC', 'รหัสรถ', 'รายได้', 'คงเหลือสุทธิ', 'ยอดยกมา', 'ผล']];
  L.forEach(function (x) { plateHist(pq(x.plate), ks).forEach(function (h) { if (!h.x) { d.push([x.plate, p.label(h.k, true), h.k, '', '', null, null, null, 'ไม่มีในไฟล์']); return; } h.x.parts.forEach(function (y) { d.push([x.plate, p.label(h.k, true), h.k, y.dc, y.code, r2(y.rev), r2(y.net), r2(y.carry), resL(y)]); }); }); });
  var ws3 = XLSX.utils.aoa_to_sheet(d); fmtCols(ws3, ['F', 'G', 'H'], 4, d.length);
  ws3['!cols'] = [{ wch: 13 }, { wch: 24 }, { wch: 11 }, { wch: 26 }, { wch: 14 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 10 }]; ws3['!autofilter'] = { ref: 'A3:I' + d.length };
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'ติดลบงวดนี้'); XLSX.utils.book_append_sheet(wb, ws2, 'ทุกงวด'); XLSX.utils.book_append_sheet(wb, ws3, 'รายงวดรายคัน');
  XLSX.writeFile(wb, 'NIMEX-รถติดลบงวดนี้-' + p.cur + (ZONE ? '-' + ZONE : '') + '.xlsx');
}
function plateXlsx(q, ks, code) {
  if (!window.XLSX) { alert('โหลดตัวส่งออก Excel ไม่สำเร็จ ลองรีเฟรชหน้า'); return; }
  var p = FP(), AP = allPlates(), pl = AP[q] || q, cn = function (c) { return String(c || '').replace(/\D/g, '').replace(/^0+/, ''); };
  var codes = plateCodes(q, ks); code = code ? codes.filter(function (c) { return cn(c) === cn(code); })[0] || '' : '';
  var H = plateRows(q, ks, code), t = rowsSum(H);
  var d = [['ทะเบียน ' + pl + (code ? ' · รหัสรถ ' + code : codes.length > 1 ? ' · ทุกรหัส (' + codes.join(', ') + ')' : '') + ' · ' + shortK(ks[0]) + ' – ' + shortK(ks[ks.length - 1])], ['แยกบรรทัดตามรหัสรถ/DC · ส่งออก ' + new Date().toLocaleString('th-TH')], [], ['งวด', 'รหัสงวด', 'DC', 'รหัสรถ', 'รายได้', 'คงเหลือสุทธิ', 'ยอดยกมา', 'ผล']];
  H.forEach(function (h) { if (!h.parts.length) { d.push([p.label(h.k, true), h.k, '', '', null, null, null, h.inFile ? 'ไม่มีรหัสนี้' : 'ไม่มีในไฟล์']); return; } h.parts.forEach(function (y) { d.push([p.label(h.k, true), h.k, y.dc, y.code, r2(y.rev), r2(y.net), r2(y.carry), resL(y)]); }); });
  var n = d.length;
  d.push(['รวม', '', '', '', { t: 'n', f: 'SUM(E5:E' + n + ')', v: r2(t.rev) }, { t: 'n', f: 'SUM(F5:F' + n + ')', v: r2(t.net) }, '', '']);
  var ws = XLSX.utils.aoa_to_sheet(d); fmtCols(ws, ['E', 'F', 'G'], 5, n + 1);
  ws['!cols'] = [{ wch: 24 }, { wch: 11 }, { wch: 26 }, { wch: 14 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 12 }];
  var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'รายงวด');
  XLSX.writeFile(wb, 'NIMEX-ทะเบียน-' + pl.replace(/[\\\/:*?"<>|]/g, '') + (code ? '-' + code : '') + '-' + ks[0] + '-' + ks[ks.length - 1] + '.xlsx');
}

/* ---------- เริ่ม ---------- */
function start() {
  buildBar(); syncBar();
  var og = window.getFiltered;
  window.getFiltered = getFiltered = function () { var r = og(); return ZONE ? r.filter(function (x) { return Z(x.dc_name) === ZONE; }) : r; };
  var oreset = window.resetAllSlicers; if (oreset) window.resetAllSlicers = resetAllSlicers = function () { ZONE = ''; syncBar(); return oreset.apply(this, arguments); };
  var orisk = window.renderRisk;
  window.renderExec = renderExec = renderExecNew; window.renderTeam = renderTeam = renderTeamNew; window.renderTrend = renderTrend = renderTrendNew;
  window.renderRisk = renderRisk = function () { orisk(); renderStreak(); };
}
var renderExecNew = renderExec, renderTeamNew = renderTeam, renderTrendNew = renderTrend;
window.ftoViews = { start: start, sync: syncBar, metrics: M, streaks: streaks, plateHist: function (q, ks) { return plateHist(pq(q), ks || stkAll()); }, _x: { streakXlsx: function (L, b, ks) { return streakXlsx(L, b, ks); }, plateXlsx: function (q, ks, c) { return plateXlsx(q, ks, c); }, searchPlates: function (v) { return searchPlates(v); }, stkKeys: stkKeys, STK: STK }, get zone() { return ZONE; }, base: function (rows) { var z = ZONE, keep = DB; ZONE = ''; if (rows) DB = rows; try { return getFiltered(); } finally { ZONE = z; DB = keep; } }, setZone: function (z) { ZONE = z; syncBar(); renderCurrentPage(); } };
})();
