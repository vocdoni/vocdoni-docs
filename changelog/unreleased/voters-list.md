---
title: List the members who signed a ballot in a process
---

`GET /processes/{processId}/voters` returns a page of the members the CSP signed a ballot for, latest first, whether or not the vote
reached the chain, with their status per question. An API key needs both `voting:write` and `members:write`. Read
[Listing the voters](/developers/docs/casting-votes#listing-the-voters).
