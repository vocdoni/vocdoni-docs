---
title: List the members who voted in a process
---

`GET /processes/{processId}/voters` returns a page of the members who voted, latest first, with their status per question. An API
key needs both `voting:write` and `members:write`. Read [Listing the voters](/developers/docs/casting-votes#listing-the-voters).
