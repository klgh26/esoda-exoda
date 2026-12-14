// Καθαροί υπολογισμοί — χωρίς DOM, για να ελέγχονται με τεστ.

export const CATS = [
  'Δάνεια', 'Βενζίνη', 'Αυτοκίνητο / Service', 'Ασφάλεια αυτοκινήτου', 'Δώρα', 'Σούπερ μάρκετ',
  'Καφές / Φαγητό', 'Σπίτι / Ενοίκιο', 'Λογαριασμοί', 'Υγεία / Φαρμακείο', 'Ρούχα', 'Προσωπική φροντίδα',
  'Διασκέδαση', 'Μετακινήσεις', 'Ταξίδια', 'Συνδρομές', 'Κατοικίδια', 'Αποταμίευση', 'Άλλο', 'Έκτακτα',
];
export const LOANS_CAT = 'Δάνεια';
export const SAVE_CAT = 'Αποταμίευση';

const NOM = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const GEN = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
const SHORT = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μάι', 'Ιούν', 'Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ'];

export const emptyData = () => ({ v: 1, loans: [], months: {}, lastBackup: null });

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function addMonths(key, n) {
  const [y, m] = key.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

const mi = (key) => Number(key.slice(5)) - 1;
export const monthName = (key) => `${NOM[mi(key)]} ${key.slice(0, 4)}`;
export const monthAcc = (key) => NOM[mi(key)].slice(0, -1); // «από Νοέμβριο»
export const monthGen = (key) => GEN[mi(key)];
export const monthShort = (key) => SHORT[mi(key)];
export const daysIn = (key) => new Date(+key.slice(0, 4), +key.slice(5), 0).getDate();
const WD = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
// «Σάβ 13»· μέρα 0 = παλιά καταχώρηση χωρίς μέρα
export const dayLabel = (key, d) => (d ? `${WD[new Date(+key.slice(0, 4), +key.slice(5) - 1, d).getDay()]} ${d}` : 'Χωρίς μέρα');

// «1.150», «1150», «12,50», «1.150,50» → αριθμός· κενό → 0· άκυρο/αρνητικό → null
export function parseAmount(raw) {
  let s = String(raw ?? '').replace(/[\s€]/g, '');
  if (s === '') return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s) * 100) / 100;
}

const nf = new Intl.NumberFormat('el-GR', { maximumFractionDigits: 2 });
export const num = (n) => nf.format(Math.abs(n));
export const fmt = (n) => `${n < 0 ? '−' : ''}${num(n)} €`;
export const fmtSigned = (n) => `${n < 0 ? '−' : '+'}${num(n)} €`;

const sum = (xs) => xs.reduce((a, b) => a + (Number(b) || 0), 0);
const round = (n) => Math.round(n * 100) / 100;
const keysUpTo = (data, key) => Object.keys(data.months).filter((k) => k <= key);

// Έσοδα μήνα· χωρίς δικά του → ο μισθός του πιο πρόσφατου προηγούμενου μήνα (μόνο για μήνες ≤ τον τρέχοντα)
export function incomeOf(data, key, nowKey) {
  const own = data.months[key]?.income;
  if (own) return own;
  let salary = 0;
  if (key <= nowKey) {
    const prev = Object.keys(data.months).filter((k) => k < key && data.months[k].income).sort().pop();
    if (prev) salary = data.months[prev].income[0]?.amount || 0;
  }
  return [{ name: 'Μισθός', amount: salary }];
}

export const paymentsOf = (data, key) => round(sum(Object.values(data.months[key]?.pay || {})));
// Έξοδα κατηγορίας = λίστα καταχωρήσεων [{d: μέρα, a: ποσό}]
export const catTotal = (list) => round(sum((list || []).map((x) => x.a)));
export const expOf = (data, key, cat) =>
  cat === LOANS_CAT ? paymentsOf(data, key) : catTotal(data.months[key]?.exp?.[cat]);

