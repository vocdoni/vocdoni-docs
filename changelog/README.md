# Changelog

What an integrator sees change in the Vocdoni API and its SDK. vocdoni.io renders these files as one page.

Add one file per change, `changelog/<slug>.md`, in the docs PR that documents it. A change of the SDK names the package version.

```markdown
---
title: Blank votes have their own choice
breaking: true
---

`abstentions` is replaced by `blankVotes` in the results. Read [Results](/developers/docs/results).
```

`breaking` is optional and defaults to `false`. Use `####` or deeper for headings. Links to the docs use the internal form,
`/developers/docs/<slug>#<anchor>`; an entry has no `#anchor` links of its own.

Files stay where they are. An entry belongs to the first version of this repository, a `vX.Y.Z` tag in the history
of the published commit, that contains it: correct its text at any time, but do not rename it once tagged, or it counts as new. The page shows the tag's date and the API version its message names, not the tag.
vocdoni-infra creates the tag when a promotion of this repository merges; nobody tags by hand.
