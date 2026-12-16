const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kd = f => (f / 1000).toFixed(3).replace(/\.?0+$/, '') + ' د.ك';

// أنواع الطلعات: أضف نوعاً جديداً هنا (وأضفه أيضاً في check داخل schema.sql)
const TYPES = {
  kashta:  { label: 'كشتة',  icon: '🔥', items: ['حطب', 'فحم', 'لحم', 'ماي', 'قهوة وشاي', 'بنزين', 'إيجار خيمة'] },
  chalet:  { label: 'شاليه', icon: '🏖️', items: ['إيجار الشاليه', 'أكل', 'مشاوي', 'مشروبات', 'فحم', 'تأمين'] },
  jakhoor: { label: 'جاخور',      icon: '🐎', items: ['دخول الجاخور', 'أكل', 'مشاوي', 'ماي', 'بنزين'] },
};
const qs = new URLSearchParams(location.search);
const tripId = qs.get('t');
const orgMode = qs.get('m') === 'org'; // صفحة المنظم: شخص واحد يضيف الجميع ومصاريفهم
const tripLink = () => location.origin + location.pathname + '?t=' + tripId;
const orgLink = () => tripLink() + '&m=org';
let S = { trip: null, members: [], expenses: [] };
let editingId = null, lastKey = null, otherOn = false;
const profile = () => { try { return JSON.parse(localStorage.getItem('safi_profile') || 'null') || {}; } catch (e) { return {}; } };
const saveProfile = p => { try { localStorage.setItem('safi_profile', JSON.stringify({ ...profile(), ...p })); } catch (e) {} };
const fmtNum = f => String(+(f / 1000).toFixed(3));

function home() {
  let type = 'kashta';
  $app.innerHTML = `
    <div class="card"><h2>نوع الطلعة</h2>
      <div class="types">${Object.entries(TYPES).map(([k, t]) =>
        `<button class="type ${k === type ? 'on' : ''}" data-k="${k}"><span class="i">${t.icon}</span>${t.label}</button>`).join('')}</div></div>
    <div class="card"><h2>اسم الطلعة</h2>
      <input id="tn" placeholder="مثال: كشتة الوفرة الخميس">
      <button class="btn" id="go">ابدأ الطلعة</button>
      <p class="muted" style="margin:12px 0 8px">الكل يدخل بنفسه ويضيف مصاريفه من الرابط.</p>
      <button class="btn ghost" id="goorg">أنا المنظم: أضيف الجميع بنفسي</button></div>`;
  $app.querySelectorAll('.type').forEach(b => b.onclick = () => {
    type = b.dataset.k; $app.querySelectorAll('.type').forEach(x => x.classList.toggle('on', x === b));
  });
  const create = org => async () => {
    const name = document.getElementById('tn').value.trim() || TYPES[type].label;
    const { data, error } = await db.rpc('create_trip', { p_type: type, p_name: name });
    if (error) return alert('تعذر إنشاء الطلعة: ' + error.message);
    location.href = `?t=${data.id}` + (org ? '&m=org' : '');
  };
  document.getElementById('go').onclick = create(false);
  document.getElementById('goorg').onclick = create(true);
}

async function load() {
  const { data } = await db.rpc('get_trip', { p_trip: tripId });
  if (!data) { $app.innerHTML = '<div class="card">الطلعة غير موجودة. <a href="./">ابدأ طلعة جديدة</a></div>'; return false; }
  S = { trip: data.trip, members: data.members || [], expenses: data.expenses || [] };
  return true;
}

