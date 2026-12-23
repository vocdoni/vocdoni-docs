import { load } from 'js-yaml'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import remarkDirective from 'remark-directive'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'

export const ROOT = path.resolve(import.meta.dirname, '..')

// The syntax plugins of vocdoni.io's lib/docs/pipeline.ts (its other remark plugins only transform the tree),
// so fences, headings, tables and directives read the same way.
export const parser = unified().use(remarkParse).use(remarkGfm).use(remarkDirective)

type Doc = { data: Record<string, any>; body: string }

/** Splits a markdown source into its frontmatter and body; `name` goes in the errors. */
export function frontmatter(source: string, name: string): Doc {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(source.replace(/\r\n/g, '\n'))
  assert.ok(match, `${name}: no frontmatter`)
  return { data: (load(match[1], { filename: name }) ?? {}) as Doc['data'], body: match[2] }
}

export const read = (file: string): Doc => frontmatter(readFileSync(file, 'utf8'), path.relative(ROOT, file))
