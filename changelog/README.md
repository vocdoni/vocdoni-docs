# API changelog

What an integrator sees change in the Vocdoni API. vocdoni.io renders the version folders as one page and leaves out `unreleased/`.

Add one file per change, `unreleased/<slug>.md`, in the docs PR that documents it. Create `unreleased/` if it is missing.

```markdown
---
title: Blank votes have their own choice
breaking: true
---

`abstentions` is replaced by `blankVotes` in the results. Read [Results](/developers/docs/results).
```

`breaking` is optional and defaults to `false`. Use `####` or deeper for headings. Links to the docs use the internal form,
`/developers/docs/<slug>#<anchor>`; an entry has no `#anchor` links of its own.

The promotion of saas-backend to staging moves `unreleased/` to `<version>/` and writes its date in `<version>/index.md`. While saas-backend has no version
tag the folder is the date. A hotfix that skips staging adds its folder by hand, `index.md` (`date: YYYY-MM-DD`) included.