function settle() {
  const bal = {}; S.members.forEach(m => bal[m.id] = 0);
  S.expenses.forEach(e => {
    const ids = S.members.map(m => m.id); // التقسيم دائماً على جميع أعضاء الطلعة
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
const DUP_MSG = names => `الاسم مكرر: ${names.join('، ')}\nاكتب الاسم الثنائي (مثل: محمد أحمد) ليتميّز كل شخص`;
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
  lastKey = key;
  const { bal, transfers } = settle();
  const custom = [...new Set(S.expenses.map(e => e.title))].filter(t => !T.items.includes(t));
  const total = S.expenses.reduce((s, e) => s + e.amount_fils, 0);
  const showTitle = otherOn || (!!vTitle && ![...T.items, ...custom].includes(vTitle));
  return { T, ed, payer, vTitle, vAmount, bal, transfers, custom, total, showTitle };
}

// بطاقات المصاريف والتسوية مشتركة بين صفحة الربع وصفحة المنظم
const expenseCards = (c, extra = '') => `
    <div class="card"><h2>${c.ed ? '✎ عدّل المصروف' : 'أضف مصروف'}</h2>
      ${S.members.length < 2 ? '<p class="muted">أضف شخصين على الأقل لإضافة المصاريف.</p>' : `
      <input id="ea" type="number" inputmode="decimal" step="0.001" min="0" placeholder="المبلغ بالدينار" value="${c.vAmount}">
      <div class="muted" style="margin-bottom:6px">اختر البند:</div>
      <div class="chips">${[...c.T.items, ...c.custom].map(i => `<button class="chip ${i === c.vTitle ? 'on' : ''}" data-i="${esc(i)}">${esc(i)}</button>`).join('')}<button class="chip ${c.showTitle ? 'on' : ''}" id="other">➕ أخرى</button></div>
      <input id="et" class="${c.showTitle ? '' : 'hide'}" placeholder="اكتب اسم البند" value="${esc(c.vTitle)}">
      <select id="payer">${S.members.map(m => `<option value="${m.id}" ${m.id === c.payer ? 'selected' : ''}>${esc(m.name)} دفع</option>`).join('')}</select>
      <p class="muted" style="margin-bottom:10px">يُقسَّم المبلغ بالتساوي على كل الربع</p>
      <button class="btn" id="add">${c.ed ? 'احفظ التعديل' : 'أضف المصروف'}</button>
      ${c.ed ? '<button class="btn ghost" id="cancel" style="margin-top:8px">إلغاء التعديل</button>' : ''}`}</div>
    <div class="card"><h2>المصاريف · المجموع ${kd(c.total)}</h2>
      ${S.expenses.map(e => `<div class="item"><div>${esc(e.title)}<small>${esc(nm(e.paid_by))} دفع · على الجميع</small></div>
        <div>${kd(e.amount_fils)} <button class="x e" data-e="${e.id}" title="تعديل">✎</button> <button class="x" data-d="${e.id}" title="حذف">×</button></div></div>`).join('') || '<p class="muted">لا توجد مصاريف بعد</p>'}</div>
    <div class="card"><h2>التسوية</h2>
      ${extra}
      ${c.transfers.map(t => `<div class="tr">${esc(nm(t.from))} يحوّل ${kd(t.amount)} إلى ${esc(nm(t.to))}
        <div class="muted">${phoneOf(t.to) ? `ومض: <b dir="ltr">${esc(phoneOf(t.to))}</b> ` : ''}</div>
        <div class="chips" style="margin:6px 0 0">${phoneOf(t.to) ? `<button class="chip" data-cp="${esc(phoneOf(t.to))}">نسخ رقم ومض</button>` : ''}<button class="chip" data-cp="${fmtNum(t.amount)}">نسخ المبلغ</button></div></div>`).join('') || '<p class="muted">الكل صافي 🎉</p>'}
      <div style="margin:10px 0">${S.members.map(m => `<div class="item"><span>${esc(m.name)}</span><b class="${c.bal[m.id] >= 0 ? 'pos' : 'neg'}">${c.bal[m.id] >= 0 ? '+' : '-'}${kd(Math.abs(c.bal[m.id]))}</b></div>`).join('')}</div>
      ${S.expenses.length ? '<button class="btn alt" id="wa">أرسل المصاريف والتسوية بالواتساب</button>' : ''}</div>`;

function render() { return orgMode ? renderOrg() : renderTrip(); }

function renderTrip() {
  const me = localStorage.getItem('safi_me_' + tripId);
  const c = ctx(me), T = c.T;
  if (me && !profile().name) saveProfile({ name: nm(me), phone: phoneOf(me) });
  const prof = profile();
  const got = c.transfers.filter(t => t.to === me).reduce((a, t) => a + t.amount, 0);
  const extra = me && got && !phoneOf(me) ? `<div class="tr" style="background:#fff;border-color:#c8e1f2">ستستلم ${kd(got)}. أضف رقم ومض ليحوّل لك الربع بسهولة:
        <div class="row" style="margin-top:8px"><input id="mp" inputmode="numeric" maxlength="14" placeholder="مثال: 99998888" style="margin:0"><button class="btn ghost" id="sp" style="flex:0 0 90px">حفظ</button></div></div>` : '';
  $app.innerHTML = `
    <div class="card"><h2>${T.icon} ${T.label}</h2>
      <p style="font-size:20px;font-weight:700">${esc(S.trip.name)}</p>
      <div class="row" style="margin-top:10px">
        <button class="btn alt" id="share">شارك الرابط بالواتساب</button>
        <button class="btn ghost" id="copy">نسخ الرابط</button></div>
      <button class="btn ghost" id="toorg" style="margin-top:8px">صفحة المنظم: أضيف الجميع بنفسي</button></div>
    <div class="card"><h2>الربع (${S.members.length})</h2>
      ${me || !S.members.length
        ? `<div class="chips">${S.members.map(m => `<span class="chip m">${esc(m.name)}${m.id === me ? ' (أنت)' : ''}</span>`).join('') || '<span class="muted">ما أحد انضم بعد</span>'}</div>`
        : `${prof.name ? `<button class="btn" id="joinprof" style="margin-bottom:10px">انضم باسم «${esc(prof.name)}»</button><div class="muted" style="margin-bottom:6px">أو اختر اسمك من القائمة:</div>` : '<div class="muted" style="margin-bottom:6px">من أنت؟ اضغط على اسمك:</div>'}
           <div class="chips">${S.members.map(m => `<button class="chip" data-claim="${m.id}">${esc(m.name)}</button>`).join('')}</div>
           <div class="muted" style="margin:4px 0 8px">أو انضم كشخص جديد:</div>`}
      ${me ? `${phoneOf(me) ? `<div class="muted" style="margin-bottom:6px">رقم ومض حقك:</div>
        <div class="row"><input id="mp" inputmode="numeric" maxlength="14" placeholder="مثال: 99998888" value="${esc(phoneOf(me))}" style="margin:0"><button class="btn ghost" id="sp" style="flex:0 0 90px">حفظ</button></div>` : ''}
        <button class="btn ghost" id="notme" style="margin-top:8px">لست ${esc(nm(me))}؟ غيّر</button>`
      : `<input id="mn" placeholder="اسمك الثنائي"><button class="btn" id="join">انضم</button>`}</div>
    ${expenseCards(c, extra)}`;
  bind(T, c.transfers);
}

function renderOrg() {
  const c = ctx(null), T = c.T;
  $app.innerHTML = `
    <div class="card"><h2>${T.icon} ${T.label} · صفحة المنظم</h2>
      <p style="font-size:20px;font-weight:700">${esc(S.trip.name)}</p>
      <p class="muted" style="margin:6px 0 10px">أضف الأشخاص ومصاريفهم بنفسك واحصل على التسوية كاملة. ومن يريد يدخل بنفسه يشاركه الرابط.</p>
      <div class="row">
        <button class="btn alt" id="share">شارك رابط الربع</button>
        <button class="btn ghost" id="copy">نسخ الرابط</button></div>
      <button class="btn ghost" id="totrip" style="margin-top:8px">صفحة الربع</button></div>
    <div class="card"><h2>الأشخاص (${S.members.length})</h2>
      <div class="chips">${S.members.map(m => `<span class="chip m">${esc(m.name)}${m.phone ? ` · <span dir="ltr">${esc(m.phone)}</span>` : ''} <button class="x e" data-ph="${m.id}" title="رقم ومض">☎</button><button class="x" data-rm="${m.id}" title="حذف">×</button></span>`).join('') || '<span class="muted">لا أحد بعد، أضف الأسماء بالأسفل</span>'}</div>
      <input id="on" placeholder="الاسم الثنائي (أو عدة أسماء مفصولة بفاصلة)">
      <button class="btn" id="oadd">أضف</button>
      <p class="muted" style="margin-top:8px">☎ لإضافة رقم ومض لمن سيستلم تحويلاً، و× للحذف.</p></div>
    ${expenseCards(c)}`;
  bind(T, c.transfers);
}

function bind(T, transfers) {
  const link = tripLink(), $ = id => document.getElementById(id);
  $('share').onclick = () => open('https://wa.me/?text=' + encodeURIComponent(`${S.trip.name}\nأضف مصاريفك هنا:\n${link}`));
  $('copy').onclick = () => navigator.clipboard.writeText(link).then(() => alert('تم نسخ الرابط'));
  if ($('join')) $('join').onclick = async () => {
    const name = $('mn').value.trim(); if (!name) return;
    if (S.members.some(m => nkey(m.name) === nkey(name))) return alert(DUP_MSG([name]));
    const { data, error } = await db.rpc('join_trip', { p_trip: tripId, p_name: name, p_phone: '' });
    if (error) return alert(error.message);
    saveProfile({ name }); localStorage.setItem('safi_me_' + tripId, data.id); lastKey = null; refresh();
  };
  if ($('joinprof')) $('joinprof').onclick = async () => {
    const pr = profile(), found = S.members.find(m => nkey(m.name) === nkey(pr.name));
    let id;
    if (found) { id = found.id; if (!found.phone && pr.phone) await db.rpc('set_phone', { p_trip: tripId, p_member: id, p_phone: pr.phone }); }
    else {
      const { data, error } = await db.rpc('join_trip', { p_trip: tripId, p_name: pr.name, p_phone: pr.phone || '' });
      if (error) return alert(error.message);
      id = data.id;
    }
    localStorage.setItem('safi_me_' + tripId, id); lastKey = null; refresh();
  };
  document.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => {
    const old = b.textContent;
    navigator.clipboard.writeText(b.dataset.cp).then(() => { b.textContent = 'تم النسخ ✓'; setTimeout(() => { b.textContent = old; }, 1500); }, () => alert(b.dataset.cp));
  });
  document.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
    const m = S.members.find(x => x.id === b.dataset.claim);
    if (m) saveProfile({ name: m.name, phone: m.phone || profile().phone || '' });
    localStorage.setItem('safi_me_' + tripId, b.dataset.claim); lastKey = null; render();
  });
  if ($('notme')) $('notme').onclick = () => { localStorage.removeItem('safi_me_' + tripId); lastKey = null; render(); };
  if ($('toorg')) $('toorg').onclick = () => { location.href = orgLink(); };
  if ($('totrip')) $('totrip').onclick = () => { location.href = tripLink(); };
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
    otherOn = true; $('et').value = ''; $('et').classList.remove('hide');
    document.querySelectorAll('[data-i]').forEach(x => x.classList.remove('on')); $('other').classList.add('on'); $('et').focus();
  };
  if ($('sp')) $('sp').onclick = async () => {
    const ph = normPhone($('mp').value);
    if (ph && ph.length !== 8) return alert('رقم الهاتف لازم يكون 8 أرقام');
    const btn = $('sp'); btn.disabled = true; btn.textContent = '...';
    const { error } = await db.rpc('set_phone', { p_trip: tripId, p_member: localStorage.getItem('safi_me_' + tripId), p_phone: ph || '' });
    if (error) { btn.disabled = false; btn.textContent = 'حفظ'; return alert(error.message); }
    saveProfile({ phone: ph || '' });
    await refresh();
    const done = document.getElementById('sp');
    if (done) { done.textContent = 'تم الحفظ ✓'; setTimeout(() => { const x = document.getElementById('sp'); if (x) x.textContent = 'حفظ'; }, 2000); }
  };
  document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    otherOn = false; $('et').value = b.dataset.i; $('et').classList.add('hide');
    document.querySelectorAll('[data-i],#other').forEach(x => x.classList.toggle('on', x === b));
    if (!$('ea').value) $('ea').focus();
  });
  if ($('add')) $('add').onclick = async () => {
    const title = $('et').value.trim(), fils = Math.round(parseFloat($('ea').value) * 1000);
    const split = S.members.map(m => m.id);
    if (!(fils > 0)) return alert('اكتب المبلغ'); if (!title) return alert('اختر البند أو اكتب اسمه');
    const row = { p_trip: tripId, p_title: title, p_amount: fils, p_paid_by: $('payer').value, p_split: split };
    const { error } = editingId
      ? await db.rpc('update_expense', { ...row, p_id: editingId })
      : await db.rpc('add_expense', row);
    if (error) return alert(error.message);
    editingId = null; lastKey = null; otherOn = false; refresh();
  };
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
    const lines = [...S.expenses].reverse().map(e => `• ${e.title}: ${kd(e.amount_fils)} (${nm(e.paid_by)} دفع، على الجميع)`);
    const txt = `${T.icon} ${S.trip.name}\n\n📋 المصاريف:\n${lines.join('\n')}\n\n💰 المجموع: ${kd(total)}\n\n🔁 التسوية:\n` +
      (transfers.length ? transfers.map(t => `• ${nm(t.from)} يحوّل ${kd(t.amount)} إلى ${nm(t.to)}${phoneOf(t.to) ? ' (ومض: ' + phoneOf(t.to) + ')' : ''}`).join('\n') : 'الكل صافي 🎉');
    open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
  };
}

async function refresh() { if (await load()) render(); }
if (!tripId) home();
else { refresh(); document.addEventListener('visibilitychange', () => !document.hidden && refresh()); }