function ownSummary(data, key, nowKey) {
  const exp = data.months[key]?.exp || {};
  const income = round(sum(incomeOf(data, key, nowKey).map((x) => x.amount)));
  const save = catTotal(exp[SAVE_CAT]);
  const other = round(sum(Object.entries(exp).filter(([c]) => c !== SAVE_CAT && c !== LOANS_CAT).map(([, v]) => catTotal(v))));
  const loans = paymentsOf(data, key);
  return { income, other, loans, save, spent: round(other + loans + save) };
}

// Σύνοψη μήνα, με μεταφορά από τον προηγούμενο (και αρνητική)
export function summary(data, key, nowKey) {
  const first = Object.keys(data.months).sort()[0];
  let carry = 0;
  if (first && first < key) {
    for (let k = first; k < key; k = addMonths(k, 1)) {
      const s = ownSummary(data, k, nowKey);
      carry = round(carry + s.income - s.spent);
    }
  }
  const s = ownSummary(data, key, nowKey);
  return { ...s, carry, available: round(carry + s.income), left: round(carry + s.income - s.spent) };
}

export const piggy = (data, key) => round(sum(keysUpTo(data, key).map((k) => catTotal(data.months[k].exp?.[SAVE_CAT]))));

export function loanBalance(data, loan, key) {
  const paid = round(sum(keysUpTo(data, key).map((k) => data.months[k].pay?.[loan.id])));
  const left = round(Math.max(0, loan.initial - paid));
  const pct = loan.initial > 0 ? Math.min(100, Math.round((paid / loan.initial) * 100)) : 0;
  return { paid, left, pct };
}

// Οι τελευταίες n δόσεις πριν από τον μήνα
export const loanHistory = (data, loan, key, n = 3) =>
  Object.keys(data.months)
    .filter((k) => k < key && data.months[k].pay?.[loan.id])
    .sort()
    .slice(-n)
    .reverse()
    .map((k) => ({ key: k, amount: data.months[k].pay[loan.id] }));

export function topCats(data, key, n = 4) {
  const exp = data.months[key]?.exp || {};
  return Object.entries(exp)
    .map(([c, v]) => [c, catTotal(v)])
    .filter(([c, v]) => c !== SAVE_CAT && c !== LOANS_CAT && v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, amount]) => ({ name, amount }));
}

// Έλεγχος αρχείου επαναφοράς: κρατά μόνο ό,τι έχει σωστό σχήμα
export function sanitize(obj) {
  if (!obj || obj.v !== 1 || typeof obj.months !== 'object' || !Array.isArray(obj.loans)) return null;
  const money = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? round(v) : 0);
  const str = (v, max = 60) => String(v ?? '').slice(0, max);
  // Παλιά μορφή (ένα ποσό ανά κατηγορία) → μία καταχώρηση «χωρίς μέρα»
  const entries = (v) => (typeof v === 'number' ? [{ d: 0, a: v }] : Array.isArray(v) ? v : [])
    .map((x) => ({ d: Number.isInteger(x?.d) && x.d >= 0 && x.d <= 31 ? x.d : 0, a: money(x?.a) }))
    .filter((x) => x.a > 0);
  const loans = obj.loans
    .filter((l) => l && typeof l.id === 'string')
    .map((l) => ({ id: str(l.id, 40), name: str(l.name), initial: money(l.initial) }));
  const months = {};
  for (const [k, m] of Object.entries(obj.months)) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k) || !m || typeof m !== 'object') continue;
    const out = {};
    if (Array.isArray(m.income)) out.income = m.income.map((x) => ({ name: str(x?.name), amount: money(x?.amount) }));
    if (m.exp && typeof m.exp === 'object')
      out.exp = Object.fromEntries(Object.entries(m.exp).filter(([c]) => CATS.includes(c) && c !== LOANS_CAT).map(([c, v]) => [c, entries(v)]).filter(([, v]) => v.length));
    if (m.pay && typeof m.pay === 'object')
      out.pay = Object.fromEntries(Object.entries(m.pay).filter(([id]) => loans.some((l) => l.id === id)).map(([id, v]) => [id, money(v)]));
    months[k] = out;
  }
  return { v: 1, loans, months, lastBackup: typeof obj.lastBackup === 'string' ? obj.lastBackup : null };
}
