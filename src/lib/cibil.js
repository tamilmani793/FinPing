// CIBIL report helpers: account types, the score band, and everything the page works out from the saved report (summary tiles,
// the "what affects your score" bars, and the years a payment history spans).
// A report is stored as: { date, score, accounts: [...], enquiries: [...], personal: {...} }. Dates are 'yyyy-MM-dd' strings.
// An account's payment history is { 'yyyy-MM': daysPastDue } (0 = paid on time, 30 / 60 / 90 = that many days late).

export const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const ACCOUNT_TYPES = [
  ['CreditCard', 'Credit card', false], ['HomeLoan', 'Home loan', true], ['PersonalLoan', 'Personal loan', false], ['AutoLoan', 'Auto loan', true],
  ['TwoWheelerLoan', 'Two-wheeler loan', true], ['EducationLoan', 'Education loan', false], ['GoldLoan', 'Gold loan', true],
  ['BusinessLoan', 'Business loan', false], ['LoanAgainstProperty', 'Loan against property', true], ['ConsumerLoan', 'Consumer loan / EMI', false],
  ['Overdraft', 'Overdraft', false], ['Other', 'Other', false],
].map(([value, label, secured]) => ({ value, label, secured }))
export const typeLabel = t => ACCOUNT_TYPES.find(x => x.value === t)?.label || t || 'Account'

export const ymKey = (year, monthIndex) => `${year}-${String(monthIndex + 1).padStart(2, '0')}`

// CIBIL's own bands
export function scoreBand(score) {
  if (!(score > 0)) return { label: 'Not set', color: 'var(--txt3)' }
  if (score >= 750) return { label: 'Excellent', color: 'var(--mint)' }
  if (score >= 650) return { label: 'Good', color: 'var(--mint)' }
  if (score >= 550) return { label: 'Fair', color: 'var(--amber)' }
  return { label: 'Poor', color: 'var(--red)' }
}

// a late-payment cell: on time is green, up to 59 days late amber, 60 or more red, nothing recorded grey
export const cellColor = v => (v == null ? 'var(--border2, var(--border))' : v <= 0 ? 'var(--mint)' : v < 60 ? 'var(--amber)' : 'var(--red)')
export const cellTitle = v => (v == null ? 'No data' : v <= 0 ? 'Paid on time' : `${v} days late`)
// tapping a cell in the editor goes: no data -> on time -> 30 -> 60 -> 90 -> no data
export const nextCell = v => (v == null ? 0 : v === 0 ? 30 : v === 30 ? 60 : v === 60 ? 90 : null)

// the years a set of payment histories covers, newest first, always including the current year
export function historyYears(accounts, now = new Date()) {
  let min = now.getFullYear()
  for (const a of accounts || []) {
    for (const k of Object.keys(a.history || {})) min = Math.min(min, +k.slice(0, 4))
    if (a.opened) min = Math.min(min, +String(a.opened).slice(0, 4))
  }
  const years = []
  for (let y = now.getFullYear(); y >= Math.max(min, now.getFullYear() - 15); y--) years.push(y)
  return years
}

const monthsBetween = (fromIso, now) => {
  const d = new Date(fromIso + 'T12:00:00')
  return Math.max(0, (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth())
}

// everything the page shows that is worked out from the report
export function summarize(report, now = new Date()) {
  const accounts = report?.accounts || []
  const active = accounts.filter(a => a.status !== 'closed')
  const outstanding = active.reduce((t, a) => t + (Number(a.balance) || 0), 0)
  const overdue = active.reduce((t, a) => t + (Number(a.overdue) || 0), 0)

  let total = 0, onTime = 0, late12 = 0
  const cut = ymKey(now.getFullYear() - 1, now.getMonth()) // the same month a year ago
  for (const a of accounts) for (const [k, v] of Object.entries(a.history || {})) {
    total++
    if (v <= 0) onTime++
    else if (k > cut) late12++
  }
  const onTimePct = total ? Math.round((onTime / total) * 100) : null

  const cards = active.filter(a => a.type === 'CreditCard' && Number(a.limit) > 0)
  const limit = cards.reduce((t, a) => t + Number(a.limit), 0)
  const used = cards.reduce((t, a) => t + (Number(a.balance) || 0), 0)
  const utilisation = limit ? Math.round((used / limit) * 100) : null

  const opened = accounts.map(a => a.opened).filter(Boolean).sort()[0]
  const ageMonths = opened ? monthsBetween(opened, now) : null

  const enq = report?.enquiries || []
  const within = months => enq.filter(e => e.date && monthsBetween(e.date, now) < months).length

  const types = new Set(accounts.map(a => a.type))
  const secured = accounts.some(a => ACCOUNT_TYPES.find(t => t.value === a.type)?.secured)
  const unsecured = accounts.some(a => !ACCOUNT_TYPES.find(t => t.value === a.type)?.secured)

  return { activeCount: active.length, closedCount: accounts.length - active.length, outstanding, overdue, onTimePct, late12, utilisation, ageMonths, enquiries6: within(6), enquiries12: within(12), typeCount: types.size, secured, unsecured }
}

export const ageText = m => (m == null ? '—' : `${Math.floor(m / 12)} yr${Math.floor(m / 12) === 1 ? '' : 's'} ${m % 12} mth${m % 12 === 1 ? '' : 's'}`)
