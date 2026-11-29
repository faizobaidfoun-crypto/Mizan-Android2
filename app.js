/* Presentation layer: renders state, calls engine through commit() */
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = { more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', dash: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>', accounts: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-3v3M16 14h2"/>', tx: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', rec: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>', cats: '<path d="M20 12l-8 8-9-9V3h8zM7.5 7.5h.01"/>', budgets: '<path d="M21 12A9 9 0 1 1 12 3v9zM15 3.5A9 9 0 0 1 20.5 9H15z"/>', goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', debts: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>', settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4"/>', income: '<path d="M12 4v16M5 13l7 7 7-7"/>', expense: '<path d="M12 20V4M5 11l7-7 7 7"/>', transfer: '<path d="M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4"/>' };
const ic = n => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n] || I.dash}</svg>`;
const F = E.fmt, TYPES = ['نقدي', 'حساب بنكي', 'محفظة إلكترونية', 'ادخار', 'استثماري', 'مخصص'];
const NAV = [['dash', 'الرئيسية'], ['accounts', 'الحسابات'], ['tx', 'العمليات'], ['rec', 'المتكررة'], ['cats', 'التصنيفات'], ['budgets', 'الميزانيات'], ['goals', 'الادخار'], ['debts', 'الديون'], ['reports', 'التقارير'], ['ai', 'المساعد'], ['settings', 'الإعدادات']];
const SUB = ['accounts', 'rec', 'cats', 'goals', 'debts', 'reports', 'ai', 'settings'], SUBN = NAV.filter(n => SUB.includes(n[0])), COL = ['#0ea47a', '#13315c', '#e08a1e', '#c8445a', '#6c8ebf', '#9b7ede'];
const cs = t => { if (!t.cat) return ''; const c = COL[S.categories.findIndex(x => x.id === t.cat) % 6]; return 'background:' + c + '22;color:' + c; };
const donut = (it, tot) => { let off = 0; const R = 40, C = 2 * Math.PI * R; return `<svg viewBox="0 0 100 100" class="donut"><circle cx="50" cy="50" r="${R}" fill="none" stroke="var(--bg)" stroke-width="14"/>${it.map(([k, v], i) => { const l = v / tot * C, x = `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${COL[i % 6]}" stroke-width="14" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-off}" transform="rotate(-90 50 50)"/>`; off += l; return x; }).join('')}</svg>`; };
const grp = list => { const by = {}; list.forEach(t => (by[t.date] = by[t.date] || []).push(t)); const td = E.today(), x = new Date(); x.setDate(x.getDate() - 1); const yd = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); return Object.keys(by).sort().reverse().map(d => `<div class="gh">${d === td ? 'اليوم' : d === yd ? 'أمس' : d}</div><div class="card nopad">${by[d].map(txRow).join('')}</div>`).join(''); };
let S, flt = { type: '', acc: '', q: '', m: '' }, rep = 'month', aiLog = [];
const cn = id => (S.categories.find(c => c.id === id) || {}).name || '؟', an = id => (S.accounts.find(a => a.id === id) || {}).name || '؟';
function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast.h); toast.h = setTimeout(() => t.className = '', 2600); }
async function commit(fn) { try { const n = E.apply(S, fn); await DB.set(n); S = n; render(); toast('تم الحفظ'); return true; } catch (e) { toast(e.message || 'تعذر الحفظ', 1); return false; } }
function form(title, fields, ok, del) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form><h3>${title}</h3>${fields.map(f => `<label>${f.l}${f.t === 'select' ? `<select name="${f.k}">${f.o.map(([v, l]) => `<option value="${esc(v)}"${v == f.v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>` : `<input name="${f.k}" type="${f.t || 'text'}" value="${esc(f.v ?? '')}" ${f.t === 'number' ? 'inputmode="numeric" step="1" min="0"' : ''}>`}</label>`).join('')}<div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-x>إلغاء</button>${del ? '<button type="button" class="btn danger" data-del>حذف</button>' : ''}</div></form>`;
  document.body.appendChild(d); d.showModal();
  d.querySelector('[data-x]').onclick = () => { d.close(); d.remove(); };
  if (del) d.querySelector('[data-del]').onclick = async () => { if (confirm('تأكيد الحذف؟') && await del()) { d.close(); d.remove(); } };
  d.querySelector('form').onsubmit = async e => { e.preventDefault(); if (await ok(Object.fromEntries(new FormData(e.target)))) { d.close(); d.remove(); } };
}
const accOpts = () => S.accounts.filter(a => !a.archived).map(a => [a.id, a.name]);
const catOpts = t => S.categories.filter(c => c.type === t && !c.archived && !c.sys).map(c => [c.id, c.name]);
const bars = rows => { const mx = Math.max(1, ...rows.map(r => r[1])); return rows.length ? rows.map(([l, v, c]) => `<div class="bar"><span>${esc(l)}</span><i style="width:${Math.max(2, v / mx * 100)}%;background:${c || 'var(--em)'}"></i><b>${F(v)}</b></div>`).join('') : '<p class="empty">لا بيانات بعد.</p>'; };
const empty = m => `<p class="empty">${m}</p>`;
const txRow = t => `<div class="item ${t.type}" data-a="tx" data-id="${t.id}"><i class="dot" style="${cs(t)}">${ic(t.type)}</i><div><b>${esc(t.type === 'transfer' ? an(t.acc) + ' ← ' + an(t.to) : cn(t.cat))}</b><small>${t.date} · ${esc(t.type === 'transfer' ? 'تحويل' : an(t.acc))} ${esc(t.note)}</small></div><strong>${t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}${F(t.amount)}</strong></div>`;

const P = {
  dash() {
    const td = E.today(), c = E.sum(S, ...E.month(td)), act = S.accounts.filter(a => !a.archived), tot = act.reduce((x, a) => x + E.bal(S, a.id), 0), d = E.debtTotals(S), rate = c.inc ? Math.round(c.net / c.inc * 100) : 0, al = E.alerts(S);
    const cats = Object.entries(c.cats).sort((a, b) => b[1] - a[1]).slice(0, 5), bud = S.budgets.filter(b => b.start <= td && b.end >= td).map(b => [b, E.budgetStatus(S, b)]).sort((a, b) => b[1].pct - a[1].pct).slice(0, 3);
    const k = (l, v, go, cl = '') => `<a class="card kpi ${cl}" href="#${go}"><i class="ico">${ic(go)}</i><small>${l}</small><b>${v}</b></a>`;
    return `<div class="greet"><div><small>مرحباً</small><b>${esc(S.settings.name) || 'بك'}</b></div><div class="avatar">${esc((S.settings.name || 'م')[0])}</div></div>
    <a class="hero" href="#accounts"><small>إجمالي الرصيد</small><b>${F(tot)}</b><div class="chips"><span class="chip g">${ic('income')}${F(c.inc)}</span><span class="chip r">${ic('expense')}${F(c.exp)}</span></div></a>
    <div class="qa">${[['income', 'دخل'], ['expense', 'مصروف'], ['transfer', 'تحويل']].map(([t, l]) => `<button class="${t}" data-a="addTx" data-t="${t}"><i class="dot">${ic(t)}</i>${l}</button>`).join('')}<a href="#reports"><i class="dot">${ic('reports')}</i>تقارير</a></div>
    ${al.length ? `<div class="card">${al.map(a => `<div class="al ${a.lvl}">${esc(a.msg)}</div>`).join('')}</div>` : ''}
    <div class="sec"><b>حساباتي</b><a href="#accounts">عرض الكل</a></div><div class="car">${act.length ? act.map(a => `<a class="acard" href="#accounts"><small>${esc(a.type)}</small><b>${esc(a.name)}</b><strong>${F(E.bal(S, a.id))}</strong></a>`).join('') : '<div class="card"><p class="empty">ابدأ بإنشاء حسابك الأول.</p><button class="btn" data-a="addAcc">+ حساب جديد</button></div>'}</div>
    ${cats.length ? `<div class="card"><h3>أين تذهب أموالك هذا الشهر؟</h3><div class="dn"><div class="dw">${donut(cats, c.exp)}<span>${F(c.exp)}</span></div><div>${cats.map(([i, v], n) => `<div class="lg"><i style="background:${COL[n % 6]}"></i>${esc(cn(i))}<b>${Math.round(v / c.exp * 100)}%</b></div>`).join('')}</div></div></div>` : ''}
    ${bud.length ? `<div class="card"><div class="sec" style="margin:0 0 8px"><b>الميزانيات</b><a href="#budgets">الكل</a></div>${bud.map(([b, t]) => `<div class="lg2"><span>${esc(b.name)}</span><small>${t.pct}%</small></div><div class="prog"><i style="width:${Math.min(100, t.pct)}%;background:${t.pct > 100 ? 'var(--red)' : t.pct >= 75 ? 'var(--warn)' : 'var(--em)'}"></i></div>`).join('')}</div>` : ''}
    <div class="grid" style="margin-top:12px">${k('صافي الشهر', F(c.net), 'reports')}${k('نسبة الادخار', rate + '%', 'goals')}${k('ديون عليّ', F(d.owe), 'debts', 'r')}${k('مستحق لي', F(d.owed), 'debts', 'g')}</div>
    <div class="sec"><b>آخر العمليات</b><a href="#tx">عرض الكل</a></div>${S.tx.length ? grp([...S.tx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)) : empty('لا عمليات بعد. اضغط + لتسجيل أول عملية.')}`;
  },
  more() { return `<h2>المزيد</h2><div class="card nopad">${SUBN.map(([k, l]) => `<a class="item lnk" href="#${k}"><i class="ico">${ic(k)}</i><div><b>${l}</b></div><span>‹</span></a>`).join('')}</div>`; },
  accounts() {
    return `<h2>الحسابات</h2><button class="btn" data-a="addAcc">+ حساب جديد</button>${S.accounts.length ? S.accounts.map(a => `<div class="card item" data-a="acc" data-id="${a.id}"><div><b>${esc(a.name)}</b><small>${esc(a.type)}${a.archived ? ' · مؤرشف' : ''}</small></div><strong>${F(E.bal(S, a.id))}</strong></div>`).join('') : empty('أنشئ حسابك الأول (نقدي أو بنكي) لتبدأ.')}`;
  },
  tx() {
    let l = [...S.tx].sort((a, b) => b.date.localeCompare(a.date) || 0).filter(t => (!flt.type || t.type === flt.type) && (!flt.acc || t.acc === flt.acc || t.to === flt.acc) && (!flt.m || t.date.startsWith(flt.m)) && (!flt.q || (t.note + (t.cat ? cn(t.cat) : '')).includes(flt.q)));
    return `<h2>العمليات</h2><div class="row"><button class="btn g" data-a="addTx" data-t="income">+ دخل</button><button class="btn r" data-a="addTx" data-t="expense">+ مصروف</button><button class="btn" data-a="addTx" data-t="transfer">⇄ تحويل</button></div>
    <div class="seg">${[['', 'الكل'], ['income', 'دخل'], ['expense', 'مصروف'], ['transfer', 'تحويل']].map(([v, l]) => `<button data-a="seg" data-v="${v}" class="${flt.type === v ? 'on' : ''}">${l}</button>`).join('')}</div><div class="card filters"><select data-f="acc"><option value="">كل الحسابات</option>${S.accounts.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select><input type="month" data-f="m" value="${flt.m}"><input data-f="q" placeholder="بحث" value="${esc(flt.q)}"></div>${l.length ? grp(l) : empty('لا عمليات مطابقة.')}`;
  },
  rec() { return `<h2>العمليات المتكررة</h2><p class="note">تُنشأ تلقائياً عند فتح التطبيق، ولا تتكرر لنفس اليوم.</p><button class="btn" data-a="addRec">+ عملية متكررة</button>${S.rec.length ? S.rec.map(r => `<div class="card item"><div><b>${esc(r.type === 'transfer' ? an(r.acc) + ' ← ' + an(r.to) : cn(r.cat))} · ${F(r.amount)}</b><small>${E.FREQ[r.freq]} · القادمة ${r.next}${r.end ? ' · حتى ' + r.end : ''}${r.active ? '' : ' · منتهية'}${r.fail ? ' · تعذر التنفيذ (رصيد أو حساب)' : ''}</small></div><button class="btn ghost" data-a="delRec" data-id="${r.id}">حذف</button></div>`).join('') : empty('لا عمليات متكررة.')}`; },
  cats() {
    const row = c => `<div class="item"><div><b>${esc(c.name)}</b><small>${c.type === 'income' ? 'دخل' : 'مصروف'}${c.archived ? ' · مؤرشف' : ''}</small></div>${c.sys ? '' : `<span><button class="btn ghost" data-a="arcCat" data-id="${c.id}">${c.archived ? 'استعادة' : 'أرشفة'}</button><button class="btn ghost" data-a="delCat" data-id="${c.id}">حذف</button></span>`}</div>`;
    return `<h2>التصنيفات</h2><button class="btn" data-a="addCat">+ تصنيف</button><div class="card">${S.categories.map(row).join('')}</div>`;
  },
  budgets() {
    return `<h2>الميزانيات</h2><button class="btn" data-a="addBud">+ ميزانية</button>${S.budgets.length ? S.budgets.map(b => { const t = E.budgetStatus(S, b); return `<div class="card"><div class="item"><div data-a="editBud" data-id="${b.id}"><b>${esc(b.name)} ✎</b><small>${esc(cn(b.cat))} · ${b.start} → ${b.end}</small></div><button class="btn ghost" data-a="delBud" data-id="${b.id}">حذف</button></div><div class="prog"><i style="width:${Math.min(100, t.pct)}%;background:${t.pct > 100 ? 'var(--red)' : t.pct >= 75 ? 'var(--warn)' : 'var(--em)'}"></i></div><small>مستهلك ${F(t.spent)} من ${F(b.limit)} (${t.pct}%) · متبقٍ ${F(t.left)}</small></div>`; }).join('') : empty('حدّد حد إنفاق لتصنيف لتتابع التزامك.')}`;
  },
  goals() {
    return `<h2>أهداف الادخار</h2><p class="note">المبالغ هنا تخصيص داخل الهدف ولا تغيّر أرصدة الحسابات، حتى لا تُحسب مرتين.</p><button class="btn" data-a="addGoal">+ هدف</button>${S.goals.length ? S.goals.map(g => { const p = Math.round(g.cur / g.target * 100); return `<div class="card"><div class="item"><div><b>${esc(g.name)}${g.done ? ' ✓' : ''}</b><small>حتى ${g.date} · مطلوب شهرياً ${F(E.goalMonthly(S, g))}</small></div><button class="btn ghost" data-a="delGoal" data-id="${g.id}">حذف</button></div><div class="prog"><i style="width:${Math.min(100, p)}%"></i></div><small>${F(g.cur)} من ${F(g.target)} (${p}%) · متبقٍ ${F(Math.max(0, g.target - g.cur))}</small><div class="row"><button class="btn g" data-a="goalIn" data-id="${g.id}">+ إضافة</button><button class="btn ghost" data-a="goalOut" data-id="${g.id}">− سحب</button></div></div>`; }).join('') : empty('أنشئ هدفاً مثل صندوق الطوارئ.')}`;
  },
  debts() {
    const t = E.debtTotals(S);
    return `<h2>الديون والمستحقات</h2><div class="grid"><div class="card kpi r"><small>عليّ</small><b>${F(t.owe)}</b></div><div class="card kpi g"><small>لي</small><b>${F(t.owed)}</b></div></div><button class="btn" data-a="addDebt">+ سجل</button>${S.debts.length ? S.debts.map(d => { const rem = d.total - E.paid(d), late = rem > 0 && d.due < E.today(); return `<div class="card"><div class="item"><div><b>${esc(d.who)}</b><small>${d.dir === 'owe' ? 'دين عليّ' : 'مستحق لي'} · استحقاق ${d.due}${late ? ' · متأخر' : ''}${rem <= 0 ? ' · مسدد' : ''}</small></div><strong>${F(rem)}</strong></div><small>الإجمالي ${F(d.total)} · المدفوع ${F(E.paid(d))}</small>${d.pays.map(p => `<small>• ${p.date}: ${F(p.amount)}</small>`).join('')}<div class="row">${rem > 0 ? `<button class="btn" data-a="pay" data-id="${d.id}">تسجيل دفعة</button><button class="btn g" data-a="settle" data-id="${d.id}">تسوية كاملة</button>` : ''}<button class="btn ghost" data-a="delDebt" data-id="${d.id}">حذف</button></div></div>`; }).join('') : empty('لا سجلات ديون.')}`;
  },
  reports() {
    const td = E.today(), y = td.slice(0, 4), q = Math.floor((+td.slice(5, 7) - 1) / 3) * 3 + 1, R = { day: [td, td], month: E.month(td), quarter: [y + '-' + String(q).padStart(2, '0') + '-01', y + '-' + String(q + 2).padStart(2, '0') + '-31'], year: [y + '-01-01', y + '-12-31'], all: ['0000-01-01', '9999-12-31'] }, [f, t] = R[rep], c = E.sum(S, f, t);
    const mon = []; for (let m = 1; m <= 12; m++) { const k = y + '-' + String(m).padStart(2, '0'), x = E.sum(S, k + '-01', k + '-31'); mon.push([k, x.net, x.net < 0 ? 'var(--red)' : 'var(--em)']); }
    return `<h2>التقارير</h2><div class="card filters"><select id="rep">${[['day', 'اليوم'], ['month', 'الشهر'], ['quarter', 'الربع'], ['year', 'السنة'], ['all', 'الكل']].map(([v, l]) => `<option value="${v}"${v === rep ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="btn ghost" data-a="csv">تصدير CSV</button><button class="btn ghost" onclick="print()">طباعة</button></div>
    <div class="grid"><div class="card kpi g"><small>الدخل</small><b>${F(c.inc)}</b></div><div class="card kpi r"><small>المصروفات</small><b>${F(c.exp)}</b></div><div class="card kpi"><small>الصافي</small><b>${F(c.net)}</b></div><div class="card kpi"><small>نسبة الادخار</small><b>${c.inc ? Math.round(c.net / c.inc * 100) : 0}%</b></div></div>
    <div class="card"><h3>المصروفات حسب التصنيف</h3>${bars(Object.entries(c.cats).sort((a, b) => b[1] - a[1]).map(([i, v]) => [cn(i), v, 'var(--red)']))}</div><div class="card"><h3>صافي كل شهر في ${y}</h3>${bars(mon.map(m => [m[0], Math.abs(m[1]), m[2]]))}<small>الأحمر = عجز</small></div>`;
  },
  ai() { return `<h2>المساعد المالي</h2><p class="note">يعمل محلياً على بياناتك فقط ولا يرسل شيئاً خارج جهازك، ولا ينفذ عمليات.</p><div class="card chat">${aiLog.map(m => `<div class="msg ${m[0]}">${esc(m[1])}</div>`).join('') || empty('اسأل: كم أنفقت هذا الشهر؟')}</div><div class="row"><input id="aiq" placeholder="اكتب سؤالك"><button class="btn" data-a="ask">إرسال</button></div>`; },
  settings() {
    return `<h2>الإعدادات</h2><div class="card"><div class="row"><button class="btn" data-a="prefs">الاسم والخيارات</button><button class="btn ghost" data-a="dark">${S.settings.dark ? 'الوضع الفاتح' : 'الوضع الداكن'}</button></div><small>العملة الوحيدة: الريال اليمني (YER). السماح بالرصيد السالب: ${S.settings.allowNeg ? 'نعم' : 'لا'}.</small></div>
    <div class="card"><h3>النسخ الاحتياطي</h3><div class="row"><button class="btn" data-a="exp">تصدير JSON</button><button class="btn ghost" data-a="csv">تصدير CSV</button><button class="btn ghost" data-a="xls">تصدير Excel</button><label class="btn ghost">استيراد<input type="file" id="imp" accept=".json" hidden></label></div></div>
    <div class="card"><h3>الحسابات المؤرشفة</h3>${S.accounts.filter(a => a.archived).map(a => `<div class="item"><b>${esc(a.name)}</b><button class="btn ghost" data-a="unarc" data-id="${a.id}">استعادة</button></div>`).join('') || empty('لا شيء.')}</div>
    <div class="card"><h3>سجل التغييرات</h3>${[...S.audit].reverse().slice(0, 15).map(a => `<small>${a.at.slice(0, 16).replace('T', ' ')} · ${a.act} · ${F(a.amount)}</small>`).join('') || empty('لا تغييرات.')}</div>
    <div class="card"><h3>الخصوصية</h3><small>كل البيانات تبقى على جهازك (IndexedDB) ولا تُرسل لأي خادم. لا توجد كلمات مرور أو حسابات سحابية.</small><button class="btn danger" data-a="reset">حذف كل البيانات</button></div>`;
  }
};
function render() {
  document.body.classList.toggle('dark', !!S.settings.dark);
  const h = (location.hash || '#dash').slice(1), page = P[h] ? h : 'dash';
  const T = [['dash', 'الرئيسية'], ['tx', 'العمليات'], null, ['budgets', 'الميزانيات'], ['more', 'المزيد']], cur = SUB.includes(page) ? 'more' : page;
  $('#nav').innerHTML = T.map(x => x ? `<a href="#${x[0]}" class="${x[0] === cur ? 'on' : ''}">${ic(x[0])}<span>${x[1]}</span></a>` : '<button class="fab" data-a="quick" aria-label="إضافة">+</button>').join('');
  $('#main').innerHTML = (SUB.includes(page) ? '<a class="back" href="#more">→ المزيد</a>' : '') + P[page](); $('#bell').textContent = E.alerts(S).length || '';
}
const todayF = { k: 'date', l: 'التاريخ', t: 'date', v: E.today() };
const A = {
  seg: (_, el) => { flt.type = el.dataset.v; render(); },
  quick: () => { const d = document.createElement('dialog'); d.innerHTML = `<h3>إضافة سريعة</h3><div class="qa">${[['expense', 'مصروف'], ['income', 'دخل'], ['transfer', 'تحويل']].map(([t, l]) => `<button class="${t}" data-t="${t}"><i class="dot">${ic(t)}</i>${l}</button>`).join('')}</div>`; document.body.appendChild(d); d.showModal(); d.onclick = e => { const b = e.target.closest('[data-t]'); if (b || e.target === d) { d.close(); d.remove(); if (b) txForm(b.dataset.t); } }; },
  addAcc: () => form('حساب جديد', [{ k: 'name', l: 'الاسم' }, { k: 'type', l: 'النوع', t: 'select', o: TYPES.map(x => [x, x]) }, { k: 'open', l: 'الرصيد الافتتاحي (ر.ي)', t: 'number', v: 0 }, { k: 'desc', l: 'وصف' }], o => commit(n => E.addAccount(n, o))),
  acc: id => { const a = S.accounts.find(x => x.id === id), used = S.tx.some(t => t.acc === id || t.to === id); form('تعديل: ' + esc(a.name), [{ k: 'name', l: 'الاسم', v: a.name }, { k: 'type', l: 'النوع', t: 'select', o: TYPES.map(x => [x, x]), v: a.type }, ...(used ? [] : [{ k: 'open', l: 'الرصيد الافتتاحي', t: 'number', v: a.open }]), { k: 'desc', l: 'وصف', v: a.desc }], o => commit(n => E.editAccount(n, id, o)), async () => { const r = await commit(n => E.delAccount(n, id)); if (!r && confirm('الحذف غير ممكن. أرشفة الحساب؟')) await commit(n => E.archiveAccount(n, id, true)); return r; }); },
  unarc: id => commit(n => E.archiveAccount(n, id, false)),
  addTx: (_, el) => txForm(el.dataset.t),
  tx: id => { const t = S.tx.find(x => x.id === id); if (t.debt) return toast('مرتبطة بدين: تُدار من قسم الديون', 1); txForm(t.type, t); },
  addCat: () => form('تصنيف جديد', [{ k: 'name', l: 'الاسم' }, { k: 'type', l: 'النوع', t: 'select', o: [['expense', 'مصروف'], ['income', 'دخل']] }], o => commit(n => E.addCat(n, o))),
  arcCat: id => commit(n => E.archiveCat(n, id, !S.categories.find(c => c.id === id).archived)),
  delCat: id => confirm('حذف التصنيف؟') && commit(n => E.delCat(n, id)),
  addBud: () => form('ميزانية جديدة', [{ k: 'name', l: 'الاسم' }, { k: 'cat', l: 'التصنيف', t: 'select', o: catOpts('expense') }, { k: 'limit', l: 'الحد (ر.ي)', t: 'number' }, { k: 'start', l: 'من', t: 'date', v: E.month(E.today())[0] }, { k: 'end', l: 'إلى', t: 'date', v: E.today().slice(0, 7) + '-28' }], o => commit(n => E.addBudget(n, o))),
  editBud: id => { const b = S.budgets.find(x => x.id === id); form('تعديل الميزانية', [{ k: 'name', l: 'الاسم', v: b.name }, { k: 'cat', l: 'التصنيف', t: 'select', o: catOpts('expense'), v: b.cat }, { k: 'limit', l: 'الحد (ر.ي)', t: 'number', v: b.limit }, { k: 'start', l: 'من', t: 'date', v: b.start }, { k: 'end', l: 'إلى', t: 'date', v: b.end }], o => commit(n => E.editBudget(n, id, o))); },
  addRec: () => accOpts().length ? form('عملية متكررة', [{ k: 'type', l: 'النوع', t: 'select', o: [['expense', 'مصروف'], ['income', 'دخل'], ['transfer', 'تحويل']] }, { k: 'amount', l: 'المبلغ (ر.ي)', t: 'number' }, { k: 'acc', l: 'الحساب (المصدر)', t: 'select', o: accOpts() }, { k: 'to', l: 'إلى حساب (للتحويل فقط)', t: 'select', o: accOpts() }, { k: 'cat', l: 'التصنيف (غير التحويل)', t: 'select', o: S.categories.filter(c => !c.archived && !c.sys).map(c => [c.id, (c.type === 'income' ? 'دخل: ' : 'مصروف: ') + c.name]) }, { k: 'freq', l: 'التكرار', t: 'select', o: Object.entries(E.FREQ) }, { k: 'start', l: 'تاريخ البداية', t: 'date', v: E.today() }, { k: 'end', l: 'تاريخ النهاية (اختياري)', t: 'date' }, { k: 'note', l: 'وصف' }], o => commit(n => { E.addRec(n, o); E.runRec(n, E.today()); })) : toast('أنشئ حساباً أولاً', 1),
  delRec: id => confirm('حذف العملية المتكررة؟ العمليات المنفذة سابقاً تبقى.') && commit(n => { n.rec = n.rec.filter(r => r.id !== id); }),
  delBud: id => confirm('حذف الميزانية؟') && commit(n => E.delBudget(n, id)),
  addGoal: () => form('هدف جديد', [{ k: 'name', l: 'الاسم' }, { k: 'target', l: 'المبلغ المستهدف (ر.ي)', t: 'number' }, { k: 'date', l: 'التاريخ المتوقع', t: 'date' }], o => commit(n => E.addGoal(n, o))),
  goalIn: id => form('إضافة للهدف', [{ k: 'a', l: 'المبلغ (ر.ي)', t: 'number' }], o => commit(n => E.goalMove(n, id, o.a, 1))),
  goalOut: id => form('سحب من الهدف', [{ k: 'a', l: 'المبلغ (ر.ي)', t: 'number' }], o => commit(n => E.goalMove(n, id, o.a, -1))),
  delGoal: id => confirm('حذف الهدف؟') && commit(n => E.delGoal(n, id)),
  addDebt: () => form('سجل دين', [{ k: 'who', l: 'الشخص أو الجهة' }, { k: 'dir', l: 'النوع', t: 'select', o: [['owe', 'دين عليّ'], ['owed', 'مستحق لي']] }, { k: 'total', l: 'الإجمالي (ر.ي)', t: 'number' }, { k: 'due', l: 'الاستحقاق', t: 'date' }, { k: 'note', l: 'ملاحظات' }], o => commit(n => E.addDebt(n, o))),
  pay: id => form('تسجيل دفعة', [{ k: 'a', l: 'المبلغ (ر.ي)', t: 'number' }, { k: 'acc', l: 'الحساب', t: 'select', o: accOpts() }, todayF], o => commit(n => E.payDebt(n, id, o.a, o.acc, o.date))),
  settle: id => { const d = S.debts.find(x => x.id === id); form('تسوية كاملة: ' + F(d.total - E.paid(d)), [{ k: 'acc', l: 'الحساب', t: 'select', o: accOpts() }, todayF], o => commit(n => E.payDebt(n, id, d.total - E.paid(d), o.acc, o.date))); },
  delDebt: id => confirm('حذف السجل؟') && commit(n => E.delDebt(n, id)),
  ask() { const q = $('#aiq').value.trim(); if (!q) return; aiLog.push(['u', q], ['b', E.assistant(S, q)]); render(); },
  prefs: () => form('الإعدادات', [{ k: 'name', l: 'الاسم', v: S.settings.name }, { k: 'neg', l: 'السماح بالرصيد السالب', t: 'select', o: [['0', 'لا'], ['1', 'نعم']], v: S.settings.allowNeg ? '1' : '0' }], o => commit(n => { n.settings.name = o.name.slice(0, 40); n.settings.allowNeg = o.neg === '1'; })),
  dark: () => commit(n => { n.settings.dark = !n.settings.dark; }),
  exp: () => dl('mizan-backup-' + E.today() + '.json', JSON.stringify(S, null, 1), 'application/json'),
  csv: () => dl('mizan-transactions.csv', '\ufeffالتاريخ,النوع,المبلغ (YER),الحساب,إلى,التصنيف,ملاحظة\n' + S.tx.map(t => [t.date, t.type, t.amount, an(t.acc), t.to ? an(t.to) : '', t.cat ? cn(t.cat) : '', t.note].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv'),
  xls: () => dl('mizan-transactions.xls', '\ufeff<html dir="rtl"><meta charset="utf-8"><table border="1"><tr><th>التاريخ<th>النوع<th>المبلغ (YER)<th>الحساب<th>إلى<th>التصنيف<th>ملاحظة</tr>' + S.tx.map(t => '<tr>' + [t.date, t.type, t.amount, an(t.acc), t.to ? an(t.to) : '', t.cat ? cn(t.cat) : '', t.note].map(v => '<td>' + esc(v)).join('') + '</tr>').join('') + '</table></html>', 'application/vnd.ms-excel'),
  reset: async () => { if (prompt('اكتب كلمة «مسح» لتأكيد حذف كل البيانات') === 'مسح') { S = E.empty(); await DB.set(S); render(); toast('تمت إعادة الضبط'); } }
};
function txForm(type, t) {
  const f = [{ k: 'amount', l: 'المبلغ (ر.ي)', t: 'number', v: t?.amount }, { k: 'acc', l: type === 'income' ? 'الحساب المستلم' : 'من حساب', t: 'select', o: accOpts(), v: t?.acc }];
  if (type === 'transfer') f.push({ k: 'to', l: 'إلى حساب', t: 'select', o: accOpts(), v: t?.to }); else f.push({ k: 'cat', l: 'التصنيف', t: 'select', o: catOpts(type), v: t?.cat });
  f.push({ ...todayF, v: t?.date || E.today() }, { k: 'note', l: 'وصف', v: t?.note });
  if (!accOpts().length) return toast('أنشئ حساباً أولاً', 1);
  form({ income: 'دخل', expense: 'مصروف', transfer: 'تحويل' }[type], f, o => commit(n => t ? E.editTx(n, t.id, { ...o, type }) : E.addTx(n, { ...o, type })), t && (() => commit(n => E.delTx(n, t.id))));
}
async function dl(name, data, type) {
  const C = window.Capacitor;
  if (C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Filesystem && C.Plugins.Share) { /* Android APK: save to cache then open the share sheet */
    try { const r = await C.Plugins.Filesystem.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' }); await C.Plugins.Share.share({ title: name, url: r.uri }); } catch (e) { toast('تعذر التصدير: ' + (e.message || e), 1); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 999);
}
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && A[el.dataset.a]) A[el.dataset.a](el.dataset.id, el); });
document.addEventListener('input', e => { const f = e.target.dataset.f; if (f) { flt[f] = e.target.value; if (f !== 'q') render(); else { const p = e.target.selectionStart; render(); const i = $('[data-f=q]'); i.focus(); i.setSelectionRange(p, p); } } });
document.addEventListener('change', e => {
  if (e.target.id === 'rep') { rep = e.target.value; render(); }
  if (e.target.id === 'imp') { const f = e.target.files[0]; if (!f) return; f.text().then(async x => { try { const o = E.validate(JSON.parse(x)); if (confirm(`سيتم استبدال كل البيانات الحالية (${S.accounts.length} حساب، ${S.tx.length} عملية) بنسخة تحتوي ${o.accounts.length} حساب و${o.tx.length} عملية. متابعة؟`)) { await DB.set(o); S = o; render(); toast('تمت الاستعادة'); } } catch (er) { toast('فشل الاستيراد: ' + er.message, 1); } }); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'aiq') A.ask(); });
window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
(async () => { try { S = (await DB.get()) || E.empty(); } catch (e) { S = E.empty(); toast('التخزين غير متاح: لن تُحفظ البيانات', 1); } S.rec = S.rec || []; S.audit = S.audit || []; render(); if (E.dueRec(S, E.today())) await commit(n => E.runRec(n, E.today())); if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { }); })();
