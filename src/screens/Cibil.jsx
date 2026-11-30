import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { db } from '../db/schema'
import { useStore } from '../store'
import { useBackHandler } from '../lib/backNav'
import { askConfirm } from '../lib/confirm'
import { Field, TextField, Picker, Segmented } from '../components/Fields'
import { SubHeader, Card, LabelCaps, BtnPrimary, formatINR } from '../components/UI'
import { IndianRupee, Calendar, Hash, FileText, Percent, Clock, User, Building2 } from 'lucide-react'
import { ACCOUNT_TYPES, MONTH_LETTERS, MONTH_NAMES, typeLabel, scoreBand, cellColor, cellTitle, nextCell, historyYears, ymKey, summarize, ageText } from '../lib/cibil'

const fmtD = s => (s ? format(new Date(s + 'T12:00:00'), 'd MMM yyyy') : '—')
const today = () => format(new Date(), 'yyyy-MM-dd')
const num = v => (v === '' || v == null ? 0 : Number(v) || 0)
const str = v => (v == null ? '' : String(v))
const money = v => formatINR(Number(v) || 0)

// ───────────────────────────── payment history ─────────────────────────────

const CELL = { display: 'inline-block', width: 14, height: 14, borderRadius: 3, marginRight: 3 }

function MonthHeader({ size = 14 }) {
  return <span>{MONTH_LETTERS.map((l, i) => <span key={i} style={{ display: 'inline-block', width: size, marginRight: 3, textAlign: 'center', fontSize: 9, color: 'var(--txt3)' }}>{l}</span>)}</span>
}

// the twelve months of one year for one account
function YearRow({ history, year, size = 14, onCell }) {
  return (
    <span>
      {MONTH_LETTERS.map((_, m) => {
        const v = history?.[ymKey(year, m)]
        const future = new Date(year, m, 1) > new Date()
        return <span key={m} title={`${MONTH_NAMES[m]} ${year}: ${cellTitle(v)}`} onClick={onCell && !future ? () => onCell(m) : undefined}
          style={{ ...CELL, width: size, height: size, background: cellColor(v), opacity: future ? 0.25 : 1, cursor: onCell && !future ? 'pointer' : 'default' }} />
      })}
    </span>
  )
}

const Legend = () => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 11, color: 'var(--txt2)', marginBottom: 8 }}>
    {[['On time', 0], ['Late, under 60 days', 30], ['60+ days late', 60], ['No data', null]].map(([l, v]) => <span key={l}><i style={{ ...CELL, background: cellColor(v), verticalAlign: '-2px' }} />{l}</span>)}
  </div>
)

// every account over the chosen year, or one block per account with a row for every year
function HistorySection({ accounts, years }) {
  const [year, setYear] = useState('all')
  const withHistory = accounts.filter(a => Object.keys(a.history || {}).length)
  const inYear = year === 'all' ? [] : withHistory.filter(a => Object.keys(a.history).some(k => k.startsWith(String(year))))
  return (
    <>
      <div className="label-caps" style={{ margin: '14px 2px 8px' }}>Payment history</div>
      <Card style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8 }}>
          {['all', ...years].map(y => (
            <button key={y} className={year === y ? 'chip active' : 'chip'} style={{ flexShrink: 0 }} onClick={() => setYear(y)}>{y === 'all' ? 'All years' : y}</button>
          ))}
        </div>
        <Legend />
        {!withHistory.length && <div style={{ fontSize: 12, color: 'var(--txt2)' }}>No payment history yet. Open an account and tap Edit to fill it in month by month.</div>}
        {year !== 'all' && withHistory.length > 0 && !inYear.length && <div style={{ fontSize: 12, color: 'var(--txt2)' }}>No payment history recorded for {year}.</div>}
        {year !== 'all' && inYear.length > 0 && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 92 }} /><MonthHeader /></div>
            {inYear.map(a => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0' }}>
                <span style={{ width: 92, fontSize: 11.5, color: 'var(--txt2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.lender || typeLabel(a.type)}</span>
                <YearRow history={a.history} year={year} />
              </div>
            ))}
          </>
        )}
        {year === 'all' && withHistory.map(a => {
          const ys = years.filter(y => Object.keys(a.history).some(k => k.startsWith(String(y))))
          return (
            <div key={a.id} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>{a.lender || typeLabel(a.type)} <span style={{ fontWeight: 400, color: 'var(--txt2)' }}>· {typeLabel(a.type)}</span></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 34 }} /><MonthHeader /></div>
              {ys.map(y => (
                <div key={y} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '3px 0' }}>
                  <span style={{ width: 34, fontSize: 11, color: 'var(--txt2)' }}>{y}</span><YearRow history={a.history} year={y} />
                </div>
              ))}
            </div>
          )
        })}
      </Card>
    </>
  )
}

