/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS verification script. */
// In-memory fault injection; never connects to Supabase or Resend.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const vm = require('node:vm')
function load(file, dependencies) {
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  vm.runInNewContext(source, {
    exports, require: id => {
      if (id === 'server-only') return {}
      if (!(id in dependencies)) throw Error(`Unexpected dependency: ${id}`)
      return dependencies[id]
    },
    process: { env: { EMAIL_TEST_MODE: 'true', EMAIL_TEST_RECIPIENT: 'synthetic@example.test' } },
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : ['2026-12-25T18:00:00Z'])) } static now() { return Date.parse('2026-12-25T18:00:00Z') } },
    URL, console,
  })
  return exports
}
async function main() {
  const db = { crm_daily_runs: [{id:'run',run_date:'2026-12-25',status:'failed'}], crm_reminders: [], email_drafts: [], google_review_requests: [],
    contacts: [{id:'contact',first_name:'Synthetic',last_name:'Fixture',birthday:null,home_purchase_anniversary:null,next_follow_up_at:null,email:'synthetic@example.test'}],
    property_events: [], contact_milestones: [{id:'milestone',contact_id:'contact',milestone_type:'buyer_closing',milestone_date:'2026-12-18',review_request_eligible:true}] }
  let failCompletion = true
  let failLinkType = null
  async function propertyRequest(path, init = {}) {
    const [table, query] = path.split('?')
    const params = new URLSearchParams(query)
    const rows = db[table]
    const matches = row => [...params].every(([key, value]) => {
      if (value.startsWith('eq.')) return String(row[key]) === value.slice(3)
      if (value === 'is.null') return row[key] == null
      return true
    })
    const body = init.body && JSON.parse(init.body)
    if (init.method === 'POST') {
      const batch = Array.isArray(body) ? body : [body]
      const keys = batch.map(row => Object.keys(row).sort().join(','))
      assert.equal(new Set(keys).size, 1, 'Bulk JSON column sets must match')
      const inserted = []
      for (const row of batch) {
        const column = params.get('on_conflict')
        assert.ok(column, 'Retry inserts must specify their unique conflict key')
        if (rows.some(existing => existing[column] === row[column])) continue
        const record = {id:`${table}-${rows.length}`,status:'pending',...row}
        rows.push(record)
        inserted.push(record)
      }
      return inserted
    }
    if (init.method === 'PATCH') {
      if (table === 'crm_daily_runs' && body.status === 'succeeded' && failCompletion) {
        failCompletion = false
        throw Error('Synthetic failure after reminder insertion')
      }
      if (table === 'crm_reminders' && body.email_draft_id && rows.some(row => matches(row) && row.reminder_type === failLinkType)) {
        failLinkType = null
        throw Error('Synthetic failure after draft insertion')
      }
      rows.filter(matches).forEach(row => Object.assign(row, body))
      return []
    }
    return rows.filter(matches)
  }
  const dependencies = { './dashboard-properties': {adminPropertyRequest: propertyRequest}, './supabase-server': {SupabaseDatabaseError: class extends Error {}} }
  const daily = load('lib/crm-daily-check.ts', dependencies)
  await assert.rejects(daily.runCrmDailyCheck())
  assert.equal(db.crm_daily_runs[0].status, 'failed')
  await daily.runCrmDailyCheck()
  assert.equal(db.crm_reminders.length, 2)
  assert.equal(db.crm_daily_runs[0].status, 'succeeded')
  const campaigns = load('lib/email-campaign-templates.ts', {
    ...dependencies,
    './resend-email': {eligibleRecipients: async recipients => recipients},
    './google-review': {reviewRequestCampaign: () => ({subject:'Synthetic review',body_html:'<p>Synthetic review link</p>'})},
  })
  failLinkType = 'holiday'
  await assert.rejects(campaigns.createDraftsForPendingReminders())
  assert.equal(db.email_drafts.length, 1)
  db.email_drafts[0].subject = 'Human edited Christmas greeting'
  failLinkType = 'review_request'
  await assert.rejects(campaigns.createDraftsForPendingReminders())
  assert.equal(db.email_drafts.length, 2)
  await campaigns.createDraftsForPendingReminders()
  await campaigns.createDraftsForPendingReminders()
  assert.equal(db.email_drafts.length, 2)
  assert.equal(db.email_drafts[0].subject, 'Human edited Christmas greeting')
  assert.equal(db.google_review_requests.length, 1)
  assert.ok(db.crm_reminders.every(row => row.email_draft_id))
  assert.equal(db.google_review_requests[0].email_draft_id, db.crm_reminders[1].email_draft_id)
  console.log('PASS: mixed Christmas/milestone batch, failed-run retry, interrupted holiday/review links, preserved edits, duplicate prevention.')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
