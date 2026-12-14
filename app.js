import * as C from './calc.js';

const KEY = 'esoda-exoda:v1';
const NOW = C.monthKey();
const ui = { tab: 'month', key: NOW, loanForm: null, open: null };
let data = load();

function load() {
  try { return C.sanitize(JSON.parse(localStorage.getItem(KEY))) || C.emptyData(); }
  catch { return C.emptyData(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { toast('Δεν αποθηκεύτηκε — μήπως γέμισε το κινητό;'); }
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  left: svg('<path d="M15 6l-6 6 6 6"/>'), right: svg('<path d="M9 6l6 6-6 6"/>'), down: svg('<path d="M6 9l6 6 6-6"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  pig: svg('<path d="M5 11a7 6 0 0 1 13-2h2v4h-2a7 6 0 0 1-3 3v3h-3v-2h-2v2H7v-3a6 6 0 0 1-2-5z"/><path d="M15 10h.01"/>'),
  pie: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>'),
  inc: svg('<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>'), exp: svg('<path d="M12 20V9M7 14l5-5 5 5M4 4h16"/>'),
  bank: svg('<path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>'),
  pen: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  share: svg('<path d="M12 3v12M7 8l5-5 5 5M5 13v6h14v-6"/>'), restore: svg('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>'),
};
const TABS = [['month', 'Μήνας', I.pie], ['inc', 'Έσοδα', I.inc], ['exp', 'Έξοδα', I.exp], ['loans', 'Δάνεια', I.bank]];

const M = (k = ui.key) => (data.months[k] ||= {});
function incomeList() {
  const m = M();
  if (!m.income) m.income = C.incomeOf(data, ui.key, NOW).map((x) => ({ ...x }));
  return m.income;
}
const minus = (n) => (n ? `−${C.num(n)} €` : '0 €');
const isStandalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

// Τιμές που αλλάζουν όσο πληκτρολογεί (ενημερώνονται χωρίς να ξαναχτιστεί η οθόνη)
function vals() {
  const k = ui.key, s = C.summary(data, k, NOW);
  const v = {
    incTotal: C.fmt(s.income), avail: C.fmt(s.available), expTotal: C.fmt(s.spent),
    expSub: `μαζί με ${C.fmt(s.loans)} δόσεις και ${C.fmt(s.save)} αποταμίευση`,
    loansCat: C.fmt(s.loans), paidMonth: C.fmt(s.loans),
  };
  const bars = {};
  let owed = 0;
  for (const l of data.loans) {
    const b = C.loanBalance(data, l, k);
    owed += b.left;
    v[`left-${l.id}`] = C.fmt(b.left);
    v[`pct-${l.id}`] = `${b.pct}%`;
    bars[l.id] = b.pct;
  }
  v.owed = C.fmt(owed);
  return { v, bars, s };
}
const out = (v, key) => `<span data-out="${esc(key)}">${esc(v[key])}</span>`;
function refresh() {
  const { v, bars } = vals();
  document.querySelectorAll('[data-out]').forEach((el) => { el.textContent = v[el.dataset.out] ?? ''; });
  setBars(bars);
}
function setBars(bars) {
  document.querySelectorAll('.fill').forEach((el) => {
    el.style.width = `${el.dataset.bar ? bars[el.dataset.bar] ?? 0 : el.dataset.w}%`;
  });
}

const amt = (act, value, label, extra = '') =>
  `<label class="amt raised"><input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" data-act="${act}" ${extra} aria-label="${esc(label)}" value="${value ? C.num(value) : ''}" placeholder="0"><span aria-hidden="true">€</span></label>`;

function header(label) {
  return `<header class="top">
<button class="iconbtn raised" data-act="prev" aria-label="Προηγούμενος μήνας">${I.left}</button>
<div class="ttl"><div class="lbl">${label}</div><h1>${C.monthName(ui.key)}</h1></div>
<button class="iconbtn raised" data-act="next" aria-label="Επόμενος μήνας">${I.right}</button>
</header>${ui.key !== NOW ? '<button class="today" data-act="today">Πίσω στον τρέχοντα μήνα</button>' : ''}`;
}

function screenMonth() {
  const k = ui.key, { s } = vals(), prev = C.addMonths(k, -1), next = C.addMonths(k, 1);
  const pos = s.left >= 0, saved = s.save, pig = C.piggy(data, k);
  const cats = C.topCats(data, k), max = cats[0]?.amount || 1;
  const last = data.lastBackup ? new Date(data.lastBackup) : null;
  const stale = Object.keys(data.months).length && (!last || Date.now() - last > 30 * 864e5);
  const install = isIOS() && !isStandalone() ? `<section class="card warn install">
<div class="lbl orange">Βάλ' το στην αρχική οθόνη</div>
<ol><li>Πάτα <b>Κοινοποίηση</b> (το τετράγωνο με το βελάκι) στο Safari</li><li>Διάλεξε <b>«Προσθήκη στην οθόνη Αφετηρίας»</b></li><li>Άνοιγέ το πάντα από το εικονίδιο</li></ol>
<div class="sub">Αλλιώς το iPhone μπορεί να σβήσει τα δεδομένα αν δεν το ανοίξεις για μια εβδομάδα.</div></section>` : '';
  return `${header('Ο μήνας μου')}${install}
<section class="card">
<div class="lbl">${pos ? 'Σου περισσεύουν' : 'Είσαι μείον'}</div>
<div class="big ${pos ? 'mint' : 'orange'}">${C.fmt(s.left)}</div>
<div class="hint ico">${I.arrow}Μεταφέρονται αυτόματα στον ${C.monthAcc(next)}</div>
</section>
<section class="card lines">
<div class="lbl">Πώς βγαίνει</div>
${s.carry ? `<div class="row num"><span>Από ${C.monthAcc(prev)}</span><b class="${s.carry < 0 ? 'orange' : 'mint'}">${C.fmtSigned(s.carry)}</b></div>` : ''}
<div class="row num"><span>Έσοδα</span><b class="mint">${s.income ? C.fmtSigned(s.income) : "0 €"}</b></div>
<div class="row num"><span>Έξοδα</span><b class="orange">${minus(s.other)}</b></div>
<div class="row num"><span>Δόσεις δανείων</span><b class="orange">${minus(s.loans)}</b></div>
<div class="row num"><span>Αποταμίευση</span><b class="orange">${minus(saved)}</b></div>
<div class="row num total"><span>${pos ? 'Περισσεύουν' : 'Μείον'}</span><span class="${pos ? 'mint' : 'orange'}">${C.fmt(s.left)}</span></div>
</section>
<section class="card row">
<div class="row" style="justify-content:flex-start"><div class="badge">${I.pig}</div>
<div><div style="font-size:16px;font-weight:800">Κουμπαράς</div><div class="sub">${saved ? `+${C.fmt(saved)} αυτόν τον μήνα` : 'Γράψε ποσό στην «Αποταμίευση»'}</div></div></div>
<div class="num" style="font-size:22px;font-weight:800">${C.fmt(pig)}</div>
</section>
<section class="card">
<div class="lbl" style="margin-bottom:12px">Πού πάνε τα λεφτά</div>
${cats.length ? `<div class="cats">${cats.map((c) => `<div><div class="row num"><span>${esc(c.name)}</span><b>${C.fmt(c.amount)}</b></div><div class="bar"><div class="fill" data-w="${Math.round((c.amount / max) * 100)}"></div></div></div>`).join('')}</div>` : '<div class="sub" style="font-size:14px">Δεν έχεις γράψει έξοδα αυτόν τον μήνα.</div>'}
<button class="link" data-act="tab" data-tab="exp">Όλες οι κατηγορίες →</button>
</section>
<section class="card ${stale ? 'warn' : ''}">
<div class="lbl ${stale ? 'orange' : ''}">Αντίγραφο ασφαλείας</div>
<div class="sub" style="font-size:14px;margin-top:6px">Τα δεδομένα είναι μόνο σε αυτό το κινητό. Κράτα αντίγραφο μία φορά τον μήνα (π.χ. στο iCloud).<br>${last ? `Τελευταίο: ${last.toLocaleDateString('el-GR')}` : 'Δεν έχεις κρατήσει αντίγραφο ακόμα.'}</div>
<div class="btns"><button class="btn primary" data-act="export">${I.share}Αποθήκευση</button><button class="btn raised" data-act="import">${I.restore}Επαναφορά</button></div>
</section>`;
}

function screenIncome() {
  const k = ui.key, { v, s } = vals(), prev = C.addMonths(k, -1);
  const own = !!data.months[k]?.income;
  const list = C.incomeOf(data, k, NOW);
  return `${header('Έσοδα')}
<section class="card">
<div class="lbl">Έσοδα ${C.monthGen(k)}</div>
<div class="big mint">${out(v, 'incTotal')}</div>
<div class="hint num">${s.carry ? `${C.fmtSigned(s.carry)} από ${C.monthAcc(prev)} · ` : ''}Διαθέσιμα <b>${out(v, 'avail')}</b></div>
</section>
<section class="card list">
${list.map((it, i) => i === 0
    ? `<div class="row item"><div class="grow"><div class="t">Μισθός</div><div class="sub">${!own && it.amount ? `Ίδιος με ${C.monthAcc(prev)} — άλλαξέ τον αν χρειαστεί` : 'Βασικό έσοδο'}</div></div>${amt('inc', it.amount, 'Μισθός', 'data-i="0"')}</div>`
    : `<div class="row item"><div class="grow"><input class="name" data-act="inc-name" data-i="${i}" maxlength="40" value="${esc(it.name)}" placeholder="Όνομα (π.χ. Υπερωρίες)" aria-label="Όνομα εσόδου"><div class="sub">Λοιπά έσοδα</div></div>${amt('inc', it.amount, `Ποσό για ${it.name || 'έσοδο'}`, `data-i="${i}"`)}<button class="iconbtn small raised" data-act="del-inc" data-i="${i}" aria-label="Διαγραφή ${esc(it.name || 'εσόδου')}">${I.x}</button></div>`).join('')}
</section>
<div class="wrap"><button class="btn add" data-act="add-inc">${I.plus}Προσθήκη εσόδου</button></div>
${s.carry ? `<section class="card row" style="align-items:flex-start"><div class="badge">${I.arrow}</div><div class="grow" style="flex:1"><div class="row"><b>Από ${C.monthAcc(prev)}</b><b class="num ${s.carry < 0 ? 'orange' : 'mint'}">${C.fmtSigned(s.carry)}</b></div><div class="sub" style="font-size:13px">${s.carry < 0 ? 'Ο προηγούμενος μήνας βγήκε μείον, οπότε αφαιρείται από εδώ.' : 'Ό,τι περίσσεψε τον προηγούμενο μήνα μπαίνει μόνο του εδώ.'}</div></div></section>` : ''}`;
}

// Μέρα που προτείνεται: σήμερα· σε παλιό μήνα η τελευταία του, σε μελλοντικό η 1η
const defaultDay = (k) => (k === NOW ? new Date().getDate() : k < NOW ? C.daysIn(k) : 1);

function catRow(c) {
  const k = ui.key, open = ui.open === c, list = data.months[k]?.exp?.[c] || [];
  const btn = `<button class="row cat" data-act="cat" data-cat="${esc(c)}" aria-expanded="${open}">
<span class="grow"><span class="t">${c}</span>${c === C.SAVE_CAT ? '<span class="sub">Πάει στον κουμπαρά</span>' : ''}</span>
<b class="num ${list.length ? '' : 'muted'}">${C.fmt(C.catTotal(list))}</b>${I.down}</button>`;
  if (!open) return `<div class="item">${btn}</div>`;
  const day = defaultDay(k);
  const days = Array.from({ length: C.daysIn(k) }, (_, i) => i + 1)
    .map((d) => `<option value="${d}"${d === day ? ' selected' : ''}>${C.dayLabel(k, d)}</option>`).join('');
  const rows = list.map((x, i) => [x, i]).sort((a, b) => b[0].d - a[0].d || b[1] - a[1])
    .map(([x, i]) => `<div class="row entry num"><span>${C.dayLabel(k, x.d)}</span><b>${C.fmt(x.a)}</b><button class="iconbtn small raised" data-act="exp-del" data-i="${i}" aria-label="Διαγραφή ${C.fmt(x.a)} (${C.dayLabel(k, x.d)})">${I.x}</button></div>`).join('');
  return `<div class="item open">${btn}
<div class="row adder"><select class="day raised" id="ex-day" aria-label="Μέρα">${days}</select>
<label class="amt raised"><input type="text" inputmode="decimal" autocomplete="off" id="ex-amt" aria-label="Ποσό για ${esc(c)}" placeholder="0"><span aria-hidden="true">€</span></label>
<button class="iconbtn plus" data-act="exp-add" aria-label="Προσθήκη στο ${esc(c)}">${I.plus}</button></div>
${rows || '<div class="sub entry">Δεν έχεις γράψει τίποτα εδώ αυτόν τον μήνα.</div>'}
</div>`;
}

function addExpense() {
  const inp = document.getElementById('ex-amt'), n = C.parseAmount(inp.value);
  if (!n) { inp.closest('.amt').classList.add('bad'); return inp.focus(); }
  ((M().exp ||= {})[ui.open] ||= []).push({ d: +document.getElementById('ex-day').value, a: n });
  save();
  render();
  document.getElementById('ex-amt').focus();
}

function delExpense(i) {
  const list = M().exp?.[ui.open], x = list?.[i];
  if (!x || !confirm(`Να σβηστεί ${C.fmt(x.a)} (${C.dayLabel(ui.key, x.d)});`)) return;
  list.splice(i, 1);
  if (!list.length) delete M().exp[ui.open];
  save();
  render();
}

function screenExpenses() {
  const k = ui.key, { v } = vals();
  return `${header('Έξοδα')}
<section class="card">
<div class="lbl">Έξοδα ${C.monthGen(k)}</div>
<div class="big orange">${out(v, 'expTotal')}</div>
<div class="hint num">${out(v, 'expSub')}</div>
</section>
<section class="card list">
${C.CATS.map((c) => c === C.LOANS_CAT
    ? `<div class="row item"><div class="grow"><div class="t">${c}</div><div class="sub">Αυτόματα από τα Δάνεια</div></div><span class="locked num">${I.lock}${out(v, 'loansCat')}</span></div>`
    : catRow(c)).join('')}
</section>`;
}

function loanForm() {
  const l = data.loans.find((x) => x.id === ui.loanForm.id);
  return `<section class="card" id="loan-form">
<div style="font-size:17px;font-weight:800">${l ? 'Αλλαγή δανείου' : 'Νέο δάνειο'}</div>
<label class="field">Όνομα<input class="text raised" id="lf-name" maxlength="40" value="${esc(l?.name)}" placeholder="π.χ. Αυτοκίνητο"></label>
<label class="field">${l ? 'Αρχικό ποσό' : 'Πόσα χρωστάς τώρα'}<span class="amt raised"><input type="text" inputmode="decimal" id="lf-init" value="${l ? C.num(l.initial) : ''}" placeholder="0"><span aria-hidden="true">€</span></span></label>
<div class="sub orange" id="lf-err" role="alert"></div>
<div class="btns"><button class="btn primary" data-act="loan-save">Αποθήκευση</button><button class="btn raised" data-act="loan-cancel">Άκυρο</button></div>
${l ? '<div class="btns"><button class="btn danger" data-act="loan-del">Διαγραφή δανείου</button></div>' : ''}
</section>`;
}

function screenLoans() {
  const k = ui.key, { v } = vals(), pay = data.months[k]?.pay || {};
  const cards = data.loans.map((l) => {
    if (ui.loanForm?.id === l.id) return loanForm();
    const hist = C.loanHistory(data, l, k);
    const lastAmt = hist[0]?.amount;
    return `<section class="card">
<div class="row" style="align-items:flex-start">
<div class="row" style="gap:8px;min-width:0"><div style="font-size:17px;font-weight:800;overflow-wrap:anywhere">${esc(l.name)}</div><button class="iconbtn small raised" data-act="loan-edit" data-id="${esc(l.id)}" aria-label="Αλλαγή ${esc(l.name)}">${I.pen}</button></div>
<div style="text-align:right;flex:none"><div class="lbl">Υπόλοιπο</div><div class="num" style="font-size:22px;font-weight:800;margin-top:2px">${out(v, `left-${l.id}`)}</div></div>
</div>
<div class="bar thick" style="margin-top:14px"><div class="fill paid" data-bar="${esc(l.id)}"></div></div>
<div class="row num sub" style="font-size:13px;margin-top:8px"><span>Εξοφλήθηκε <b class="mint">${out(v, `pct-${l.id}`)}</b></span><span>Αρχικό ${C.fmt(l.initial)}</span></div>
<div class="row" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><span style="font-size:15px;font-weight:600">Δόση ${C.monthGen(k)}</span>${amt('pay', pay[l.id], `Δόση για ${l.name}`, `data-id="${esc(l.id)}"`)}</div>
${!pay[l.id] && lastAmt ? `<button class="same raised" data-act="same" data-id="${esc(l.id)}" data-v="${lastAmt}">Όπως τον ${C.monthAcc(hist[0].key)}: ${C.fmt(lastAmt)}</button>` : ''}
${hist.length ? `<div class="sub num" style="margin-top:8px">${hist.map((h) => `${C.monthShort(h.key)} ${C.fmt(h.amount)}`).join(' · ')}</div>` : ''}
</section>`;
  }).join('');
  return `${header('Δάνεια')}
<section class="card">
<div class="lbl">Χρωστάς συνολικά</div>
<div class="big">${out(v, 'owed')}</div>
<div class="hint num">Τον ${C.monthAcc(k)} πλήρωσες <b class="mint">${out(v, 'paidMonth')}</b> σε δόσεις</div>
</section>
${data.loans.length ? cards : '<section class="card"><div class="sub" style="font-size:14px">Δεν έχεις δάνεια ακόμα. Πρόσθεσε ένα με το όνομα και το ποσό που χρωστάς.</div></section>'}
${ui.loanForm && !ui.loanForm.id ? loanForm() : '<div class="wrap"><button class="btn add" data-act="loan-new">' + I.plus + 'Νέο δάνειο</button></div>'}`;
}

const SCREENS = { month: screenMonth, inc: screenIncome, exp: screenExpenses, loans: screenLoans };

function render() {
  document.getElementById('app').innerHTML = `<main>${SCREENS[ui.tab]()}</main>
<nav class="tabbar" aria-label="Κύρια πλοήγηση">${TABS.map(([id, label, icon]) => `<button class="tab" data-act="tab" data-tab="${id}"${ui.tab === id ? ' aria-current="page"' : ''}>${icon}${label}</button>`).join('')}</nav>`;
  requestAnimationFrame(() => setBars(vals().bars));
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

function setMoney(obj, key, n) {
  if (n) obj[key] = n; else delete obj[key];
}

document.addEventListener('input', (e) => {
  const t = e.target, act = t.dataset.act;
  if (!act) return;
  if (act === 'inc-name') { incomeList()[+t.dataset.i].name = t.value.slice(0, 40); save(); return; }
  const n = C.parseAmount(t.value);
  t.closest('.amt')?.classList.toggle('bad', n === null);
  if (n === null) return;
  const m = M();
  if (act === 'inc') incomeList()[+t.dataset.i].amount = n;
  else if (act === 'pay') { setMoney((m.pay ||= {}), t.dataset.id, n); t.closest('.card')?.querySelector('.same')?.remove(); }
  else return;
  save();
  refresh();
});

// Στο τέλος της πληκτρολόγησης: όμορφη μορφή (1150 → 1.150)
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!['inc', 'pay'].includes(t.dataset.act)) return;
  const n = C.parseAmount(t.value);
  if (n !== null) t.value = n ? C.num(n) : '';
});
document.addEventListener('input', (e) => { if (e.target.id === 'ex-amt') e.target.closest('.amt').classList.toggle('bad', C.parseAmount(e.target.value) === null); });
document.addEventListener('focusin', (e) => { if (e.target.closest?.('.amt')) e.target.select?.(); });

function saveLoan() {
  const name = document.getElementById('lf-name').value.trim().slice(0, 40);
  const initial = C.parseAmount(document.getElementById('lf-init').value);
  const err = document.getElementById('lf-err');
  if (!name) { err.textContent = 'Γράψε ένα όνομα για το δάνειο.'; return; }
  if (!initial) { err.textContent = 'Γράψε πόσα χρωστάς (π.χ. 8.000).'; return; }
  const l = data.loans.find((x) => x.id === ui.loanForm.id);
  if (l) Object.assign(l, { name, initial });
  else data.loans.push({ id: crypto.randomUUID().slice(0, 8), name, initial });
  ui.loanForm = null;
  save();
  render();
}

function deleteLoan() {
  const l = data.loans.find((x) => x.id === ui.loanForm.id);
  if (!l || !confirm(`Να σβηστεί το δάνειο «${l.name}» μαζί με όλες τις δόσεις του;`)) return;
  data.loans = data.loans.filter((x) => x !== l);
  for (const m of Object.values(data.months)) if (m.pay) delete m.pay[l.id];
  ui.loanForm = null;
  save();
  render();
}

async function exportData() {
  const name = `esoda-exoda-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Αντίγραφο Έσοδα-Έξοδα' });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    data.lastBackup = new Date().toISOString();
    save();
    render();
    toast('Το αντίγραφο αποθηκεύτηκε');
  } catch (err) {
    if (err.name !== 'AbortError') toast('Δεν έγινε η αποθήκευση του αντιγράφου');
  }
}

const picker = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
picker.setAttribute('aria-label', 'Αρχείο αντιγράφου ασφαλείας');
document.body.append(picker);
picker.addEventListener('change', async () => {
  const f = picker.files[0];
  picker.value = '';
  if (!f) return;
  let next = null;
  try { next = C.sanitize(JSON.parse(await f.text())); } catch { /* άκυρο αρχείο */ }
  if (!next) { toast('Αυτό το αρχείο δεν είναι αντίγραφο της εφαρμογής'); return; }
  if (!confirm('Τα τωρινά δεδομένα θα αντικατασταθούν από το αντίγραφο. Συνέχεια;')) return;
  data = next;
  save();
  render();
  toast('Η επαναφορά έγινε');
});

function focusLast(sel) {
  const els = document.querySelectorAll(sel);
  els[els.length - 1]?.focus({ preventScroll: false });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const go = (fn) => { fn(); ui.loanForm = null; render(); };
  switch (b.dataset.act) {
    case 'prev': return go(() => { ui.key = C.addMonths(ui.key, -1); });
    case 'next': return go(() => { ui.key = C.addMonths(ui.key, 1); });
    case 'today': return go(() => { ui.key = NOW; });
    case 'tab': go(() => { ui.tab = b.dataset.tab; }); return scrollTo(0, 0);
    case 'add-inc': incomeList().push({ name: '', amount: 0 }); save(); render(); return focusLast('.name');
    case 'del-inc': {
      const list = incomeList(), i = +b.dataset.i, it = list[i];
      if (it.amount && !confirm(`Να σβηστεί το «${it.name || 'έσοδο'}»;`)) return;
      list.splice(i, 1); save(); return render();
    }
    case 'loan-new': ui.loanForm = { id: null }; render(); return document.getElementById('lf-name').focus();
    case 'loan-edit': ui.loanForm = { id: b.dataset.id }; render(); return document.getElementById('loan-form').scrollIntoView({ block: 'center' });
    case 'loan-cancel': ui.loanForm = null; return render();
    case 'loan-save': return saveLoan();
    case 'loan-del': return deleteLoan();
    case 'same': (M().pay ||= {})[b.dataset.id] = Number(b.dataset.v); save(); return render();
    case 'cat': ui.open = ui.open === b.dataset.cat ? null : b.dataset.cat; render(); return document.getElementById('ex-amt')?.focus();
    case 'exp-add': return addExpense();
    case 'exp-del': return delExpense(+b.dataset.i);
    case 'export': return exportData();
    case 'import': return picker.click();
  }
});

render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) {
  // Νέα έκδοση: έλεγχος κάθε φορά που ανοίγει ξανά (το iPhone δεν ξαναφορτώνει την εφαρμογή) και reload όταν έρθει
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
}
