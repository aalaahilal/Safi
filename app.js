SAFI.init();
const W = SAFI.trText;
function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 2; let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#0a1128"/></svg>`;
}
{ const sq = document.getElementById('siteqr'); if (sq) { sq.innerHTML = qrSvg(location.origin + '/'); sq.onclick = () => qrBig(location.origin + '/', 'امسح الباركود لفتح صافي'); } }
function qrBig(text, title) {
  const o = document.createElement('div'); o.className = 'qrov';
  o.innerHTML = `<div class="qrcard"><b>${title}</b><div class="qrbig">${qrSvg(text)}</div></div>`;
  o.onclick = () => o.remove(); document.body.appendChild(o);
}

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kd = f => (f / 1000).toFixed(3).replace(/\.?0+$/, '') + ' د.ك';

// أنواع الطلعات: أضف نوعاً جديداً هنا (وأضفه أيضاً في check داخل schema.sql)
const TYPES = {
  kashta:   { color: '#e8602c', label: 'كشتة',     icon: '🔥', items: ['حطب', 'فحم', 'لحم', 'ماي', 'قهوة وشاي', 'بنزين', 'إيجار خيمة'] },
  chalet:   { color: '#1e90d6', label: 'شاليه',    icon: '🏖️', items: ['إيجار الشاليه', 'أكل', 'مشاوي', 'مشروبات', 'فحم', 'تأمين'] },
  jakhoor:  { color: '#d98a1f', label: 'جاخور',    icon: '🐎', items: ['دخول الجاخور', 'أكل', 'مشاوي', 'ماي', 'بنزين'] },
  travel:   { color: '#5b5fe0', label: 'سفر',      icon: '✈️', items: ['تذاكر', 'فندق', 'أكل', 'مواصلات', 'تأشيرة', 'تسوق'] },
  sea: { color: '#0e9fb5', label: 'رحلة بحرية', icon: '⛵', items: ['إيجار القارب', 'بنزين', 'أكل', 'مشروبات', 'معدات صيد'] },
  custom:   { color: '#22a06b', label: 'مناسبة خاصة', home: 'تنظيم مناسبتك الخاصة', icon: '🎉', ask: true, items: ['أكل', 'مشروبات', 'إيجار', 'مواصلات', 'هدايا', 'تجهيزات'] },
};
const qs = new URLSearchParams(location.search);
const tripId = qs.get('t');
if (tripId) { ['hero', 'feats'].forEach(i => document.getElementById(i)?.remove()); $app.classList.add('trip'); }
const orgMode = qs.get('m') === 'org';   // المنظم (المحاسب): يسجّل الأسماء والمصاريف بنفسه
const pickMode = qs.get('m') === 'pick'; // شاشة اختيار الطريقة بعد إنشاء الطلعة
const tripLink = () => location.origin + location.pathname + '?t=' + tripId;
const orgLink = () => tripLink() + '&m=org';
let S = { trip: null, members: [], expenses: [] };
let splitSel = null, editingId = null, lastKey = null, otherOn = false, meetEdit = false, tab = (history.state && history.state.tab) || '';
const MEET_RE = /^https:\/\/(www\.google\.com\/maps|google\.com\/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.apple\.com|maps\.apple|www\.waze\.com|waze\.com|ul\.waze\.com)([/?#]\S*)?$/;
const fmtNum = f => String(+(f / 1000).toFixed(3));

// زر الرجوع في الهاتف: يغلق القسم المفتوح أولاً بدل مغادرة الطلعة
function goTab(k) {
  if (k === tab) { if (history.state && history.state.tab) history.back(); else { tab = ''; render(); } return; }
  if (history.state && history.state.tab) history.replaceState({ tab: k }, ''); else history.pushState({ tab: k }, '');
  tab = k; render();
}
window.addEventListener('popstate', e => { if (tripId && !pickMode && typeof render === 'function') { tab = (e.state && e.state.tab) || ''; render(); } });

function home() {
  const create = async (type, name, onFail) => {
    const { data, error } = await db.rpc('create_trip', { p_type: type, p_name: name });
    if (error) { onFail(); return alert('تعذر إنشاء الطلعة: ' + error.message); }
    location.href = `?t=${data.id}&m=pick`;
  };
  $app.innerHTML = `
    <h2 class="section-title" id="types">اختر نوع الطلعة</h2>
      <div class="types">${Object.entries(TYPES).map(([k, t]) =>
        `<button class="type" data-k="${k}" style="--t:${t.color}"><span class="i">${t.icon}</span><b>${t.home || t.label}</b></button>`).join('')}</div>
      <div id="ask" class="hide" style="margin-top:12px">
        <input id="tn" maxlength="80" placeholder="مثال: حفل تخرج سارة">
        <button class="btn" id="go">ابدأ</button></div>`;
  $app.classList.add('home');
  const cta = document.querySelector('.hero-cta');
  const showTypes = () => { document.getElementById('hero').classList.add('gone'); $app.classList.add('shown'); window.scrollTo({ top: 0 }); };
  const showHero = () => { document.getElementById('hero').classList.remove('gone'); $app.classList.remove('shown'); window.scrollTo({ top: 0 }); };
  if (cta) cta.onclick = e => { e.preventDefault(); if (!(history.state && history.state.types)) history.pushState({ types: 1 }, ''); showTypes(); };
  if (cta && history.state && history.state.types) showTypes();
  window.addEventListener('popstate', e => { if (!cta) return; if (e.state && e.state.types) showTypes(); else showHero(); });
  if (new URLSearchParams(location.search).get('go') === 'types' && cta) cta.click();
  let busy = false;
  $app.querySelectorAll('.type').forEach(b => b.onclick = () => {
    const type = b.dataset.k;
    if (TYPES[type].ask) {   // المناسبة الخاصة: يكتب اسمها أولاً
      b.classList.add('on'); document.getElementById('ask').classList.remove('hide'); document.getElementById('tn').focus(); return;
    }
    if (busy) return; busy = true; b.classList.add('on');
    create(type, TYPES[type].label, () => { busy = false; b.classList.remove('on'); });
  });
  document.getElementById('go').onclick = () => {
    if (busy) return; busy = true;
    create('custom', document.getElementById('tn').value.trim() || TYPES.custom.label, () => { busy = false; });
  };
}

let lastSnap = '', lastChanged = true;
async function load() {
  const { data } = await db.rpc('get_trip', { p_trip: tripId });
  if (!data) { $app.innerHTML = '<div class="card">الطلعة غير موجودة. <a href="./">ابدأ طلعة جديدة</a></div>'; return false; }
  const snap = JSON.stringify(data); lastChanged = snap !== lastSnap; lastSnap = snap;
  S = { trip: data.trip, members: data.members || [], expenses: data.expenses || [] };
  return true;
}

// من يخصهم المصروف: إن شمل كل من كان في الطلعة وقت إضافته فهو «على الجميع» (يدخل فيه من انضم لاحقاً)، وإلا فالأشخاص المحددون فقط
const isAll = e => S.members.filter(m => m.created_at <= e.created_at).every(m => (e.split_among || []).includes(m.id));
const sharers = e => isAll(e) ? S.members.map(m => m.id) : (e.split_among || []).filter(id => S.members.some(m => m.id === id));
const splitTxt = e => isAll(e) ? 'على الجميع' : 'على ' + sharers(e).map(id => nm(id)).join('، ');
function settle() {
  const bal = {}; S.members.forEach(m => bal[m.id] = 0);
  S.expenses.forEach(e => {
    const ids = sharers(e);
    if (!ids.length || !(e.paid_by in bal)) return;
    const base = Math.floor(e.amount_fils / ids.length);
    let rem = e.amount_fils - base * ids.length;
    ids.forEach(i => { bal[i] -= base + (rem-- > 0 ? 1 : 0); });
    bal[e.paid_by] += e.amount_fils;
  });
  const cr = [], de = [];
  Object.entries(bal).forEach(([id, v]) => v > 0 ? cr.push([id, v]) : v < 0 && de.push([id, -v]));
  const transfers = [];
  while (cr.length && de.length) {
    cr.sort((a, b) => b[1] - a[1]); de.sort((a, b) => b[1] - a[1]);
    const a = Math.min(cr[0][1], de[0][1]);
    transfers.push({ from: de[0][0], to: cr[0][0], amount: a });
    cr[0][1] -= a; de[0][1] -= a;
    if (!cr[0][1]) cr.shift(); if (!de[0][1]) de.shift();
  }
  return { bal, transfers };
}
const phoneOf = id => (S.members.find(m => m.id === id) || {}).phone || '';
const normPhone = p => { p = String(p || '').replace(/\D/g, ''); return p.length === 11 && p.startsWith('965') ? p.slice(3) : p; };
const nkey = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
const DUP_MSG = names => `الاسم مكرر: ${names.join('، ')}\nاكتب اسمك الثنائي (مثل: محمد أحمد) ليتميّز عن الذي دخل قبلك`;
const nm = id => (S.members.find(m => m.id === id) || { name: '؟' }).name;

function ctx(me) {
  const T = TYPES[S.trip.type] || TYPES.kashta;
  if (editingId && !S.expenses.some(e => e.id === editingId)) editingId = null;
  const ed = editingId ? S.expenses.find(e => e.id === editingId) : null;
  const key = editingId || '';
  const same = key === lastKey && document.getElementById('et');
  const payer = same ? (document.getElementById('payer')?.value || me) : ed ? ed.paid_by : me;
  const vTitle = same ? document.getElementById('et').value : ed ? ed.title : '';
  const vAmount = same ? document.getElementById('ea').value : ed ? ed.amount_fils / 1000 : '';
  if (!same) splitSel = ed ? (isAll(ed) ? null : sharers(ed)) : null;
  lastKey = key;
  const { bal, transfers } = settle();
  const custom = [...new Set(S.expenses.flatMap(e => e.title.split('،').map(x => x.trim()).filter(Boolean)))].filter(t => !T.items.includes(t));
  const total = S.expenses.reduce((s, e) => s + e.amount_fils, 0);
  const taken = new Set(S.trip.type === 'travel' ? [] : S.expenses.filter(e => e.id !== editingId).flatMap(e => e.title.split('،').map(x => x.trim())));
  const parts = vTitle.split('، ').map(x => x.trim()).filter(Boolean);
  const showTitle = otherOn || parts.some(p => ![...T.items, ...custom].includes(p));
  return { T, ed, payer, vTitle, vAmount, bal, transfers, custom, total, showTitle, parts, taken, ask: !me, noForm: !orgMode && !me };
}

const ITEM_ICON = { 'حطب': '🪵', 'فحم': '🔥', 'لحم': '🥩', 'ماي': '💧', 'قهوة وشاي': '☕', 'بنزين': '⛽', 'إيجار خيمة': '⛺', 'إيجار الشاليه': '🏠', 'أكل': '🍔', 'مشاوي': '🍖', 'مشروبات': '🥤', 'تأمين': '🛡️', 'دخول الجاخور': '🎟️', 'تذاكر': '🎫', 'فندق': '🏨', 'مواصلات': '🚗', 'تأشيرة': '🛂', 'تسوق': '🛍️', 'إيجار القارب': '🛥️', 'معدات صيد': '🎣', 'هدية': '🎁', 'إيجار': '🏷️', 'هدايا': '🎁', 'تجهيزات': '🧰' };
// بطاقات المصاريف والتسوية مشتركة بين صفحة الربع وصفحة المنظم
const expenseCards = (c, extra = '') => `
    ${c.noForm ? '' : `<div class="card"><h2>${c.ed ? '✎ عدّل المصروف' : 'أضف مصروف'}</h2>
      ${S.members.length < (orgMode ? 2 : 1) ? `<p class="muted">${orgMode ? 'أضف شخصين على الأقل من قسم الأشخاص.' : 'يلزم شخصان على الأقل في قسم الأشخاص لتبدؤوا بإضافة المصاريف.'}</p>` : `
      <div class="muted" style="margin-bottom:6px">اختر البند:</div>
      <div class="itgrid">${[...c.T.items, ...c.custom].map(i => `<button class="itm ${c.parts.includes(i) ? 'on' : ''} ${c.taken.has(i) ? 'taken' : ''}" data-i="${esc(i)}" ${c.taken.has(i) ? 'disabled' : ''}><span>${esc(i)}</span><em>${ITEM_ICON[i] || '🧾'}</em></button>`).join('')}<button class="itm ${c.showTitle ? 'on' : ''}" id="other"><span>أخرى</span><em>📦</em></button></div>
      <input id="et" class="${c.showTitle ? '' : 'hide'}" placeholder="اكتب اسم البند" value="${esc(c.vTitle)}">
      <input id="ea" type="number" inputmode="decimal" step="0.001" min="0" placeholder="المبلغ بالدينار" value="${c.vAmount}">
      ${orgMode ? '' : `<input type="hidden" id="payer" value="${c.payer || ''}">`}
      ${orgMode ? `<div class="muted" style="margin-bottom:6px">من دفع؟</div><input type="hidden" id="payer" value="${c.payer || ''}"><div class="chips" style="margin-bottom:12px">${S.members.map(m => `<button class="chip ${m.id === c.payer ? 'on' : ''}" data-p="${m.id}">${m.id === c.payer ? '✓ ' : ''}${esc(m.name)}</button>`).join('')}</div>` : ''}
      <div class="muted" style="margin-bottom:6px">يُحسب على:</div>
      <div class="chips" style="margin-bottom:6px"><button class="chip ${splitSel === null ? 'on' : ''}" id="spall">${splitSel === null ? '✓ ' : ''}الكل</button>${S.members.map(m => { const on = splitSel === null || splitSel.includes(m.id); return `<button class="chip ${on ? 'on' : 'off'}" data-s="${m.id}">${on ? '✓ ' : ''}${esc(m.name)}</button>`; }).join('')}</div>
      <p class="muted" style="font-size:13px;margin:0 0 12px">اضغط على اسم لإضافته في الحسبة أو استبعاده، أو «الكل» لإضافة الجميع.</p>
      <button class="btn" id="add">${c.ed ? 'احفظ التعديل' : 'أضف المصروف'}</button>
      ${c.ed ? '<button class="btn ghost" id="cancel" style="margin-top:8px">إلغاء التعديل</button>' : ''}`}</div>`}
    <!--@list--><div class="card"><h2>المصاريف · المجموع ${kd(c.total)}</h2>
      ${S.expenses.map(e => `<div class="item"><div>${esc(e.title)}<small>${esc(nm(e.paid_by))} دفع · ${esc(splitTxt(e))}</small></div>
        <div>${kd(e.amount_fils)} <button class="x e" data-e="${e.id}" title="تعديل">✎</button> <button class="x" data-d="${e.id}" title="حذف">×</button></div></div>`).join('') || '<p class="muted">لا توجد مصاريف بعد</p>'}</div>
    <!--@settle--><div class="card"><h2>التسوية</h2>
      ${extra}
      ${c.transfers.map(t => `<div class="tr">${esc(nm(t.from))} يحوّل ${kd(t.amount)} إلى ${esc(nm(t.to))}
        <div class="muted">${phoneOf(t.to) ? `ومض: <b dir="ltr">${esc(phoneOf(t.to))}</b> ` : ''}</div>
        ${phoneOf(t.to) ? `<a class="btn alt" style="display:block;text-align:center;text-decoration:none;margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/965${esc(phoneOf(t.to))}?text=${encodeURIComponent(W(`السلام عليكم ${nm(t.to)}، حوّلت لك ${kd(t.amount)} على ومض ${phoneOf(t.to)} (${S.trip.name})`))}">أرسل لـ ${esc(nm(t.to))} بالواتساب</a>` : ''}</div>`).join('') || '<p class="muted">الكل صافي 🎉</p>'}
      <div style="margin:10px 0">${S.members.map(m => `<div class="item"><span>${esc(m.name)}</span><b class="${c.bal[m.id] >= 0 ? 'pos' : 'neg'}">${c.bal[m.id] >= 0 ? '+' : '-'}${kd(Math.abs(c.bal[m.id]))}</b></div>`).join('')}</div>
      ${S.expenses.length ? '<button class="btn alt" id="wa">أرسل المصاريف والتسوية بالواتساب</button>' : ''}</div>`;

function render() { const r = pickMode ? renderPick() : orgMode ? renderOrg() : renderTrip(); $app.classList.toggle('fit', !tab && !pickMode); $app.classList.toggle('tabopen', !!tab && !pickMode); return r; }

const meetCard = () => {
  const t = S.trip, has = t.meet_url && MEET_RE.test(t.meet_url) && !meetEdit;
  const waText = W('مكان التجمع:') + (t.meet_note ? ' ' + t.meet_note : '') + '\n' + (t.meet_url || '');
  return `<div class="card"><h2>📍 مكان التجمع</h2>` + (has ? `
      ${t.meet_note ? `<p style="font-weight:700;margin-bottom:10px">${esc(t.meet_note)}</p>` : ''}
      <a class="btn" style="text-align:center;text-decoration:none;margin-bottom:8px" target="_blank" rel="noopener noreferrer" href="${esc(t.meet_url)}">افتح الخريطة</a>
      <div class="row"><a class="btn alt" style="text-align:center;text-decoration:none" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(waText)}">أرسل الموقع بالواتساب</a>
      <button class="btn ghost" id="medit">تعديل</button></div>` : `
      <input id="mu" inputmode="url" dir="ltr" placeholder="ألصق رابط الموقع من خرائط Google" value="${esc(t.meet_url || '')}">
      <input id="mnote" maxlength="100" placeholder="وصف المكان (اختياري)، مثال: عند البوابة الثانية" value="${esc(t.meet_note || '')}">
      <button class="btn" id="msave">حفظ الموقع</button>
      <button class="btn ghost" id="mhere" style="margin-top:8px">استخدم موقعي الحالي</button>
      ${t.meet_url ? '<button class="btn ghost" id="mclear" style="margin-top:8px">حذف الموقع</button>' : ''}`) + `</div>`;
};

const ICONS = {
  meet: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 4.5"/>',
  exp: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/>',
  settle: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
  org: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
};
const svgI = k => `<svg viewBox="0 0 24 24">${ICONS[k]}</svg>`;
const splitCards = html => { const [form, rest] = html.split('<!--@list-->'); const [list, settle] = rest.split('<!--@settle-->'); return { form, list, settle }; };
const allPanes = p => ['meet', 'people', 'exp', 'settle'].map(k => `<section class="pane" id="pane-${k}">${p[k]}</section>`).join('');
const TABCOL = { meet: '#1e90d6', people: '#e8602c', exp: '#22a06b', settle: '#5b5fe0' };
const tabsBar = () => {
  const T = [['meet', 'مكان التجمع', S.trip.meet_url ? '✓' : ''], ['people', 'الأشخاص', S.members.length || ''], ['exp', 'المصاريف', S.expenses.length || ''], ['settle', 'التسوية', '']];
  return `<div class="tabs ${tab ? '' : 'big'}">${T.map(([k, l, n]) => `<button class="tab ${tab === k ? 'on' : ''}" data-tab="${k}" style="--t:${TABCOL[k]}">${svgI(k)}<span>${l}</span>${n !== '' ? `<i>${n}</i>` : ''}</button>`).join('')}</div>`;
};

function renderPick() {
  $app.classList.add('pick');
  const T = TYPES[S.trip.type] || TYPES.kashta;
  $app.innerHTML = `
    <a class="backlink" href="./">→ رجوع</a>
    <div class="card thead" style="--t:${T.color}"><h2>${T.icon} ${T.label}</h2>
      ${S.trip.name !== T.label ? `<p style="font-size:20px;font-weight:700">${esc(S.trip.name)}</p>` : ''}</div>
    <h2 class="section-title" style="margin:14px 0 10px">كيف تبي تدير الطلعة؟</h2>
    <div class="pickgrid">
      <button class="tile" id="pickorg">${svgI('org')}<span>أدير الحسبة بنفسي</span><small>أضيف الأشخاص والمصاريف وأرسل التسوية</small></button>
      <button class="tile alt" id="pickgroup">${svgI('people')}<span>أنشر الرابط والكل يضيف</span><small>كل واحد يدخل من الرابط ويضيف مصاريفه</small></button></div>`;
  document.getElementById('pickorg').onclick = () => { location.href = orgLink(); };
  document.getElementById('pickgroup').onclick = () => { location.href = tripLink(); };
}

function renderTrip() {
  const me = localStorage.getItem('safi_me_' + tripId);
  const c = ctx(me), T = c.T;
  const got = c.transfers.filter(t => t.to === me).reduce((a, t) => a + t.amount, 0);
  const extra = me && got && !phoneOf(me) ? `<div class="tr note">ستستلم ${kd(got)}. أضف رقم ومض ليحوّل لك الربع بسهولة:
        <div class="row" style="margin-top:8px"><input id="mp" inputmode="numeric" maxlength="14" placeholder="مثال: 99998888" style="margin:0"><button class="btn ghost" id="sp" style="flex:0 0 90px">حفظ</button></div></div>` : '';
  const ex = splitCards(expenseCards(c, extra));
  const people = `<div class="card"><h2>الربع (${S.members.length})</h2>
      <div class="chips">${S.members.map(m => `<span class="chip m">${esc(m.name)}${m.id === me ? ' (أنت)' : ''}</span>`).join('') || '<span class="muted">ما أحد انضم بعد</span>'}</div>
      ${me ? ''
      : `<input id="mn" placeholder="اسمك"><input id="mp" inputmode="numeric" maxlength="14" placeholder="رقم ومض لاستلام التحويلات (اختياري)"><button class="btn" id="join">انضم</button>`}</div>`;
  const panes = { meet: meetCard(), people, exp: ex.form + ex.list, settle: ex.settle };
  $app.innerHTML = `
    <div class="card thead" style="--t:${T.color}"><h2>${T.icon} ${T.label}</h2>
      ${S.trip.name !== T.label ? `<p style="font-size:20px;font-weight:700">${esc(S.trip.name)}</p>` : ''}
      <div class="row" style="margin-top:10px">
        <button class="btn alt" id="share">شارك رابط الطلعة بالواتساب</button>
        <button class="qrbox" id="qrbtn" aria-label="QR">${qrSvg(tripLink())}</button></div>
      <p class="ret">🕒 تُحذف بيانات هذه الطلعة تلقائياً بعد 30 يوماً من آخر نشاط</p>
</div>
    ${tabsBar()}
    ${tab ? `<div class="pw">${panes[tab]}</div>` : ''}`;
  bind(T, c.transfers);
}

function renderOrg() {
  const c = ctx(null), T = c.T;
  const ex = splitCards(expenseCards(c));
  const people = `<div class="card"><h2>الأشخاص (${S.members.length})</h2>
      <div class="chips">${S.members.map(m => `<span class="chip m">${esc(m.name)}${m.phone ? ` · <span dir="ltr">${esc(m.phone)}</span>` : ''} <button class="x e" data-ph="${m.id}" title="رقم ومض">☎</button><button class="x" data-rm="${m.id}" title="حذف">×</button></span>`).join('') || '<span class="muted">لا أحد بعد</span>'}</div>
      ${S.members.length ? '<div class="muted" style="font-size:13px;margin:8px 0 4px;display:flex;flex-direction:column;gap:2px"><span><b>☎</b> لإضافة رقم ومض للشخص أو تعديله</span><span><b style="color:var(--neg)">×</b> لحذف الشخص</span></div>' : ''}
      <input id="on" placeholder="الاسم (أو عدة أسماء مفصولة بفاصلة)">
      <button class="btn" id="oadd">أضف</button></div>`;
  const panes = { meet: meetCard(), people, exp: ex.form + ex.list, settle: ex.settle };
  $app.innerHTML = `
    <div class="card thead" style="--t:${T.color}"><h2>${T.icon} ${T.label} · المنظم</h2>
      ${S.trip.name !== T.label ? `<p style="font-size:20px;font-weight:700">${esc(S.trip.name)}</p>` : ''}
      <p class="ret">🕒 تُحذف بيانات هذه الطلعة تلقائياً بعد 30 يوماً من آخر نشاط</p>
      <div class="row" style="margin-top:8px"><button class="btn alt" id="cpadm">🔗 احفظ رابط طلعتك · يبقى 30 يوماً</button></div>
      <div class="hbar"><button id="chtype">✎ تغيير النوع</button></div></div>
    ${tabsBar()}
    ${tab ? `<div class="pw">${panes[tab]}</div>` : ''}
    <button class="deltrip" id="deltrip">🗑 احذف الطلعة الآن</button>`;
  bind(T, c.transfers);
}

function bind(T, transfers) {
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => goTab(b.dataset.tab));
  const link = tripLink(), $ = id => document.getElementById(id);
  if ($('share')) $('share').onclick = () => open('https://wa.me/?text=' + encodeURIComponent(W(`${S.trip.name}\nأضف مصاريفك هنا:`) + '\n' + link + (S.trip.meet_url ? '\n' + W('مكان التجمع:') + (S.trip.meet_note ? ' ' + S.trip.meet_note : '') + '\n' + S.trip.meet_url : '')));
  if ($('cpadm')) $('cpadm').onclick = async () => {
    const url = orgLink(), b = $('cpadm'), old = b.textContent;
    try { if (navigator.share) { await navigator.share({ title: 'صافي', text: 'رابط طلعتي (صالح 30 يوماً)', url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); b.textContent = 'تم النسخ ✓ احتفظ به'; } catch (e) { prompt('انسخ الرابط واحتفظ به:', url); }
    setTimeout(() => { const x = $('cpadm'); if (x) x.textContent = old; }, 2500);
  };
  if ($('chtype')) $('chtype').onclick = typeSheet;
  if ($('deltrip')) $('deltrip').onclick = async () => {
    if (!confirm('حذف الطلعة نهائياً مع كل أشخاصها ومصاريفها؟ لا يمكن التراجع.')) return;
    const { error } = await db.rpc('delete_trip', { p_trip: tripId });
    if (error) { alert(error.message); return; }
    try { localStorage.removeItem('safi_me_' + tripId); } catch (e) {}
    location.href = './';
  };
  if ($('qrbtn')) $('qrbtn').onclick = () => qrBig(link, 'امسح الباركود للدخول للطلعة');
  if ($('join')) $('join').onclick = async () => {
    const name = $('mn').value.trim(); if (!name) return;
    const ph = normPhone($('mp').value);
    if (ph && ph.length !== 8) return alert('رقم الهاتف لازم يكون 8 أرقام');
    if (S.members.some(m => nkey(m.name) === nkey(name))) return alert(DUP_MSG([name]));
    const { data, error } = await db.rpc('join_trip', { p_trip: tripId, p_name: name, p_phone: ph || '' });
    if (error) return alert(error.message);
    localStorage.setItem('safi_me_' + tripId, data.id); lastKey = null; if (history.state && history.state.tab) history.replaceState({ tab: 'exp' }, ''); else history.pushState({ tab: 'exp' }, ''); tab = 'exp'; refresh();
  };
  const saveMeet = async (url, note) => {
    if (url && !MEET_RE.test(url)) return alert('رابط الموقع غير صالح، الصق رابطاً من خرائط Google أو Apple أو Waze');
    const { error } = await db.rpc('set_meet', { p_trip: tripId, p_url: url, p_note: note });
    if (error) return alert(error.message);
    meetEdit = false; refresh();
  };
  if ($('msave')) $('msave').onclick = () => { const u = $('mu').value.trim(); if (!u) return alert('ألصق رابط الموقع أو اضغط «استخدم موقعي الحالي»'); saveMeet(u, $('mnote').value.trim()); };
  if ($('mclear')) $('mclear').onclick = () => saveMeet('', '');
  if ($('medit')) $('medit').onclick = () => { meetEdit = true; render(); };
  if ($('mhere')) $('mhere').onclick = () => {
    if (!navigator.geolocation) return alert('المتصفح لا يدعم تحديد الموقع، الصق الرابط بدلاً من ذلك');
    const b = $('mhere'); b.disabled = true; b.textContent = '...';
    navigator.geolocation.getCurrentPosition(
      p => saveMeet(`https://www.google.com/maps?q=${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`, $('mnote').value.trim()),
      () => { b.disabled = false; b.textContent = 'استخدم موقعي الحالي'; alert('تعذر تحديد موقعك، اسمح للموقع بالوصول للموقع الجغرافي أو الصق الرابط'); },
      { enableHighAccuracy: true, timeout: 15000 });
  };
  if ($('oadd')) $('oadd').onclick = async () => {
    const names = $('on').value.split(/[,،\n]+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (!names.length) return;
    const seen = new Set(S.members.map(m => nkey(m.name))), dups = [];
    names.forEach(n => { const k = nkey(n); seen.has(k) ? dups.push(n) : seen.add(k); });
    if (dups.length) return alert(DUP_MSG(dups));
    const btn = $('oadd'); btn.disabled = true; btn.textContent = '...';
    for (const n of names) {
      const { error } = await db.rpc('join_trip', { p_trip: tripId, p_name: n, p_phone: '' });
      if (error) { alert(error.message); break; }
    }
    refresh();
  };
  document.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
    const m = S.members.find(x => x.id === b.dataset.rm); if (!m) return;
    if (!confirm(`حذف ${m.name} من الطلعة؟`)) return;
    const { error } = await db.rpc('remove_member', { p_trip: tripId, p_member: m.id });
    if (error) alert(error.message); refresh();
  });
  document.querySelectorAll('[data-ph]').forEach(b => b.onclick = async () => {
    const m = S.members.find(x => x.id === b.dataset.ph); if (!m) return;
    const v = prompt(`رقم ومض لـ ${m.name} (8 أرقام، اتركه فارغاً للحذف):`, m.phone || ''); if (v === null) return;
    const ph = normPhone(v);
    if (ph && ph.length !== 8) return alert('رقم الهاتف لازم يكون 8 أرقام');
    const { error } = await db.rpc('set_phone', { p_trip: tripId, p_member: m.id, p_phone: ph || '' });
    if (error) alert(error.message); refresh();
  });
  if ($('other')) $('other').onclick = () => {
    otherOn = true; const v = $('et').value.trim(); $('et').value = v ? v + '، ' : ''; $('et').classList.remove('hide');
    $('other').classList.add('on'); $('et').focus();
  };
  if ($('sp')) $('sp').onclick = async () => {
    const ph = normPhone($('mp').value);
    if (ph && ph.length !== 8) return alert('رقم الهاتف لازم يكون 8 أرقام');
    const btn = $('sp'); btn.disabled = true; btn.textContent = '...';
    const { error } = await db.rpc('set_phone', { p_trip: tripId, p_member: localStorage.getItem('safi_me_' + tripId), p_phone: ph || '' });
    if (error) { btn.disabled = false; btn.textContent = 'حفظ'; return alert(error.message); }
    await refresh();
    const done = document.getElementById('sp');
    if (done) { done.textContent = 'تم الحفظ ✓'; setTimeout(() => { const x = document.getElementById('sp'); if (x) x.textContent = 'حفظ'; }, 2000); }
  };
  document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const known = [...document.querySelectorAll('[data-i]')].map(x => x.dataset.i);
    let parts = $('et').value.split('،').map(x => x.trim()).filter(Boolean);
    parts = parts.includes(b.dataset.i) ? parts.filter(p => p !== b.dataset.i) : [...parts, b.dataset.i];
    $('et').value = parts.join('، ');
    b.classList.toggle('on', parts.includes(b.dataset.i));
    if (!parts.some(p => !known.includes(p)) && !otherOn) $('et').classList.add('hide');
    if (!$('ea').value && parts.length === 1) $('ea').focus();
  });
  if ($('add')) $('add').onclick = async () => {
    const title = $('et').value.trim(), fils = Math.round(parseFloat($('ea').value) * 1000);
    const split = splitSel === null ? S.members.map(m => m.id) : splitSel;
    if (!split.length) return alert('اختر من يشارك في المصروف');
    if (S.trip.type !== 'travel' && title.split('،').some(p => S.expenses.some(e => e.id !== editingId && e.title.split('،').map(x => x.trim()).includes(p.trim())))) return alert('أحد البنود مضاف مسبقاً');
    if (!title) return alert('اختر البند أو اكتب اسمه'); if (!(fils > 0)) return alert('اكتب المبلغ'); if (!$('payer').value) return alert('اختر من دفع');
    const row = { p_trip: tripId, p_title: title, p_amount: fils, p_paid_by: $('payer').value, p_split: split };
    const { error } = editingId
      ? await db.rpc('update_expense', { ...row, p_id: editingId })
      : await db.rpc('add_expense', row);
    if (error) return alert(error.message);
    editingId = null; lastKey = null; otherOn = false; refresh();
  };
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
    $('payer').value = b.dataset.p;
    document.querySelectorAll('[data-p]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.textContent = (on ? '✓ ' : '') + nm(x.dataset.p); });
  });
  if ($('spall')) $('spall').onclick = () => { splitSel = null; render(); };
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const cur = splitSel === null ? S.members.map(m => m.id) : splitSel, id = b.dataset.s;
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    splitSel = next.length === S.members.length ? null : next; render();
  });
  if ($('cancel')) $('cancel').onclick = () => { editingId = null; lastKey = null; otherOn = false; render(); };
  document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => {
    editingId = b.dataset.e; render();
    $('et').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  document.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => {
    if (confirm('حذف هذا المصروف؟')) { const { error } = await db.rpc('delete_expense', { p_trip: tripId, p_id: b.dataset.d }); if (error) alert(error.message); refresh(); }
  });
  if ($('wa')) $('wa').onclick = () => {
    const total = S.expenses.reduce((s, e) => s + e.amount_fils, 0);
    const lines = [...S.expenses].reverse().map(e => `• ${e.title}: ${kd(e.amount_fils)} (${nm(e.paid_by)} دفع، ${splitTxt(e)})`);
    const txt = `${S.trip.name}\n\nالمصاريف:\n${lines.join('\n')}\n\nالمجموع: ${kd(total)}\n\nالتسوية:\n` +
      (transfers.length ? transfers.map(t => `• ${nm(t.from)} يحوّل ${kd(t.amount)} إلى ${nm(t.to)}${phoneOf(t.to) ? ' (ومض: ' + phoneOf(t.to) + ')' : ''}`).join('\n') : 'الكل صافي');
    open('https://wa.me/?text=' + encodeURIComponent(W(txt)), '_blank');
  };
}

