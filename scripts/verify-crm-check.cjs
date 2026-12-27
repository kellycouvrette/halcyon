/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS loader compiles the existing TS handler without adding dependencies. */
// Runs the existing check without sending email. No credentials or contact data are printed.
require('@next/env').loadEnvConfig(process.cwd())
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const Module = require('node:module')
const original = Module._resolveFilename
Module._resolveFilename = function (id, ...args) {
  if (id === 'server-only') return require.resolve('./verify-crm-check.cjs')
  if (id.startsWith('@/')) id = path.join(process.cwd(), id.slice(2))
  return original.call(this, id, ...args)
}
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename)
async function main() {
  if (process.env.EMAIL_TEST_MODE !== 'true') throw new Error('Test mode required')
  const assert = require('node:assert/strict')
  const { POST } = require('../app/api/crm/run-daily-check/route.ts')
  const { adminPropertyRequest } = require('../lib/dashboard-properties.ts')
  const denied = await POST(new Request('http://localhost/api/crm/run-daily-check', { method: 'POST', headers: { 'x-run-manually': 'true' } }))
  assert.equal(denied.status, 401)
  async function run() {
    const response = await POST(new Request('http://localhost/api/crm/run-daily-check', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.CRON_SECRET}`, 'x-run-manually': 'true' },
    }))
    assert.equal(response.status, 200)
    return response.json()
  }
  const first = await run()
  const before = await adminPropertyRequest('email_drafts?select=id&order=id')
  const second = await run()
  assert.equal(second.duplicate, true)
  assert.deepEqual(await adminPropertyRequest('email_drafts?select=id&order=id'), before)
  const reminders = await adminPropertyRequest('crm_reminders?reminder_type=in.(holiday,review_request)&select=id,reminder_key,email_draft_id,source_milestone_id')
  const christmas = reminders.filter(row => row.reminder_key === `holiday:${first.runDate}`)
  if (first.runDate.endsWith('-12-25')) {
    assert.equal(christmas.length, 1)
    assert.ok(christmas[0].email_draft_id)
    const drafts = await adminPropertyRequest(`email_drafts?id=eq.${christmas[0].email_draft_id}&select=status,subject,recipients`)
    assert.equal(drafts.length, 1)
    assert.match(drafts[0].subject, /Christmas Day/)
    assert.equal(drafts[0].status, 'draft')
    assert.deepEqual(drafts[0].recipients, [process.env.EMAIL_TEST_RECIPIENT.trim().toLowerCase()])
  }
  const milestones = reminders.filter(row => row.source_milestone_id)
  for (const row of milestones) {
    assert.ok(row.email_draft_id)
    const requests = await adminPropertyRequest(`google_review_requests?request_key=eq.google-review-milestone:${row.source_milestone_id}&select=email_draft_id`)
    assert.equal(requests.length, 1)
    assert.equal(requests[0].email_draft_id, row.email_draft_id)
  }
  console.log({ first, second, christmasDrafts: christmas.length, linkedMilestones: milestones.length,
    unauthorizedStatus: denied.status, duplicateDraftsCreated: 0 })
  console.log('Verified reminder/draft links and test recipient; no email sent.')
}
main().catch(error => {
  console.error({ operation: error.operation || 'verification', status: error.status, code: error.code || 'UNEXPECTED_ERROR' })
  process.exitCode = 1
})