// ───────────────────────────── score ─────────────────────────────

function Gauge({ score }) {
  const ratio = Math.min(1, Math.max(0, ((score || 300) - 300) / 600))
  const phi = Math.PI * (1 - ratio)
  const x = 120 + 100 * Math.cos(phi), y = 120 - 100 * Math.sin(phi)
  const band = scoreBand(score)
  return (
    <svg viewBox="0 0 240 140" width="240" role="img" aria-label={`Score ${score || 'not set'} out of 900`}>
      <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="var(--border2, var(--border))" strokeWidth="14" strokeLinecap="round" />
      {score > 0 && <path d={`M20 120 A100 100 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke={band.color} strokeWidth="14" strokeLinecap="round" />}
      <text x="120" y="100" textAnchor="middle" fontSize="40" fontWeight="800" fill="var(--txt)">{score || '—'}</text>
      <text x="120" y="122" textAnchor="middle" fontSize="12" fill="var(--txt2)">out of 900</text>
      <text x="14" y="136" fontSize="11" fill="var(--txt3)">300</text>
      <text x="206" y="136" fontSize="11" fill="var(--txt3)">900</text>
    </svg>
  )
}

// ───────────────────────────── forms ─────────────────────────────

function Sheet({ title, onClose, children, footer }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()} style={{ paddingBottom: 28, maxHeight: '92vh', overflowY: 'auto' }}>
        <div className="sheet-handle" />
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>{title}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>
        {footer}
      </div>
    </div>
  )
}
const Buttons = ({ onClose, onSave, label = 'Save', onDelete }) => (
  <>
    <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
      <button className="btn-ghost" style={{ height: 52, padding: '0 22px' }} onClick={onClose}>Cancel</button>
      <BtnPrimary onClick={onSave} style={{ flex: 1 }}>{label}</BtnPrimary>
    </div>
    {onDelete && <button className="btn-ghost" style={{ width: '100%', height: 44, marginTop: 10, color: 'var(--red-dim)', borderColor: 'var(--red-border)' }} onClick={onDelete}>Delete</button>}
  </>
)

function ReportSheet({ latest, onClose }) {
  const { showNotification } = useStore()
  const [f, setF] = useState({ date: today(), score: latest ? str(latest.score) : '' })
  const save = async () => {
    const score = num(f.score)
    if (!(score >= 300 && score <= 900) || !f.date) { showNotification('Enter the report date and a score between 300 and 900', 'error'); return }
    if (latest && latest.date === f.date) await db.cibil.update(latest.id, { score })
    else await db.cibil.add({ ...(latest ? { accounts: latest.accounts || [], enquiries: latest.enquiries || [], personal: latest.personal || {} } : { accounts: [], enquiries: [], personal: {} }), date: f.date, score, createdAt: new Date() })
    showNotification(latest ? 'Report updated' : 'Report added', 'success')
    onClose()
  }
  return (
    <Sheet title={latest ? 'New report or score' : 'Add your CIBIL report'} onClose={onClose}>
      {latest && <div style={{ fontSize: 12, color: 'var(--txt2)' }}>A new date starts a new report with your accounts copied over, so you only change what moved. The same date just updates the score.</div>}
      <div className="form-grid">
        <Field label="Report date"><TextField icon={<Calendar size={17} />} type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="CIBIL score"><TextField icon={<Hash size={17} />} type="number" inputMode="numeric" placeholder="300 to 900" value={f.score} onChange={e => setF({ ...f, score: e.target.value })} /></Field>
      </div>
      <Buttons onClose={onClose} onSave={save} />
    </Sheet>
  )
}

function AccountSheet({ report, account, years, onClose }) {
  const { showNotification } = useStore()
  const a0 = account || {}
  const [f, setF] = useState({
    lender: str(a0.lender), type: a0.type || 'CreditCard', status: a0.status || 'active', accountNo: str(a0.accountNo), ownership: a0.ownership || 'Individual',
    opened: str(a0.opened), closed: str(a0.closed), limit: str(a0.limit), balance: str(a0.balance), emi: str(a0.emi), rate: str(a0.rate), tenure: str(a0.tenure),
    overdue: str(a0.overdue), lastPayment: str(a0.lastPayment), highest: str(a0.highest), notes: str(a0.notes),
  })
  const [history, setHistory] = useState({ ...(a0.history || {}) })
  const [year, setYear] = useState(years[0])
  const set = p => setF(x => ({ ...x, ...p }))
  const isCard = f.type === 'CreditCard'
  const save = async () => {
    if (!f.lender.trim()) { showNotification('Enter the lender', 'error'); return }
    const rec = {
      id: a0.id || `a${Date.now()}`, lender: f.lender.trim(), type: f.type, status: f.status, accountNo: f.accountNo.replace(/\D/g, '').slice(-4), ownership: f.ownership,
      opened: f.opened, closed: f.status === 'closed' ? f.closed : '', limit: num(f.limit), balance: num(f.balance), emi: num(f.emi), rate: num(f.rate), tenure: num(f.tenure),
      overdue: num(f.overdue), lastPayment: f.lastPayment, highest: num(f.highest), notes: f.notes.trim(), history,
    }
    const accounts = account ? report.accounts.map(x => (x.id === account.id ? rec : x)) : [...(report.accounts || []), rec]
    await db.cibil.update(report.id, { accounts })
    showNotification(account ? 'Account updated' : 'Account added', 'success')
    onClose()
  }
  const remove = async () => {
    if (!(await askConfirm({ title: `Delete ${a0.lender}?`, message: 'This account and its payment history are removed from this report.', confirmLabel: 'Delete' }))) return
    await db.cibil.update(report.id, { accounts: report.accounts.filter(x => x.id !== account.id) })
    onClose()
  }
  const setMonth = m => setHistory(h => { const k = ymKey(year, m), n = nextCell(h[k]); const out = { ...h }; if (n == null) delete out[k]; else out[k] = n; return out })
  const fill = v => setHistory(h => { const out = { ...h }; for (let m = 0; m < 12; m++) if (new Date(year, m, 1) <= new Date()) out[ymKey(year, m)] = v; return out })
  return (
    <Sheet title={account ? 'Edit account' : 'Add an account'} onClose={onClose} footer={<Buttons onClose={onClose} onSave={save} onDelete={account ? remove : undefined} />}>
      <Field label="Lender"><TextField icon={<Building2 size={17} />} placeholder="e.g. HDFC Bank" value={f.lender} onChange={e => set({ lender: e.target.value })} /></Field>
      <div className="form-grid">
        <Field label="Type"><Picker value={f.type} options={ACCOUNT_TYPES} onChange={v => set({ type: v })} title="Account type" /></Field>
        <Field label="Status"><Segmented value={f.status} options={[{ value: 'active', label: 'Active' }, { value: 'closed', label: 'Closed' }]} onChange={v => set({ status: v })} /></Field>
      </div>
      <div className="form-grid">
        <Field label="Account number, last 4" hint="only the last digits"><TextField icon={<Hash size={17} />} inputMode="numeric" maxLength={4} value={f.accountNo} onChange={e => set({ accountNo: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Field>
        <Field label="Ownership"><Picker value={f.ownership} options={['Individual', 'Joint', 'Guarantor']} onChange={v => set({ ownership: v })} title="Ownership" /></Field>
      </div>
      <div className="form-grid">
        <Field label="Opened"><TextField icon={<Calendar size={17} />} type="date" value={f.opened} onChange={e => set({ opened: e.target.value })} /></Field>
        {f.status === 'closed' ? <Field label="Closed"><TextField icon={<Calendar size={17} />} type="date" value={f.closed} onChange={e => set({ closed: e.target.value })} /></Field>
          : <Field label="Last payment"><TextField icon={<Calendar size={17} />} type="date" value={f.lastPayment} onChange={e => set({ lastPayment: e.target.value })} /></Field>}
      </div>
      <div className="form-grid">
        <Field label={isCard ? 'Credit limit' : 'Sanctioned amount'}><TextField icon={<IndianRupee size={17} />} type="number" inputMode="decimal" value={f.limit} onChange={e => set({ limit: e.target.value })} /></Field>
        <Field label="Current balance (outstanding)"><TextField icon={<IndianRupee size={17} />} type="number" inputMode="decimal" value={f.balance} onChange={e => set({ balance: e.target.value })} /></Field>
      </div>
      {!isCard && (
        <div className="form-grid">
          <Field label="EMI"><TextField icon={<IndianRupee size={17} />} type="number" inputMode="decimal" value={f.emi} onChange={e => set({ emi: e.target.value })} /></Field>
          <Field label="Interest % a year"><TextField icon={<Percent size={17} />} type="number" inputMode="decimal" value={f.rate} onChange={e => set({ rate: e.target.value })} /></Field>
          <Field label="Tenure (months)"><TextField icon={<Clock size={17} />} type="number" inputMode="numeric" value={f.tenure} onChange={e => set({ tenure: e.target.value })} /></Field>
        </div>
      )}
      <div className="form-grid">
        <Field label="Amount overdue"><TextField icon={<IndianRupee size={17} />} type="number" inputMode="decimal" placeholder="0" value={f.overdue} onChange={e => set({ overdue: e.target.value })} /></Field>
        <Field label="Highest balance"><TextField icon={<IndianRupee size={17} />} type="number" inputMode="decimal" value={f.highest} onChange={e => set({ highest: e.target.value })} /></Field>
      </div>
      <Field label="Payment history" hint="Pick a year, then tap a month to cycle: on time, 30, 60, 90 days late, none.">
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8 }}>
          {years.map(y => <button key={y} className={year === y ? 'chip active' : 'chip'} style={{ flexShrink: 0 }} onClick={() => setYear(y)}>{y}</button>)}
        </div>
        <Legend />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 4 }}>
          {MONTH_LETTERS.map((l, m) => {
            const v = history[ymKey(year, m)], future = new Date(year, m, 1) > new Date()
            return (
              <div key={m} onClick={future ? undefined : () => setMonth(m)} style={{ textAlign: 'center', cursor: future ? 'default' : 'pointer', opacity: future ? 0.3 : 1 }}>
                <div style={{ fontSize: 9, color: 'var(--txt3)' }}>{MONTH_NAMES[m]}</div>
                <div style={{ height: 26, borderRadius: 5, background: cellColor(v), color: '#fff', fontSize: 10, fontWeight: 700, lineHeight: '26px' }}>{v != null && v > 0 ? v : ''}</div>
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button className="btn-secondary" style={{ height: 30, fontSize: 11 }} onClick={() => fill(0)}>Mark {year} all on time</button>
          <button className="btn-ghost" style={{ height: 30, fontSize: 11 }} onClick={() => setHistory(h => { const out = { ...h }; for (const k of Object.keys(out)) if (k.startsWith(String(year))) delete out[k]; return out })}>Clear {year}</button>
        </div>
      </Field>
      <Field label="Notes"><TextField icon={<FileText size={17} />} placeholder="Optional" value={f.notes} onChange={e => set({ notes: e.target.value })} /></Field>
    </Sheet>
  )
}

function EnquirySheet({ report, enquiry, onClose }) {
  const { showNotification } = useStore()
  const [f, setF] = useState({ date: str(enquiry?.date) || today(), lender: str(enquiry?.lender), purpose: str(enquiry?.purpose), amount: str(enquiry?.amount) })
  const save = async () => {
    if (!f.lender.trim() || !f.date) { showNotification('Enter the date and the lender', 'error'); return }
    const rec = { id: enquiry?.id || `e${Date.now()}`, date: f.date, lender: f.lender.trim(), purpose: f.purpose.trim(), amount: num(f.amount) }
    const enquiries = enquiry ? report.enquiries.map(x => (x.id === enquiry.id ? rec : x)) : [...(report.enquiries || []), rec]
    await db.cibil.update(report.id, { enquiries })
    onClose()
  }
  const remove = async () => { await db.cibil.update(report.id, { enquiries: report.enquiries.filter(x => x.id !== enquiry.id) }); onClose() }
  return (
    <Sheet title={enquiry ? 'Edit enquiry' : 'Add an enquiry'} onClose={onClose} footer={<Buttons onClose={onClose} onSave={save} onDelete={enquiry ? remove : undefined} />}>
      <div className="form-grid">
        <Field label="Date"><TextField icon={<Calendar size={17} />} type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Lender"><TextField icon={<Building2 size={17} />} value={f.lender} onChange={e => setF({ ...f, lender: e.target.value })} /></Field>
      </div>
      <div className="form-grid">
        <Field label="For"><TextField icon={<FileText size={17} />} placeholder="e.g. Credit card" value={f.purpose} onChange={e => setF({ ...f, purpose: e.target.value })} /></Field>
        <Field label="Amount"><TextField icon={<IndianRupee size={17} />} type="number" inputMode="decimal" placeholder="optional" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></Field>
      </div>
    </Sheet>
  )
}

function PersonalSheet({ report, onClose }) {
  const p = report.personal || {}
  const [f, setF] = useState({ name: str(p.name), dob: str(p.dob), pan: str(p.pan), phone: str(p.phone), address: str(p.address), employer: str(p.employer) })
  const save = async () => { await db.cibil.update(report.id, { personal: { ...f, pan: f.pan.replace(/[^A-Za-z0-9]/g, '').slice(-4), phone: f.phone.replace(/\D/g, '').slice(-4) } }); onClose() }
  return (
    <Sheet title="Details on file" onClose={onClose} footer={<Buttons onClose={onClose} onSave={save} />}>
      <div style={{ fontSize: 12, color: 'var(--txt2)' }}>Keep this to what you want to check. Only the last 4 characters of the PAN and phone number are kept.</div>
      <Field label="Name"><TextField icon={<User size={17} />} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
      <div className="form-grid">
        <Field label="Date of birth"><TextField icon={<Calendar size={17} />} type="date" value={f.dob} onChange={e => setF({ ...f, dob: e.target.value })} /></Field>
        <Field label="Employment"><TextField icon={<FileText size={17} />} placeholder="e.g. Salaried" value={f.employer} onChange={e => setF({ ...f, employer: e.target.value })} /></Field>
      </div>
      <div className="form-grid">
        <Field label="PAN, last 4"><TextField icon={<Hash size={17} />} maxLength={4} value={f.pan} onChange={e => setF({ ...f, pan: e.target.value.toUpperCase().slice(0, 4) })} /></Field>
        <Field label="Phone, last 4"><TextField icon={<Hash size={17} />} inputMode="numeric" maxLength={4} value={f.phone} onChange={e => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Field>
      </div>
      <Field label="Address on the report"><TextField icon={<FileText size={17} />} value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></Field>
    </Sheet>
  )
}

// ───────────────────────────── page ─────────────────────────────

const Row = ({ k, v, color }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '3px 0', fontSize: 12 }}><span style={{ color: 'var(--txt2)' }}>{k}</span><span style={{ textAlign: 'right', color: color || 'var(--txt)' }}>{v}</span></div>
)

export default function Cibil() {
  const reports = useLiveQuery(() => db.cibil.toArray())
  const [sheet, setSheet] = useState(null) // { kind: 'report' | 'account' | 'enquiry' | 'personal', item? }
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState({})
  useBackHandler(sheet != null, () => setSheet(null))
  if (!reports) return <div style={{ padding: 20, color: 'var(--txt2)' }}>Loading...</div>

  const sorted = [...reports].sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const latest = sorted[sorted.length - 1]
  const close = () => setSheet(null)

  if (!latest) {
    return (
      <div className="screen active" style={{ overflowY: 'auto', paddingBottom: 150 }}>
        <SubHeader title="CIBIL report" sub="Score, accounts and payment history" />
        <div style={{ padding: '10px 16px 0' }}>
          <Card style={{ textAlign: 'center', padding: '28px 16px' }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>Track your CIBIL report</div>
            <div style={{ fontSize: 12.5, color: 'var(--txt2)', marginBottom: 14 }}>Add your score, then each account with its balance and payment history month by month, plus enquiries. It all stays on this phone.</div>
            <BtnPrimary onClick={() => setSheet({ kind: 'report' })}>Add your report</BtnPrimary>
          </Card>
        </div>
        {sheet?.kind === 'report' && <ReportSheet latest={null} onClose={close} />}
      </div>
    )
  }

  const accounts = latest.accounts || []
  const enquiries = [...(latest.enquiries || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const s = summarize(latest)
  const years = historyYears(accounts)
  const band = scoreBand(latest.score)
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null
  const delta = prev ? latest.score - prev.score : null
  const shown = accounts.filter(a => filter === 'all' || (filter === 'closed' ? a.status === 'closed' : a.status !== 'closed'))
  const tile = (label, value, color) => <div className="card-sm" style={{ padding: 10 }}><LabelCaps style={{ fontSize: 9 }}>{label}</LabelCaps><div className="mono-sm" style={{ fontSize: 15, color }}>{value}</div></div>
  const bar = (label, text, pct, color) => (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}><span style={{ color: 'var(--txt2)' }}>{label}</span><span>{text}</span></div>
      <div style={{ height: 6, borderRadius: 3, background: 'var(--border)', overflow: 'hidden', marginTop: 3 }}><div style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', background: color }} /></div>
    </div>
  )

  return (
    <div className="screen active" style={{ overflowY: 'auto', paddingBottom: 150 }}>
      <SubHeader title="CIBIL report" sub={`Report dated ${fmtD(latest.date)}`} />
      <div style={{ padding: '10px 16px 0' }}>
        <Card style={{ textAlign: 'center', marginBottom: 10 }}>
          <Gauge score={latest.score} />
          <div style={{ marginTop: 2 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: band.color }}>{band.label}</span>
            {delta != null && <span style={{ fontSize: 12, marginLeft: 8, color: delta >= 0 ? 'var(--mint-dim)' : 'var(--red-dim)' }}>{delta >= 0 ? '+' : '−'}{Math.abs(delta)} since {fmtD(prev.date)}</span>}
          </div>
          {sorted.length > 1 && <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '4px 14px', marginTop: 8, fontSize: 11, color: 'var(--txt2)' }}>{sorted.slice(-6).map(r => <span key={r.id}>{format(new Date(r.date + 'T12:00:00'), 'MMM yy')} <b style={{ color: 'var(--txt)' }}>{r.score}</b></span>)}</div>}
          <button className="btn-secondary" style={{ marginTop: 10, height: 34 }} onClick={() => setSheet({ kind: 'report' })}>New report or score</button>
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 6 }}>
          {tile('Active accounts', s.activeCount)}
          {tile('Total outstanding', formatINR(s.outstanding))}
          {tile('On-time payments', s.onTimePct == null ? '—' : `${s.onTimePct}%`, s.onTimePct != null && s.onTimePct < 90 ? 'var(--amber)' : 'var(--mint-dim)')}
          {tile('Enquiries, 6 months', s.enquiries6)}
        </div>
        {s.overdue > 0 && <div style={{ fontSize: 12, color: 'var(--red-dim)', margin: '4px 2px' }}>{formatINR(s.overdue)} is overdue across your accounts.</div>}

        <HistorySection accounts={accounts} years={years} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '14px 2px 8px' }}>
          <div className="label-caps">Accounts · {accounts.length}</div>
          <button className="btn-secondary" style={{ height: 28, fontSize: 11.5 }} onClick={() => setSheet({ kind: 'account' })}>+ Add</button>
        </div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          {[['all', `All ${accounts.length}`], ['active', `Active ${s.activeCount}`], ['closed', `Closed ${s.closedCount}`]].map(([k, l]) => <button key={k} className={filter === k ? 'chip active' : 'chip'} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
        {!shown.length && <Card style={{ fontSize: 12.5, color: 'var(--txt2)', marginBottom: 10 }}>No accounts here yet. Tap + Add to enter one from your report.</Card>}
        {shown.map(a => {
          const isOpen = !!open[a.id]
          const late = Object.values(a.history || {}).filter(v => v > 0).length
          const util = a.type === 'CreditCard' && a.limit > 0 ? Math.round((a.balance / a.limit) * 100) : null
          const accYears = years.filter(y => Object.keys(a.history || {}).some(k => k.startsWith(String(y))))
          return (
            <div key={a.id} style={{ background: 'var(--bg1)', border: '1px solid var(--border)', borderRadius: 12, padding: 12, marginBottom: 8 }}>
              <div onClick={() => setOpen({ ...open, [a.id]: !isOpen })} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{a.lender}{a.accountNo ? ` ••${a.accountNo}` : ''}</div>
                  <div style={{ fontSize: 11, color: 'var(--txt2)' }}>{typeLabel(a.type)} · <span style={{ color: a.status === 'closed' ? 'var(--txt3)' : late ? 'var(--amber)' : 'var(--mint-dim)' }}>{a.status === 'closed' ? 'Closed' : late ? `Active, ${late} late` : 'Active'}</span></div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mono-sm">{money(a.balance)}</div>
                  <div style={{ fontSize: 10, color: 'var(--txt2)' }}>{a.limit ? `of ${money(a.limit)} ${a.type === 'CreditCard' ? 'limit' : 'sanctioned'}` : 'outstanding'}</div>
                </div>
              </div>
              {isOpen && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <Row k="Ownership" v={a.ownership || '—'} />
                  <Row k="Opened" v={fmtD(a.opened)} />
                  {a.status === 'closed' && <Row k="Closed" v={fmtD(a.closed)} />}
                  {a.limit > 0 && <Row k={a.type === 'CreditCard' ? 'Credit limit' : 'Sanctioned'} v={money(a.limit)} />}
                  <Row k="Current balance" v={money(a.balance)} />
                  {util != null && <Row k="Utilisation" v={`${util}%`} color={util > 50 ? 'var(--amber)' : undefined} />}
                  {a.emi > 0 && <Row k="EMI" v={money(a.emi)} />}
                  {a.rate > 0 && <Row k="Interest rate" v={`${a.rate}% a year`} />}
                  {a.tenure > 0 && <Row k="Tenure" v={`${a.tenure} months`} />}
                  <Row k="Amount overdue" v={money(a.overdue)} color={a.overdue > 0 ? 'var(--red-dim)' : undefined} />
                  {a.highest > 0 && <Row k="Highest balance" v={money(a.highest)} />}
                  {a.lastPayment && <Row k="Last payment" v={fmtD(a.lastPayment)} />}
                  {a.notes && <Row k="Notes" v={a.notes} />}
                  <div style={{ fontSize: 11, color: 'var(--txt2)', margin: '10px 0 4px' }}>Payment history by year</div>
                  {accYears.length ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 34 }} /><MonthHeader /></div>
                      {accYears.map(y => <div key={y} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '3px 0' }}><span style={{ width: 34, fontSize: 11, color: 'var(--txt2)' }}>{y}</span><YearRow history={a.history} year={y} /></div>)}
                    </>
                  ) : <div style={{ fontSize: 12, color: 'var(--txt2)' }}>No history entered. Tap Edit to add it.</div>}
                  <button className="btn-secondary" style={{ width: '100%', height: 34, marginTop: 10 }} onClick={() => setSheet({ kind: 'account', item: a })}>Edit account</button>
                </div>
              )}
            </div>
          )
        })}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '14px 2px 8px' }}>
          <div className="label-caps">Enquiries · {s.enquiries12} in 12 months</div>
          <button className="btn-secondary" style={{ height: 28, fontSize: 11.5 }} onClick={() => setSheet({ kind: 'enquiry' })}>+ Add</button>
        </div>
        <Card style={{ marginBottom: 10 }}>
          {!enquiries.length && <div style={{ fontSize: 12.5, color: 'var(--txt2)' }}>No enquiries added.</div>}
          {enquiries.map(e => (
            <div key={e.id} onClick={() => setSheet({ kind: 'enquiry', item: e })} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', fontSize: 12, cursor: 'pointer', borderTop: '1px solid var(--border)' }}>
              <span>{fmtD(e.date)} · {e.lender}</span><span style={{ color: 'var(--txt2)', textAlign: 'right' }}>{[e.purpose, e.amount > 0 ? money(e.amount) : ''].filter(Boolean).join(' · ')}</span>
            </div>
          ))}
        </Card>

        <div className="label-caps" style={{ margin: '14px 2px 8px' }}>What affects your score</div>
        <Card style={{ marginBottom: 10 }}>
          {bar('Payment history', s.onTimePct == null ? 'no data' : `${s.onTimePct}% on time`, s.onTimePct || 0, s.onTimePct >= 95 ? 'var(--mint)' : s.onTimePct >= 85 ? 'var(--amber)' : 'var(--red)')}
          {bar('Credit utilisation', s.utilisation == null ? 'no cards' : `${s.utilisation}%`, s.utilisation == null ? 0 : s.utilisation, s.utilisation == null ? 'var(--border)' : s.utilisation <= 30 ? 'var(--mint)' : s.utilisation <= 50 ? 'var(--amber)' : 'var(--red)')}
          {bar('Credit age', ageText(s.ageMonths), ((s.ageMonths || 0) / 120) * 100, 'var(--mint)')}
          {bar('Credit mix', s.secured && s.unsecured ? 'Secured and unsecured' : accounts.length ? (s.secured ? 'Secured only' : 'Unsecured only') : 'none', (s.typeCount / 4) * 100, 'var(--mint)')}
          {bar('New enquiries', `${s.enquiries6} in 6 months`, 100 - s.enquiries6 * 20, s.enquiries6 <= 2 ? 'var(--mint)' : 'var(--amber)')}
        </Card>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '14px 2px 8px' }}>
          <div className="label-caps">Details on file</div>
          <button className="btn-secondary" style={{ height: 28, fontSize: 11.5 }} onClick={() => setSheet({ kind: 'personal' })}>Edit</button>
        </div>
        <Card style={{ marginBottom: 10 }}>
          {(() => {
            const p = latest.personal || {}
            const rows = [['Name', p.name], ['Date of birth', p.dob ? fmtD(p.dob) : ''], ['PAN', p.pan ? `•••••${p.pan}` : ''], ['Phone', p.phone ? `••••• ••${p.phone}` : ''], ['Address', p.address], ['Employment', p.employer]].filter(r => r[1])
            return rows.length ? rows.map(r => <Row key={r[0]} k={r[0]} v={r[1]} />) : <div style={{ fontSize: 12.5, color: 'var(--txt2)' }}>Nothing added. Tap Edit to note what your report shows.</div>
          })()}
        </Card>
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--txt3)', margin: '8px 0 4px' }}>Stays on this phone. Nothing is uploaded.</div>
      </div>

      {sheet?.kind === 'report' && <ReportSheet latest={latest} onClose={close} />}
      {sheet?.kind === 'account' && <AccountSheet report={latest} account={sheet.item} years={years} onClose={close} />}
      {sheet?.kind === 'enquiry' && <EnquirySheet report={latest} enquiry={sheet.item} onClose={close} />}
      {sheet?.kind === 'personal' && <PersonalSheet report={latest} onClose={close} />}
    </div>
  )
}