function typeSheet() {
  const o = document.createElement('div'); o.className = 'qrov';
  o.innerHTML = `<div class="qrcard" style="max-width:340px;width:100%"><b>اختر نوع الطلعة</b><div class="itgrid" style="grid-template-columns:repeat(2,1fr);margin:12px 0 0">${Object.entries(TYPES).map(([k, t]) => `<button class="itm ${k === S.trip.type ? 'on' : ''}" data-k="${k}"><span>${t.label}</span><em>${t.icon}</em></button>`).join('')}</div></div>`;
  o.onclick = e => { if (e.target === o) o.remove(); };
  o.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
    const k = b.dataset.k; if (k === S.trip.type) return o.remove();
    const oldT = TYPES[S.trip.type] || TYPES.kashta;
    const name = S.trip.name === oldT.label ? TYPES[k].label : S.trip.name;
    const { error } = await db.rpc('set_trip_type', { p_trip: tripId, p_type: k, p_name: name });
    if (error) return alert(error.message);
    o.remove(); await refresh();
  });
  document.body.appendChild(o);
}

async function refresh(poll) { if (await load() && (!poll || lastChanged)) render(); }
if (!tripId) home();
else {
  refresh(); document.addEventListener('visibilitychange', () => !document.hidden && refresh(true));
  // تحديث تلقائي ليرى كل جهاز ما يضيفه الآخرون، دون مقاطعة من يكتب
  setInterval(() => {
    if (document.hidden || pickMode) return;
    const a = document.activeElement;
    if ((a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || document.querySelector('.qrov')) return;
    refresh(true);
  }, 5000);
}

{ const mb = document.getElementById('btnmenu'), mn = document.getElementById('menu');
  if (mb && mn) {
    const close = () => { mn.hidden = true; mb.setAttribute('aria-expanded', 'false'); };
    if (tripId) {
      const ic = p => `<svg viewBox="0 0 24 24"><path d="${p}"/></svg>`;
      const typesA = mn.querySelector('[data-go=types]');
      typesA.querySelector('span').textContent = 'طلعة جديدة';
      typesA.onclick = e => { if (!confirm('الطلعة الحالية تبقى محفوظة برابطها. ابدأ طلعة جديدة؟')) e.preventDefault(); };
      if (orgMode) {
        const t = document.createElement('a'); t.href = '#';
        t.innerHTML = ic('M4 6h16M4 12h16M4 18h10') + '<span>تغيير نوع الطلعة</span>';
        t.onclick = e => { e.preventDefault(); close(); typeSheet(); };
        typesA.before(t);
      }
    }
    mb.onclick = e => { e.stopPropagation(); mn.hidden = !mn.hidden; mb.setAttribute('aria-expanded', String(!mn.hidden)); };
    document.addEventListener('click', e => { if (!mn.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  } }
