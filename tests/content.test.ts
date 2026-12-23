import Slugger from 'github-slugger'
import { toString } from 'mdast-util-to-string'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { visit } from 'unist-util-visit'

import { parser, read, ROOT } from './lib.ts'

const DOCS = path.join(ROOT, 'docs')
const CHANGELOG = path.join(ROOT, 'changelog')
const GROUPS = ['get_started', 'core_concepts', 'integrator_platform']
// The locales vocdoni.io serves (its locales/index.ts).
const LOCALES = ['en', 'ca', 'de', 'el', 'es', 'eu', 'fr', 'hi', 'it', 'pt', 'pt-br']
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const FOLDER = /^(?:v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|\d{4}-\d{2}-\d{2})$/
// vocdoni.io generates this page from changelog/.
const GENERATED = 'changelog'
const DOCS_LINK = /^\/developers\/docs(?:\/([a-z0-9-]+))?(?:#(.+))?$/
const EXTERNAL_LINK = /^(?:https?:\/\/|mailto:|\{\{[A-Z0-9_]+\}\})/
const SITE_DOCS_URL = /^https?:\/\/(?:www\.)?vocdoni\.io\/(?:[^?#]*\/)?developers\/docs(?![\w-])/i
const ACCEPTED_LINKS =
  'Accepted links: /developers/docs[/<slug>][#anchor], #anchor (docs pages only), https:, http:, mailto:, {{TOKEN}}...'

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

/** The file names in a folder that may only hold regular .md files: the site ignores anything else. */
function markdownIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).map((entry) => {
    const id = path.relative(ROOT, path.join(dir, entry.name))
    assert.ok(entry.isFile() && entry.name.endsWith('.md'), `${id}: not a regular .md file`)
    return entry.name
  })
}

const pages = readdirSync(DOCS).flatMap((locale) =>
  markdownIn(path.join(DOCS, locale)).map((name) => ({
    locale,
    slug: name.replace(/\.md$/, ''),
    id: `docs/${locale}/${name}`,
    ...read(path.join(DOCS, locale, name)),
  }))
)
type Page = (typeof pages)[number]

// The ids vocdoni.io's rehype-slug gives the headings of a page.
const anchorsOf = (body: string): Set<string> => {
  const slugger = new Slugger()
  const ids = new Set<string>()
  visit(parser.parse(body), 'heading', (node) => void ids.add(slugger.slug(toString(node))))
  return ids
}
const anchors = new Map(pages.map((page) => [`${page.locale}/${page.slug}`, anchorsOf(page.body)]))

function linksIn(body: string): string[] {
  const links: string[] = []
  visit(parser.parse(body), (node) => {
    if (node.type === 'link' || node.type === 'definition') links.push(node.url)
  })
  return links
}

/** What is wrong with a link, or null. Without a `page` it is a changelog entry's. */
function linkProblem(href: string, page?: Page): string | null {
  if (SITE_DOCS_URL.test(href)) return 'link to the docs as /developers/docs/<slug>, without the domain'
  if (EXTERNAL_LINK.test(href)) return null
  if (page && href.startsWith('#')) return anchorsOf(page.body).has(href.slice(1)) ? null : 'no such heading'

  const match = DOCS_LINK.exec(href)
  if (!match) return 'not an accepted form'
  const [, slug, anchor] = match
  if (slug === 'overview') return 'the overview is served at /developers/docs'
  if (slug === GENERATED) return null
  const target = slug ?? 'overview'
  const ids = anchors.get(`${page?.locale ?? 'en'}/${target}`) ?? anchors.get(`en/${target}`)
  if (!ids) return 'no such page'
  return anchor === undefined || ids.has(anchor) ? null : 'no such heading'
}

function checkLinks(id: string, links: string[], page?: Page): void {
  const broken = links.flatMap((href) => {
    const problem = linkProblem(href, page)
    return problem ? [`${id}: ${href}: ${problem}`] : []
  })
  assert.ok(broken.length === 0, [...broken, ACCEPTED_LINKS].join('\n'))
}

describe('docs pages', () => {
  it('are docs/<locale>/<slug>.md in a served locale, each with an English page', () => {
    for (const page of pages) {
      assert.ok(LOCALES.includes(page.locale) && SLUG.test(page.slug), page.id)
      assert.ok(anchors.has(`en/${page.slug}`), `${page.id}: no English page`)
      assert.notEqual(page.slug, GENERATED, `${page.id}: the changelog page is generated from changelog/`)
    }
  })

  it('have a title and a lead, and in English a group, an order and seo', () => {
    for (const { id, locale, data } of pages) {
      assert.ok(isText(data.title) && isText(data.lead), `${id}: title and lead are required`)
      if (locale !== 'en') {
        assert.equal(data.seo, undefined, `${id}: seo goes in the English page, for every locale`)
        continue
      }
      assert.ok(GROUPS.includes(data.group), `${id}: group must be one of ${GROUPS.join(', ')}`)
      assert.equal(typeof data.order, 'number', `${id}: order must be a number`)
      assert.ok(data.seo?.en, `${id}: seo.en is required`)
      for (const [key, value] of Object.entries<any>(data.seo)) {
        assert.ok(LOCALES.includes(key), `${id}: seo.${key} is not a served locale`)
        assert.ok(isText(value?.title) && isText(value?.description), `${id}: seo.${key} needs title and description`)
        assert.ok(value.title.endsWith(' | Vocdoni'), `${id}: seo.${key}.title must end in " | Vocdoni"`)
      }
    }
  })

  // The site drops a malformed reference without an error.
  it('have a title in reference, and a title and href in each of its items', () => {
    for (const { id, data } of pages) {
      if (data.reference === undefined) continue
      assert.ok(isText(data.reference?.title), `${id}: reference needs a title`)
      assert.ok(Array.isArray(data.reference.items), `${id}: reference needs items`)
      for (const item of data.reference.items) {
        assert.ok(isText(item?.title) && isText(item?.href), `${id}: every reference item needs title and href`)
      }
    }
  })

  it('have headings with the same anchor here and on the site', () => {
    for (const { id, body } of pages) {
      visit(parser.parse(body), 'heading', (heading) => {
        const text = toString(heading)
        const problem = `${id}: "${text}": the site gives a heading with :name or {{TOKEN}} another anchor`
        assert.ok(!/\{\{.*\}\}/.test(text), problem)
        visit(heading, 'textDirective', () => assert.fail(problem))
      })
    }
  })

  it('link only to pages and headings that exist, in an accepted form', () => {
    for (const page of pages) {
      const cards = (page.data.reference?.items ?? []).map((item: { href: string }) => item.href)
      checkLinks(page.id, [...cards, ...linksIn(page.body)], page)
    }
  })
})

describe('changelog', () => {
  const folders = readdirSync(CHANGELOG, { withFileTypes: true }).filter((entry) => entry.isDirectory())

  it('has only unreleased/ and version folders', () => {
    for (const { name } of folders) assert.ok(name === 'unreleased' || FOLDER.test(name), `changelog/${name}`)
  })

  it('dates every version', () => {
    for (const { name } of folders) {
      if (name === 'unreleased') continue
      const index = path.join(CHANGELOG, name, 'index.md')
      assert.ok(existsSync(index), `changelog/${name}/index.md is missing`)
      const { date } = read(index).data
      // YAML turns 2026-02-30 into March 2, so the day read must also be the day written.
      const day = date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null
      const valid = day !== null && new RegExp(`^date: +${day}\\b`, 'm').test(readFileSync(index, 'utf8'))
      assert.ok(valid, `changelog/${name}/index.md: date must be a valid YYYY-MM-DD, unquoted`)
      if (DAY.test(name)) assert.equal(day, name, `changelog/${name}/index.md: date must be the folder's`)
    }
  })

  it('has a title and a text in every entry, and breaking only as a boolean', () => {
    for (const { name } of folders) {
      for (const file of markdownIn(path.join(CHANGELOG, name))) {
        const id = `changelog/${name}/${file}`
        assert.ok(SLUG.test(file.replace(/\.md$/, '')), `${id}: not <slug>.md`)
        if (file === 'index.md') {
          assert.notEqual(name, 'unreleased', `${id}: only version folders have an index`)
          continue
        }
        const { data, body } = read(path.join(CHANGELOG, name, file))
        assert.ok(isText(data.title) && isText(body), `${id}: needs a title and a text`)
        assert.ok(['undefined', 'boolean'].includes(typeof data.breaking), `${id}: breaking must be true or false`)
        visit(parser.parse(body), 'heading', ({ depth }) => {
          assert.ok(depth >= 4, `${id}: use #### or deeper, the page owns the levels above`)
        })
        checkLinks(id, linksIn(body))
      }
    }
  })
})
