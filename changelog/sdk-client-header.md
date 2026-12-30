---
title: The SDK names its version and warns about deprecations
---

`@vocdoni/api-client` 2.14.0 sends `X-Vocdoni-Client` and writes a `console.warn` when the API announces a deprecation. The options
`clientHeader` and `onDeprecation` change that. Read [API conventions](/developers/docs/api-conventions#identify-your-client).
