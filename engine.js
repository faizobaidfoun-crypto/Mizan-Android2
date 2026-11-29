/* MIZAN financial engine — single source of truth. All amounts: integer YER. */
(function (g) {
'use strict';
const E = {}; const err = m => { throw new Error(m); };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
E.CUR = 'YER';
E.fmt = n => new Intl.NumberFormat('en-US').format(Math.round(n || 0)) + ' ر.ي';
const pad = n => String(n).padStart(2, '0');
E.today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
E.month = d => [d.slice(0, 7) + '-01', d.slice(0, 7) + '-31'];
E.prev = d => { const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 2, 15); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-15'; };
E.empty = () => {
  const inc = ['الراتب', 'العمل الحر', 'التجارة', 'مكافآت', 'هدايا', 'استثمارات', 'دخل آخر'];
  const exp = ['الطعام', 'السكن', 'المواصلات', 'الصحة', 'التعليم', 'الاتصالات', 'الفواتير', 'التسوق', 'الترفيه', 'الالتزامات', 'مصروفات أخرى'];
  const cats = inc.map(n => ['income', n]).concat(exp.map(n => ['expense', n])).map(([type, name], i) => ({ id: 'c' + (i + 1), type, name, archived: false }));
  cats.push({ id: 'sys-debt-out', type: 'expense', name: 'سداد ديون', archived: false, sys: true }, { id: 'sys-debt-in', type: 'income', name: 'تحصيل مستحقات', archived: false, sys: true });
  return { v: 1, nid: 100, accounts: [], categories: cats, tx: [], budgets: [], goals: [], debts: [], rec: [], audit: [], settings: { name: '', allowNeg: false, dark: false, alertAt: [50, 75, 90, 100] } };
};
const nid = (s, p) => p + (s.nid++);
const int = (v, msg, min = 1) => { v = Number(v); if (!Number.isInteger(v) || v < min) err(msg || 'المبلغ يجب أن يكون عدداً صحيحاً موجباً بالريال اليمني'); return v; };
const str = (v, m) => { v = String(v || '').trim(); if (!v) err(m); return v.slice(0, 80); };
const date = (v, m) => { if (!DATE.test(v || '') || isNaN(new Date(v))) err(m || 'تاريخ غير صالح'); return v; };
const acc = (s, id) => s.accounts.find(a => a.id === id) || err('الحساب غير موجود');
E.bal = (s, id) => { let b = acc(s, id).open; for (const t of s.tx) { if (t.type === 'income' && t.acc === id) b += t.amount; else if (t.type === 'expense' && t.acc === id) b -= t.amount; else if (t.type === 'transfer') { if (t.acc === id) b -= t.amount; if (t.to === id) b += t.amount; } } return b; };
/* Atomic: clone, mutate, validate balances; throws and leaves original untouched */
E.apply = (s, fn) => { const n = JSON.parse(JSON.stringify(s)); n.rec = n.rec || []; n.audit = n.audit || []; fn(n); if (!n.settings.allowNeg) for (const a of n.accounts) if (E.bal(n, a.id) < 0) err('الرصيد غير كافٍ في حساب «' + a.name + '»');
  const o = new Map(s.tx.map(t => [t.id, JSON.stringify(t)])), at = new Date().toISOString(), k = new Set(n.tx.map(t => t.id));
  for (const t of n.tx) { const p = o.get(t.id); if (!p) n.audit.push({ at, act: 'إضافة', id: t.id, amount: t.amount }); else if (p !== JSON.stringify(t)) n.audit.push({ at, act: 'تعديل', id: t.id, amount: t.amount }); }
  for (const [id, p] of o) if (!k.has(id)) n.audit.push({ at, act: 'حذف', id, amount: JSON.parse(p).amount });
  n.audit = n.audit.slice(-500); return n; };

E.addAccount = (s, o) => { const a = { id: nid(s, 'a'), name: str(o.name, 'اسم الحساب مطلوب'), type: o.type || 'نقدي', open: int(o.open || 0, 'الرصيد الافتتاحي غير صالح', 0), desc: String(o.desc || '').slice(0, 200), created: E.today(), archived: false }; s.accounts.push(a); return a; };
E.editAccount = (s, id, o) => { const a = acc(s, id); a.name = str(o.name, 'اسم الحساب مطلوب'); a.type = o.type || a.type; a.desc = String(o.desc || '').slice(0, 200); if (!s.tx.some(t => t.acc === id || t.to === id)) a.open = int(o.open || 0, 'الرصيد الافتتاحي غير صالح', 0); };
E.archiveAccount = (s, id, f) => { acc(s, id).archived = !!f; };
E.delAccount = (s, id) => { acc(s, id); if (s.tx.some(t => t.acc === id || t.to === id)) err('لا يمكن حذف حساب له معاملات؛ أرشفه بدلاً من ذلك'); s.accounts = s.accounts.filter(a => a.id !== id); };

const cat = (s, id) => s.categories.find(c => c.id === id) || err('التصنيف غير موجود');
const clean = (s, t, old) => {
  const type = ['income', 'expense', 'transfer'].includes(t.type) ? t.type : err('نوع العملية غير صالح');
  const r = { id: old ? old.id : nid(s, 't'), type, amount: int(t.amount), acc: t.acc, date: date(t.date), note: String(t.note || '').slice(0, 200) };
  const a = acc(s, r.acc); if (a.archived && !old) err('الحساب مؤرشف');
  if (type === 'transfer') { const b = acc(s, t.to); if (b.id === a.id) err('لا يمكن التحويل إلى الحساب نفسه'); r.to = b.id; }
  else { const c = cat(s, t.cat); if (c.type !== type) err('التصنيف لا يطابق نوع العملية'); r.cat = c.id; }
  if (old && old.debt) r.debt = old.debt; if (old && old.rec) r.rec = old.rec;
  return r;
};
E.addTx = (s, t) => { const r = clean(s, t); s.tx.push(r); return r; };
E.editTx = (s, id, t) => { const i = s.tx.findIndex(x => x.id === id); if (i < 0) err('العملية غير موجودة'); if (s.tx[i].debt) err('هذه العملية مرتبطة بدين؛ تُدار من قسم الديون'); if (t.type !== s.tx[i].type) err('لا يمكن تغيير نوع العملية'); s.tx[i] = clean(s, t, s.tx[i]); };
E.delTx = (s, id) => { const t = s.tx.find(x => x.id === id) || err('العملية غير موجودة'); if (t.debt) err('هذه العملية مرتبطة بدين؛ تُدار من قسم الديون'); s.tx = s.tx.filter(x => x.id !== id); };

E.addCat = (s, o) => { const name = str(o.name, 'اسم التصنيف مطلوب'); if (!['income', 'expense'].includes(o.type)) err('نوع التصنيف غير صالح'); s.categories.push({ id: nid(s, 'c'), type: o.type, name, archived: false }); };
E.archiveCat = (s, id, f) => { cat(s, id).archived = !!f; };
E.delCat = (s, id) => { const c = cat(s, id); if (c.sys) err('تصنيف نظام لا يُحذف'); if (s.tx.some(t => t.cat === id) || s.budgets.some(b => b.cat === id)) err('التصنيف مستخدم؛ أرشفه بدلاً من حذفه'); s.categories = s.categories.filter(x => x.id !== id); };

E.sum = (s, f, t) => { const r = { inc: 0, exp: 0, net: 0, cats: {} }; for (const x of s.tx) { if (x.type === 'transfer' || x.date < f || x.date > t) continue; if (x.type === 'income') r.inc += x.amount; else { r.exp += x.amount; r.cats[x.cat] = (r.cats[x.cat] || 0) + x.amount; } } r.net = r.inc - r.exp; return r; };

E.addBudget = (s, o) => { cat(s, o.cat); const b = { id: nid(s, 'b'), name: str(o.name, 'اسم الميزانية مطلوب'), cat: o.cat, limit: int(o.limit), start: date(o.start), end: date(o.end), archived: false }; if (b.end < b.start) err('تاريخ النهاية قبل البداية'); s.budgets.push(b); };
E.delBudget = (s, id) => { s.budgets = s.budgets.filter(b => b.id !== id); };
E.budgetStatus = (s, b) => { const spent = s.tx.filter(t => t.type === 'expense' && t.cat === b.cat && t.date >= b.start && t.date <= b.end).reduce((x, t) => x + t.amount, 0); return { spent, left: b.limit - spent, pct: Math.round(spent / b.limit * 100) }; };

E.addGoal = (s, o) => { s.goals.push({ id: nid(s, 'g'), name: str(o.name, 'اسم الهدف مطلوب'), target: int(o.target), cur: 0, start: E.today(), date: date(o.date), done: false }); };
E.goalMove = (s, id, amt, sign) => { const g = s.goals.find(x => x.id === id) || err('الهدف غير موجود'); amt = int(amt); if (sign < 0 && amt > g.cur) err('المبلغ أكبر من المدخر في الهدف'); g.cur += sign * amt; g.done = g.cur >= g.target; };
E.delGoal = (s, id) => { s.goals = s.goals.filter(g => g.id !== id); };
E.goalMonthly = (s, g) => { const left = Math.max(0, g.target - g.cur); const m = Math.max(1, Math.ceil((new Date(g.date) - new Date(E.today())) / 2629800000)); return Math.ceil(left / m); };

E.paid = d => d.pays.reduce((x, p) => x + p.amount, 0);
E.addDebt = (s, o) => { if (!['owe', 'owed'].includes(o.dir)) err('نوع الدين غير صالح'); s.debts.push({ id: nid(s, 'd'), who: str(o.who, 'اسم الشخص أو الجهة مطلوب'), dir: o.dir, total: int(o.total), due: date(o.due), note: String(o.note || '').slice(0, 200), pays: [], created: E.today() }); };
E.payDebt = (s, id, amt, accId, dt) => { const d = s.debts.find(x => x.id === id) || err('السجل غير موجود'); amt = int(amt); if (amt > d.total - E.paid(d)) err('الدفعة أكبر من المتبقي'); const out = d.dir === 'owe'; const t = E.addTx(s, { type: out ? 'expense' : 'income', amount: amt, acc: accId, cat: out ? 'sys-debt-out' : 'sys-debt-in', date: dt || E.today(), note: 'دفعة: ' + d.who }); t.debt = d.id; d.pays.push({ date: t.date, amount: amt, tx: t.id }); };
E.delDebt = (s, id) => { const d = s.debts.find(x => x.id === id) || err('السجل غير موجود'); if (d.pays.length) err('لا يمكن حذف دين له دفعات مسجلة'); s.debts = s.debts.filter(x => x.id !== id); };
E.debtTotals = s => { const r = { owe: 0, owed: 0 }; for (const d of s.debts) r[d.dir] += d.total - E.paid(d); return r; };

E.alerts = s => { const out = [], td = E.today(); for (const b of s.budgets) { if (b.start > td || b.end < td) continue; const st = E.budgetStatus(s, b); if (st.pct > 100) out.push({ lvl: 'bad', msg: 'تجاوزت ميزانية «' + b.name + '» (' + st.pct + '%)' }); else { const hit = s.settings.alertAt.filter(x => st.pct >= x).pop(); if (hit) out.push({ lvl: 'warn', msg: 'ميزانية «' + b.name + '» بلغت ' + st.pct + '%' }); } }
  for (const d of s.debts) { const rem = d.total - E.paid(d); if (rem <= 0) continue; const days = Math.round((new Date(d.due) - new Date(td)) / 864e5); if (days < 0) out.push({ lvl: 'bad', msg: 'متأخر: ' + d.who + ' (' + E.fmt(rem) + ')' }); else if (days <= 7) out.push({ lvl: 'warn', msg: 'يستحق خلال ' + days + ' أيام: ' + d.who }); }
  for (const g of s.goals) { const p = g.cur / g.target * 100; if (p >= 90 && p < 100) out.push({ lvl: 'ok', msg: 'اقتربت من هدف «' + g.name + '»' }); } return out; };

E.assistant = (s, q) => { const td = E.today(), m = E.month(td), c = E.sum(s, ...m), p = E.sum(s, ...E.month(E.prev(td))), nm = id => cat(s, id).name, hdr = 'الفترة: ' + td.slice(0, 7) + ' — العملة: ريال يمني\n';
  const top = Object.entries(c.cats).sort((a, b) => b[1] - a[1])[0];
  if (!s.tx.length) return 'لا توجد عمليات مسجلة بعد، فلا أستطيع التحليل. أضف عملية أولاً.';
  if (/سابق|فرق|مقارنة/.test(q)) return hdr + 'المصروفات: ' + E.fmt(c.exp) + ' مقابل ' + E.fmt(p.exp) + ' في الشهر السابق (الفرق ' + E.fmt(c.exp - p.exp) + ').\nالدخل: ' + E.fmt(c.inc) + ' مقابل ' + E.fmt(p.inc) + '.';
  if (/أكثر|تصنيف/.test(q)) return top ? hdr + 'أكثر تصنيف إنفاقاً: «' + nm(top[0]) + '» بمبلغ ' + E.fmt(top[1]) + ' (' + Math.round(top[1] / c.exp * 100) + '% من المصروفات).' : hdr + 'لا مصروفات هذا الشهر.';
  if (/ميزانية|ميزانيتي|تجاوز/.test(q)) return s.budgets.length ? hdr + s.budgets.map(b => { const t = E.budgetStatus(s, b); return '• ' + b.name + ': ' + E.fmt(t.spent) + ' من ' + E.fmt(b.limit) + ' (' + t.pct + '%)' + (t.pct > 100 ? ' — متجاوزة' : ''); }).join('\n') : 'لا توجد ميزانيات.';
  if (/ادخر|مدخرات/.test(q)) return hdr + 'صافي هذا الشهر: ' + E.fmt(c.net) + '. المخصص في أهداف الادخار: ' + E.fmt(s.goals.reduce((x, g) => x + g.cur, 0)) + '.';
  if (/أحتاج|شهري|هدف/.test(q)) return s.goals.length ? s.goals.map(g => '• ' + g.name + ': تحتاج ' + E.fmt(E.goalMonthly(s, g)) + ' شهرياً للوصول إلى ' + g.date).join('\n') : 'لا توجد أهداف ادخار.';
  if (/أنفقت|مصروف|صرفت/.test(q)) return hdr + 'أنفقت ' + E.fmt(c.exp) + '.';
  return hdr + 'الدخل ' + E.fmt(c.inc) + '، المصروفات ' + E.fmt(c.exp) + '، الصافي ' + E.fmt(c.net) + '.\nاستنتاج: ' + (c.net < 0 ? 'مصروفاتك تفوق دخلك هذا الشهر.' : 'دخلك يغطي مصروفاتك هذا الشهر.') + '\nجرّب: كم أنفقت؟ — ما أكثر تصنيف؟ — هل تجاوزت ميزانيتي؟ — الفرق عن الشهر السابق؟';
};

const FREQ = { daily: 'يومياً', weekly: 'أسبوعياً', monthly: 'شهرياً', yearly: 'سنوياً' }; E.FREQ = FREQ;
const adv = (d, f) => { const x = new Date(d + 'T12:00:00Z'); if (f === 'daily') x.setUTCDate(x.getUTCDate() + 1); else if (f === 'weekly') x.setUTCDate(x.getUTCDate() + 7); else { const dd = x.getUTCDate(), m = x.getUTCMonth() + (f === 'monthly' ? 1 : 12); x.setUTCDate(1); x.setUTCMonth(m); x.setUTCDate(Math.min(dd, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); } return x.toISOString().slice(0, 10); };
E.addRec = (s, o) => { if (!FREQ[o.freq]) err('تكرار غير صالح'); const t = clean(s, { ...o, date: o.start }); s.rec.push({ id: nid(s, 'r'), type: t.type, amount: t.amount, acc: t.acc, to: t.to, cat: t.cat, note: t.note, freq: o.freq, next: t.date, end: o.end ? date(o.end) : '', active: true }); };
E.dueRec = (s, td) => (s.rec || []).some(r => r.active && r.next <= td && (!r.end || r.next <= r.end));
/* Idempotent: a (rec, date) pair is never created twice, even if the app restarts */
E.runRec = (s, td) => { let n = 0; for (const r of s.rec) { while (r.active && r.next <= td && (!r.end || r.next <= r.end)) { if (!s.tx.some(t => t.rec === r.id && t.date === r.next)) { let t; try { t = clean(s, { ...r, date: r.next }); } catch (e) { r.fail = r.next; break; } t.rec = r.id; s.tx.push(t); if (!s.settings.allowNeg && s.accounts.some(a => E.bal(s, a.id) < 0)) { s.tx.pop(); r.fail = r.next; break; } n++; } delete r.fail; r.next = adv(r.next, r.freq); } if (r.end && r.next > r.end) r.active = false; } return n; };
E.editBudget = (s, id, o) => { const b = s.budgets.find(x => x.id === id) || err('الميزانية غير موجودة'); cat(s, o.cat); b.name = str(o.name, 'اسم الميزانية مطلوب'); b.cat = o.cat; b.limit = int(o.limit); b.start = date(o.start); b.end = date(o.end); if (b.end < b.start) err('تاريخ النهاية قبل البداية'); };

E.validate = o => { if (!o || o.v !== 1) err('إصدار النسخة الاحتياطية غير مدعوم'); for (const k of ['accounts', 'categories', 'tx', 'budgets', 'goals', 'debts']) if (!Array.isArray(o[k])) err('ملف غير صالح: ' + k); if (!o.settings || !Number.isInteger(o.nid)) err('ملف غير صالح'); o.rec = o.rec || []; o.audit = o.audit || [];
  const ids = new Set(o.accounts.map(a => a.id)), cs = new Set(o.categories.map(c => c.id));
  for (const a of o.accounts) if (!Number.isInteger(a.open)) err('رصيد افتتاحي غير صالح');
  for (const t of o.tx) { if (!Number.isInteger(t.amount) || t.amount <= 0 || !ids.has(t.acc) || (t.type === 'transfer' ? !ids.has(t.to) : !cs.has(t.cat))) err('عملية غير صالحة في الملف'); }
  return o; };
if (typeof module !== 'undefined') module.exports = E; else g.E = E;
})(typeof window !== 'undefined' ? window : globalThis);
