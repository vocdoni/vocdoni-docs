---
title: The participants lookup refuses processes whose voters are private
breaking: true
---

`GET /processes/{processId}/participants` now answers `403` (error code `40049`) for an anonymous census, and `409` (error code
`40915`) while a process with a `secretUntilTheEnd` question has not ended. Read
[When the voters stay private](/developers/docs/casting-votes#when-the-voters-stay-private).
