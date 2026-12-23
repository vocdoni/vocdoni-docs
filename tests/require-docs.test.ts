import { load } from 'js-yaml'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { it } from 'node:test'

import { ROOT } from './lib.ts'

const workflow = load(readFileSync(path.join(ROOT, '.github/workflows/require-docs.yml'), 'utf8')) as any
const AsyncFunction = (async () => {}).constructor as any
const script = new AsyncFunction('github', 'context', 'core', workflow.jobs.line.steps[0].with.script)

/** `content` is the file at the PR's head; without it GitHub answers 404. */
type File = { filename: string; status?: string; previous_filename?: string; content?: string; encoding?: string }
type Pull = {
  title?: string
  body?: string | null
  login?: string
  state?: string
  merged_at?: string | null
  files?: File[]
  error?: number
}

const SAAS = { PATHS: '^(api/|csp/handlers/|errors/|docs/swagger\\.yaml$)', CHANGESETS: 'false', BREAKING_CHANGELOG: 'true' }
const SDK = { PATHS: '', CHANGESETS: 'true', BREAKING_CHANGELOG: 'false' }
const API: File[] = [{ filename: 'api/routes.go', status: 'modified' }]
const DOCS_3 = 'Docs: vocdoni/vocdoni-docs#3'

/** The failure message, or null when the check passes. `docs` are the vocdoni-docs PRs that exist. */
async function run(env: Record<string, string>, pr: Pull | null, docs: Record<number, Pull> = {}): Promise<string | null> {
  Object.assign(process.env, env)
  const find = (repo: string, n: number): Pull | null | undefined => (repo === 'vocdoni-docs' ? docs[n] : pr)
  const github = {
    paginate: async (_: unknown, ref: any) => find(ref.repo, ref.pull_number)?.files ?? [],
    rest: {
      pulls: {
        listFiles: () => {},
        get: async (ref: any) => {
          const found = find(ref.repo, ref.pull_number)
          if (!found || found.error) throw Object.assign(new Error('API error'), { status: found?.error ?? 404 })
          const data = { title: 'feat: x', body: null, state: 'open', merged_at: null, ...found }
          const user = { login: found.login ?? 'someone', type: found.login?.endsWith('[bot]') ? 'Bot' : 'User' }
          return { data: { ...data, user, head: { sha: `head-${ref.pull_number}` } } }
        },
      },
      repos: {
        getContent: async (ref: any) => {
          const n = Number(/^head-(\d+)$/.exec(ref.ref)?.[1])
          const pull = find(ref.repo, n)
          const file = pull?.files?.find((f) => f.filename === ref.path)
          if (ref.owner !== 'vocdoni' || file?.content === undefined) throw Object.assign(new Error('API error'), { status: 404 })
          const content = Buffer.from(file.content).toString('base64')
          return { data: { type: 'file', encoding: file.encoding ?? 'base64', content } }
        },
      },
    },
  }
  let failed: string | null = null
  const core = { info: () => {}, setFailed: (message: string) => void (failed = message) }
  const context = { repo: { owner: 'vocdoni', repo: 'saas-backend' }, payload: pr ? { pull_request: { number: 1 } } : {} }
  await script(github, context, core)
  return failed
}

const withBody = (body: string) => run(SAAS, { files: API, body }, { 3: {} })

it('passes PRs outside the public surface', async () => {
  assert.equal(await run(SAAS, { files: [{ filename: 'db/mongo.go' }] }), null)
  assert.equal(await run(SAAS, { files: [{ filename: 'api/routes_test.go' }] }), null)
})

it('counts a rename out of the public surface', async () => {
  const files = [{ filename: 'internal/routes.go', previous_filename: 'api/routes.go', status: 'renamed' }]
  assert.match((await run(SAAS, { files }))!, /no Docs: line/)
})

it('passes events without a pull request', async () => {
  assert.equal(await run(SAAS, null), null)
})

it('exempts only the known bots', async () => {
  for (const login of ['dependabot[bot]', 'renovate[bot]', 'github-actions[bot]']) {
    assert.equal(await run(SAAS, { files: API, login }), null, login)
  }
  assert.match((await run(SAAS, { files: API, login: 'some-agent[bot]' }))!, /no Docs: line/)
})

it('fails without a valid line, and says what is accepted', async () => {
  assert.match((await run(SAAS, { files: API }))!, /no Docs: line.*Several lines are allowed/)
  for (const line of ['Docs: #12', 'Docs: none', 'Docs: none,', 'Docs: none, <reason>', 'Docs: see `x` and `y`']) {
    assert.match((await withBody(line))!, /No valid Docs: line.*"none" needs a reason/, line)
  }
})

it('accepts a reason, and an open or merged docs PR', async () => {
  assert.equal(await withBody('x\r\n- Docs: none, internal field\r\n'), null)
  assert.equal(await withBody(DOCS_3), null)
  assert.equal(await withBody('docs: vocdoni/vocdoni-docs#3'), null)
  const merged = { state: 'closed', merged_at: '2026-12-01T00:00:00Z' }
  assert.equal(await run(SAAS, { files: API, body: DOCS_3 }, { 3: merged }), null)
})

