---
title: API conventions
lead: Rules that hold across the whole SaaS API - the base URL and auth header, how identifiers work, the async job pattern, pagination, errors, and how multilanguage text is encoded.
group: core_concepts
order: 5
seo:
  en:
    title: "API conventions | Vocdoni"
    description: "Rules that hold across the whole SaaS API - the base URL and auth header, how identifiers work, the async job pattern, pagination, errors, and how multilanguage text is encoded."
---

## Base URL and authentication

All endpoints share one base URL. Authenticated endpoints expect an `Authorization` header carrying your scoped API key as a bearer token. Create the key in the API Dashboard of the environment you call (see [environments](#environments)); it is prefixed `vsk_` and grants only the [scopes](/developers/docs/api-keys) you select.

### Environments

The SaaS API runs in two independent environments. Accounts, organizations and API keys exist in only one of them, so you sign up separately on each dashboard, and a key from one will not authenticate against the other. The examples in these docs call {{EXAMPLES_ENVIRONMENT}} (`{{API_BASE_URL}}`). The docs version selector switches them: the Production version shows production URLs and the TRY version shows TRY ones.

| Environment | API base URL | Dashboard (sign up here) | Use it for |
| --- | --- | --- | --- |
| TRY | `{{STAGING_API_BASE_URL}}` | [TRY dashboard]({{STAGING_DASHBOARD_URL}}) | Wiring up and testing your integration. Treat its data as disposable. |
| Production | `{{PRODUCTION_API_BASE_URL}}` | [Production dashboard]({{PRODUCTION_DASHBOARD_URL}}) | Live elections. |

:::code-tabs

```bash
# Authenticated request (GET /integrator needs the quota:read scope)
curl {{API_BASE_URL}}/integrator \
  -H "Authorization: Bearer vsk_your_api_key"
```
```ts
// Authenticated request with the TypeScript SDK
import { VocdoniApiClient } from '@vocdoni/api-client'

const client = new VocdoniApiClient({ apiUrl: '{{API_BASE_URL}}', authToken: 'vsk_your_api_key' })
const { enabled, usage } = await client.organizations.getIntegratorInfo()
```
:::

> [!TIP] Start on TRY
> While the API is in alpha, build against TRY first and switch to production once your flow is stable.

The [OpenAPI specification]({{SWAGGER_URL}}) is the full contract. Two routes the service also answers
are operational and integrators can ignore them: `GET /metrics` (monitoring, behind an operator-only
token) and `POST /notifications/sms/status` (the SMS provider's delivery callback).

### Optional authentication

Some public reads return **more** fields when the caller is a manager/admin of the owning organization
(or a `voting:write` API key acting as one). This is not a separate endpoint and not a `401`: everyone
gets the same `200`, the manager-only fields are simply **absent** for anyone else. An anonymous client
cannot tell from the response that it is missing anything.

The fields gated this way today:

- **`eligibleMemberIds`** on each question of a [process](/developers/docs/voting-processes#reading-a-process) - who may vote.
- **`memos`** on an [open-value](/developers/docs/voting-types#open-value-choices) question's [results](/developers/docs/results#voter-memos) - the free-text voter memos.

So treat an absent field as "not authorized, not applicable, or simply not present yet", never as proof
it does not exist. Send your key when you need the manager view.

## Identifiers

- **Addresses and ids are hex strings** - for example `0x1234...` for an organization address.
- **A process and its questions have different ids, do not mix them.** A `processId` identifies a process (a draft until published) and addresses it everywhere server-side. Each question's `upstreamId` is the 64-hex on-chain election id, assigned at publish; voters need it to sign a ballot, but you never address the process by it.

## Asynchronous operations

Some operations take longer than a single request should wait - process publishing and status changes, relaying a vote, and bulk member imports sent with `?async=true`. These return a `{ "jobId": "..." }` body (`202 Accepted`, or `200` for a member import). Poll the job until it finishes, then read the outcome from `result`. See [Jobs](/developers/docs/jobs) for the full model.

## Pagination

List endpoints accept `page` and `limit` query parameters and wrap results with a pagination object. Some lists also accept a search term or a type filter.

| Field | Type | Description |
| --- | --- | --- |
| `currentPage` | integer | The page you requested. |
| `previousPage` | integer | The previous page, when there is one. |
| `nextPage` | integer | The next page, when there is one. |
| `lastPage` | integer | The final page available. |
| `totalItems` | integer | Total items across all pages. |

## Errors

Errors return a consistent shape with an application code and a message, sent with the matching HTTP status. Use the response status for control flow and `code` for precise handling.

```json
{
  "code": 40001,
  "error": "invalid census id"
}
```

Some errors add a `data` object with details, such as the quote of a `402`. Billing answers `402`,
`403`, `409` and `422` with their own codes, listed in
[Billing errors](/developers/docs/quotas-and-subscriptions#billing-errors). A `503` with error code
`50302` or `50303` means the server is busy or another change for the same organization holds its
lock: nothing was written, so retry after the `Retry-After` header's delay.

### Scheduled maintenance

When a maintenance window is configured, every response carries `X-Maintenance-Window: <from>/<until>` (RFC 3339) until it ends. `GET /info` also returns `maintenance: { "from": "...", "until": "..." }` while the window is pending, so your integration can detect it before it starts.

Inside the window every write (`POST`, `PUT`, `DELETE`) answers `503` with error code `50304` and a `Retry-After` header (in seconds) pointing past the window end. Both `X-Maintenance-Window` and `Retry-After` are CORS-exposed.

```json
{
  "code": 50304,
  "error": "the service is under scheduled maintenance, please try again later"
}
```

Reads pass through. A small set of writes stay reachable during the window: login and token refresh, read-only POSTs (process check, vote verification, vote weight and sign-info, census validation), the support ticket, and the SMS delivery status callback (it writes nothing). OAuth sign-in stays available too: `POST /oauth/{provider}/start` and `POST /oauth/exchange` answer normally for an account already linked, while an exchange that would sign up, link or upgrade an account answers `50304`. The Stripe webhook is blocked; Stripe retries it once the window ends.

In TypeScript, `@vocdoni/api-client` (2.12.0 on) reads the header for you. A `VocdoniApiError` carries the window its response announced as `maintenance` (`{ from, until }`, both `Date` objects), next to `retryAfterMs`, and `parseMaintenanceWindow(value)` parses a raw `X-Maintenance-Window` value. Compare `err.code` with `ApiErrorCode.Maintenance` (`50304`) to recognize a refused write. `client.jobs.waitFor()` reads the window on every poll: when it starts before the deadline, the deadline moves to `timeoutMs` past the window end, because queued chain work waits for the window to end. `InfoResponse.maintenance` is typed from `@vocdoni/api-types` 2.11.0.

## Identify your client

Send `X-Vocdoni-Client: <name>/<version>` to tell us which client and version is calling, for example `my-integration/1.4.0`. It is
optional, and we use it only to see which versions are in use and to announce deprecations. It never changes how a request is handled.

The name takes lowercase letters, digits and hyphens, up to 40 characters. The version is a full [semantic version](https://semver.org),
each number up to 9 digits. The whole value takes up to 80 characters. An invalid value is ignored. Browsers can send it too: CORS allows it.

In TypeScript, `@vocdoni/api-client` (2.14.0 on) sends `api-client/<version>` for you. In a browser or a Cloudflare Worker, only requests with
`Authorization` or a JSON body carry it, so public reads need no extra preflight. If a proxy of yours refuses unknown headers, pass
`clientHeader: false` to the `VocdoniApiClient` constructor.

## Deprecations

When a route is going away, its responses carry these headers, whether or not you identify your client. So do the responses to a version of
a Vocdoni client, such as `@vocdoni/api-client`, that is going away. They are readable from a browser.

| Header | Example | Meaning |
| --- | --- | --- |
| `Deprecation` | `@1798761600` | Deprecated from this Unix time, which may be in the future ([RFC 9745](https://www.rfc-editor.org/rfc/rfc9745)) |
| `Sunset` | `Wed, 30 Jun 2027 23:59:59 GMT` | May stop working after this date ([RFC 8594](https://www.rfc-editor.org/rfc/rfc8594)) |
| `Link` | `<https://...>; rel="deprecation"` | What to change |

Log a warning when a response carries `Deprecation`, so you hear about it before the sunset date.

`@vocdoni/api-client` (2.14.0 on) does it for you, with one `console.warn` per link and client. To send it to your own logs instead, pass
`onDeprecation: ({ since, sunset, link }) => { ... }` to the `VocdoniApiClient` constructor. All three fields are optional; `since` and
`sunset` are `Date` objects.

## Multilanguage strings

Every human-readable metadata string - election titles and descriptions, question titles, choice titles, and other display text - is a **multilanguage string**, not a plain string. It is an object keyed by [ISO 639-1](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes) language code, plus a special `default` key used as the fallback when the reader's language is missing.

```jsonc
"title": {
  "default": "Board election 2026",
  "en": "Board election 2026",
  "es": "Elección de la junta 2026",
  "ca": "Elecció de la junta 2026"
}
```

Provide at least `default`; add per-language keys to localize. A client renders the key that matches the voter's language and falls back to `default` when it is absent, so a single election can present its ballot in many languages without duplicating the process.

> [!NOTE] Where this comes from
> Multilanguage strings are a protocol-level type: every metadata string in the Vocdoni [entity and process metadata](https://github.com/vocdoni/dvote-protobuf/blob/master/src/metadata/entity.proto) is a locale-aware `map<language, text>`. The SaaS API exposes the same shape, which is why the snippets in these docs wrap titles in `{ "default": ... }`.
