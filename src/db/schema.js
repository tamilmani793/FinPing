import Dexie from 'dexie'

export const db = new Dexie('FinTrackIndia')

db.version(1).stores({
  transactions: '++id, date, type, merchant, category, paymentMode, bank, cardId, parsedBy, createdAt, *tags',
  creditCards: '++id, name, bank, cardLast4, network, rewardMode',
  creditCardTransactions: '++id, cardId, date, merchant, category, capStatus, isBilled, statementMonth, createdAt',
  creditCardStatements: '++id, cardId, statementDate, dueDate, isPaid',
  debts: '++id, name, type, lender, status',
  debtRepayments: '++id, debtId, date, source',
  investments: '++id, name, type, source',
  smsLog: '++id, receivedAt, parseStatus, parsedEntityType',
  budgets: '++id, category, month, year',
  tags: '++id, name'
})

// v2: wipe all previously seeded demo data
db.version(2).stores({}).upgrade(async tx => {
  for (const t of tx.db.tables) await t.clear()
})

// v3: index smsLog.key so each SMS is only processed once
db.version(3).stores({
  smsLog: '++id, receivedAt, parseStatus, parsedEntityType, key'
})

// v4: SMS import rules changed (bank accounts were being treated as credit cards).
// Drop SMS-imported data so the next sync re-imports it correctly.
db.version(4).stores({}).upgrade(async tx => {
  await tx.table('transactions').clear()
  await tx.table('smsLog').clear()
  await tx.table('creditCards').filter(c => String(c.name).includes('••')).delete()
  try { localStorage.removeItem('finping_last_sms_sync') } catch (e) {}
})

// v5: card SMS parsing was fixed (card digits, spend/credit direction, merchant, limits).
// Drop auto-imported data (manual entries are kept) so the next sync re-imports it correctly.
db.version(5).stores({}).upgrade(async tx => {
  await tx.table('transactions').filter(t => t.parsedBy === 'auto').delete()
  await tx.table('smsLog').clear()
  await tx.table('creditCards').filter(c => String(c.name).includes('••')).delete()
  try { localStorage.removeItem('finping_last_sms_sync') } catch (e) {}
})

// v6: insurance policies (term, LIC savings plans, health, vehicle...) whose premiums count as a monthly outgo.
db.version(6).stores({
  policies: '++id, insurer, type, status',
})

// v7: transactions you deleted, so a bank statement import does not bring them back
db.version(7).stores({
  deletedTxns: '++id, stmtKey',
})

// v8: salary tracking (employers, CTC changes, monthly payslips)
db.version(8).stores({
  salaryJobs: '++id, employer',
  salaryRevisions: '++id, jobId, date',
  salaryRecords: '++id, jobId, month, txnId',
})

// v9: salary documents (offer letter, payslips, Form 16...) kept on this phone
db.version(9).stores({
  salaryDocs: '++id, jobId, month, kind',
})

// v10: rewards reconciliation - the MCC dictionary, each card's reward rules, and the rewards the bank says it credited per cycle
db.version(10).stores({
  mcc_master: 'code, category',
  card_reward_rules: '++id, cardId',
  reward_statements: '++id, cardId, cycleKey',
})

// v11: advisory - the money-leak lessons you chose to keep (kept until you delete them)
db.version(11).stores({
  advisory_notes: '++id, key, savedAt',
})

// v12: provident fund - the contribution split (percentages), the interest rate of each financial year, and figures read from EPF passbooks
db.version(12).stores({
  pf_settings: '++id',
  pf_rates: 'fy',
  pf_statements: '++id, kind, month, fy',
})

// v13: bills - electricity, mobile, broadband, gas and other regular bills, and what you log against each (units, amounts, cylinder dates)
db.version(13).stores({
  bills: '++id, kind, status',
  bill_entries: '++id, billId, date',
})

// v14: yearly costs you add yourself (vehicle service, property tax...) for the monthly set-aside list
db.version(14).stores({
  sinking_items: '++id',
})

// v15: goals (emergency fund, down payment, retirement corpus...) and the assets each one draws on
db.version(15).stores({
  goals: '++id',
})

// v16: chit funds - each chit with its month-by-month money paid in and pot received
db.version(16).stores({
  chits: '++id',
})

// v17: CIBIL reports - each report holds its score, accounts (with month-by-month payment history), enquiries and details
db.version(17).stores({
  cibil: '++id, date',
})
