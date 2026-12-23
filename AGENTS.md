# Vocdoni developer docs

Content of [vocdoni.io/developers/docs](https://vocdoni.io/en/developers/docs/). This repository holds markdown and its checks; the renderer is
[vocdoni/vocdoni.io](https://github.com/vocdoni/vocdoni.io).

- `docs/<locale>/<slug>.md`: one page per file. `en` is the reference. Frontmatter: `title`, `lead`, `group`, `order`, `seo`; optional `reference`, `skill`.
- `group` is `get_started`, `core_concepts` or `integrator_platform`.
- `seo` maps a locale to `{title, description}` in the English page. `en` is required, a missing locale falls back to it. Titles end in ` | Vocdoni`.
- Links: `/developers/docs[/<slug>][#anchor]` (the overview is `/developers/docs`), `#anchor`, `https:`, `http:`, `mailto:` or `{{TOKEN}}...`. No relative or
  locale-prefixed paths. Headings carry no `:name` or `{{TOKEN}}`, as the site gives them another anchor.
- `{{TOKEN}}` values, `:::steps`, `:::code-tabs` and admonitions are defined in vocdoni.io (`lib/docs/tokens.ts`, `lib/docs/pipeline.ts`).
- Every cURL example is tabbed with its TypeScript SDK equivalent, or followed by a note saying the SDK does not wrap that endpoint.
- `changelog/`: see [changelog/README.md](changelog/README.md). A PR that changes what an integrator sees adds an entry.
- Preview a change: `DOCS_DIR=../vocdoni-docs pnpm dev` in a vocdoni.io checkout.

## Which version a page describes

`main` deploys to the dev site. `releases/<env>.yaml` in vocdoni-infra pins the commit staging and production serve. Docs of a change that
is not released yet can merge: put `Requires: vocdoni/saas-backend#<n>` in the PR body, one line per PR, and no promotion will ship them without it.

Docs of an SDK change merge only after the SDK's `chore(release): version packages` PR, which publishes it to npm.

## Commits and pull requests

Conventional commits, lines up to 120 characters. `pnpm install && pnpm test` runs the checks, as CI does. It needs Node 22.18 or later, built
with type stripping (some distribution packages are not; the nodejs.org builds are).

## Requiring docs from another repository

`.github/workflows/require-docs.yml` is a reusable workflow that fails a PR changing the public API unless its body names its docs. The caller
runs on every PR, without a `paths` filter, because a required check that never reports blocks the merge:

```yaml
on:
  pull_request:
    types: [opened, edited, synchronize, reopened]

jobs:
  docs:
    permissions:
      contents: read
      pull-requests: read
    uses: vocdoni/vocdoni-docs/.github/workflows/require-docs.yml@<full commit sha>
    with:
      paths: '^api/'
```

- `paths`: regex of the public surface; Go test files never count.
- `changesets: true`: a changeset with a `minor` or `major` bump counts as public surface.
- `breaking_changelog: true`: the docs PR of a breaking PR (`!` in its title) must carry a changelog entry with `breaking: true`.

The PR body has one or more lines of its own, `Docs: vocdoni/vocdoni-docs#<n>` or `Docs: none, <reason>`. The docs PR may still be open. Lines inside
HTML comments do not count.