it('ignores an invalid line next to a valid one', async () => {
  assert.equal(await withBody(`Docs: in the README\n${DOCS_3}`), null)
})

it('ignores HTML comments, closed or not', async () => {
  assert.match((await withBody(`<!--\n${DOCS_3}\n-->`))!, /no Docs: line/)
  assert.match((await withBody(`text <!-- \n${DOCS_3}`))!, /no Docs: line/)
  assert.equal(await withBody(`<!-- a -->\n${DOCS_3}\n<!-- b -->`), null)
})

it('strips backticks only around the whole line or the whole value', async () => {
  assert.equal(await withBody(`\`${DOCS_3}\``), null)
  assert.equal(await withBody('* Docs: `vocdoni/vocdoni-docs#3`'), null)
  assert.match((await withBody('Docs: vocdoni/`vocdoni-docs`#3'))!, /No valid/)
  assert.match((await withBody('Docs: `vocdoni/vocdoni-docs#3'))!, /No valid/)
})

it('rejects a docs PR that does not exist or was closed unmerged', async () => {
  assert.match((await run(SAAS, { files: API, body: 'Docs: vocdoni/vocdoni-docs#9' }))!, /not a pull request/)
  assert.match((await run(SAAS, { files: API, body: DOCS_3 }, { 3: { state: 'closed' } }))!, /without merging/)
})

it('rethrows an API error that is not a 404', async () => {
  await assert.rejects(run(SAAS, { files: API, body: DOCS_3 }, { 3: { error: 502 } }), { status: 502 })
})

const breakingPr = { title: 'feat(api)!: x', files: [{ filename: 'db/x.go' }], body: DOCS_3 }
const entry = (more: Partial<File> = {}): Pull => ({
  files: [
    { filename: 'changelog/unreleased/x.md', status: 'added', content: '---\ntitle: X\nbreaking: true\n---\n\nText\n', ...more },
  ],
})

it('asks a breaking PR for a changelog entry marked breaking', async () => {
  assert.match((await run(SAAS, breakingPr, { 3: {} }))!, /breaking: true/)
  assert.equal(await run(SAAS, breakingPr, { 3: entry() }), null)
  assert.match((await run(SAAS, { ...breakingPr, title: 'Feat(API)!: x' }, { 3: {} }))!, /breaking: true/)
  assert.equal(await run(SAAS, { ...breakingPr, body: 'Docs: none, never released' }), null)
})

it('reads breaking in the frontmatter only', async () => {
  const content = '---\ntitle: X\n---\n\nbreaking: true\n'
  assert.match((await run(SAAS, breakingPr, { 3: entry({ content }) }))!, /breaking: true/)
})

it('takes an entry from unreleased/ or a version folder, never an index or a removed file', async () => {
  for (const filename of ['changelog/v4.1.0/x.md', 'changelog/2026-12-23/x.md']) {
    assert.equal(await run(SAAS, breakingPr, { 3: entry({ filename }) }), null, filename)
  }
  for (const filename of ['changelog/v4.1.0/index.md', 'changelog/other/x.md', 'docs/en/x.md']) {
    assert.match((await run(SAAS, breakingPr, { 3: entry({ filename }) }))!, /breaking: true/, filename)
  }
  for (const status of ['modified', 'renamed']) {
    assert.equal(await run(SAAS, breakingPr, { 3: entry({ status }) }), null, status)
  }
  assert.match((await run(SAAS, breakingPr, { 3: entry({ status: 'removed' }) }))!, /breaking: true/)
})

it('reads the entry of a merged docs PR at its head', async () => {
  const merged: Pull = { ...entry(), state: 'closed', merged_at: '2026-12-01T00:00:00Z' }
  assert.equal(await run(SAAS, breakingPr, { 3: merged }), null)
})

const changeset = (content?: string, more: Partial<File> = {}): Pull => ({
  files: [{ filename: '.changeset/a.md', status: 'added', content, ...more }],
})
const bump = (line: string) => changeset(`---\n'@vocdoni/api-client': patch\n${line}\n---\n\nText\n`)

it('reads the bump of a changeset', async () => {
  for (const line of ["'@vocdoni/api-types': minor", '"@vocdoni/api-types": "major"', 'pkg: minor # new field']) {
    assert.match((await run(SDK, bump(line)))!, /no Docs: line/, line)
  }
  assert.equal(await run(SDK, bump('pkg: patch # not minor')), null)
  assert.equal(await run(SDK, changeset('---\npkg: patch\n---\n\nother: minor\n')), null)
  assert.match((await run(SDK, changeset('---\npkg: minor\n---\n', { status: 'modified' })))!, /no Docs: line/)
  assert.equal(await run(SDK, changeset(undefined, { status: 'removed' })), null)
})

it('fails when GitHub cannot return a changeset', async () => {
  await assert.rejects(run(SDK, changeset()), /GitHub cannot return \.changeset\/a\.md/)
  await assert.rejects(run(SDK, changeset('', { encoding: 'none' })), /GitHub cannot return/)
})
