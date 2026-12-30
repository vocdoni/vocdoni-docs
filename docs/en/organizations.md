---
title: Organizations
lead: An organization is the account that owns members, groups, processes and API keys. Almost every endpoint is scoped to an organization address.
group: core_concepts
order: 10
seo:
  en:
    title: "Organizations | Vocdoni"
    description: "Create and manage organizations with the Vocdoni API, including users, roles and organization settings."
  ca:
    title: "Organitzacions | Vocdoni"
    description: "Creeu i gestioneu organitzacions amb la Vocdoni API, incloent usuaris, rols i la configuració de l'organització."
  de:
    title: "Organisationen | Vocdoni"
    description: "Erstelle und verwalte Organisationen mit der Vocdoni API, inklusive Nutzer, Rollen und Organisationseinstellungen."
  el:
    title: "Οργανισμοί | Vocdoni"
    description: "Δημιουργήστε και διαχειριστείτε οργανισμούς με το Vocdoni API, συμπεριλαμβανομένων χρηστών, ρόλων και ρυθμίσεων οργανισμού."
  es:
    title: "Organizaciones | Vocdoni"
    description: "Crea y gestiona organizaciones con la API de Vocdoni, incluyendo usuarios, roles y ajustes de la organización."
  eu:
    title: "Erakundeak | Vocdoni"
    description: "Sortu eta kudeatu erakundeak Vocdoni APIarekin, erabiltzaileak, rola eta erakundearen ezarpenak barne."
  fr:
    title: "Organisations | Vocdoni"
    description: "Créez et gérez des organisations avec l'API Vocdoni, y compris les utilisateurs, les rôles et les paramètres d'organisation."
  hi:
    title: "संगठन | Vocdoni"
    description: "Vocdoni API से संगठन बनाएँ और मैनेज करें, जिसमें उपयोगकर्ता, रोल और संगठन की सेटिंग शामिल हैं।"
  it:
    title: "Organizzazioni | Vocdoni"
    description: "Crea e gestisci organizzazioni con la Vocdoni API, inclusi utenti, ruoli e impostazioni dell'organizzazione."
  pt:
    title: "Organizações | Vocdoni"
    description: "Crie e faça a gestão de organizações com a Vocdoni API, incluindo utilizadores, funções e definições da organização."
  pt-br:
    title: "Organizações | Vocdoni"
    description: "Crie e gerencie organizações com a API da Vocdoni, incluindo usuários, funções e configurações da organização."
---

> [!NOTE] Managing organizations for customers?
> If you're an integrator provisioning organizations on behalf of your customers, also see
> [Managed organizations](/developers/docs/managed-organizations) for creating, listing and deleting
> them with your integrator key. Everything on this page applies to those organizations too.

An **organization** is the tenant that owns members, groups, and processes. As an integrator you
don't operate one shared org - you create one **managed organization per customer** and run everything
inside it with your integrator key. This page covers what an organization is and how to read and
update it; creating and deleting managed organizations is covered in
[Managed organizations](/developers/docs/managed-organizations).

## Anatomy

| Field | Type | Description |
| --- | --- | --- |
| `address` | hex string | The organization's on-chain account. It identifies the org in every path and is the value you carry forward after creation. See [Identifiers](/developers/docs/api-conventions#identifiers). |
| `type` | string | A free-form classification, for example `association`, `company` or `cooperative`. |
| `meta` | object | A free-form metadata map - at minimum a `name`. Display values are [multilanguage strings](/developers/docs/api-conventions#multilanguage-strings). |
| `defaultLang` | string | Language of the emails and SMS sent on the organization's behalf, such as voter one-time codes. See [Notification language](#notification-language). |

## Creating an organization

Create an organization with a few descriptive fields. The response returns the full organization,
including the `address` you use to scope later requests. To provision an organization on behalf of a
customer, use the integrator flow in [Managed organizations](/developers/docs/managed-organizations).

> [!NOTE] Session-only
> Creating and updating an organization are not open to API keys - a `vsk_` key gets `403`. Call them
> with a logged-in user's session token (`POST /auth/login`, or `client.auth.login()` in the SDK, plus its [second step](/developers/docs/sessions-and-mfa#signing-in-with-a-second-factor) when the
> account has a second factor). As an
> integrator, provision customers with [managed organizations](/developers/docs/managed-organizations).

- **POST** `/organizations`

| Field | Type | Description |
| --- | --- | --- |
| `name` | multilang | Display name. Shorthand for `meta.name`: a plain string is stored as `{ "default": ... }`. |
| `type` | string | Organization category, for example association or company. |
| `size` | string | Approximate membership size band. |
| `country` | string | Country code for the organization. |
| `timezone` | string | Default timezone used for election scheduling. |
| `website` | string | Public website URL. |
| `defaultLang` | string | [Notification language](#notification-language). Defaults to `en`. |
| `integrator` | boolean | Makes the organization an [integrator](#the-integrator-relationship): it can create managed organizations and pays for their processes from its wallet. Defaults to `false`. |

:::code-tabs

```bash
# $SESSION: a user session token (POST /auth/login; with a second factor, its challenge returns no token) - an API key gets 403 here
curl -H "Authorization: Bearer $SESSION" -H "Content-Type: application/json" -X POST "$B/organizations" \
  -d '{
    "name": "Maple Street HOA",
    "type": "association",
    "size": "500",
    "country": "ES",
    "timezone": "Europe/Madrid",
    "website": "https://example.org"
  }'
```
```ts
// A client authenticated as a user (an API key gets 403 here). Assumes no second factor:
// with one, login returns an MFA challenge (`mfaRequired`) instead of a token.
const session = new VocdoniApiClient({ apiUrl: '{{API_BASE_URL}}' })
session.setAuthToken((await session.auth.login(email, password)).token)

const { address: org } = await session.organizations.create({
  name: 'Maple Street HOA',
  type: 'association',
  size: '500',
  country: 'ES',
  timezone: 'Europe/Madrid',
  website: 'https://example.org',
})
```
:::

## Reading an organization

:::code-tabs[read an organization]

```bash
curl "${auth[@]}" "$B/organizations/$ORG"
```
```ts
const info = await client.organizations.get(org)
const name = info.name?.default // a locale map, absent when the org has no name
```
```csharp
var info = await Get($"/organizations/{org}");
// a locale map, absent when the org has no name
var name = info.TryGetProperty("name", out var n) && n.TryGetProperty("default", out var d) ? d.GetString() : null;
```
```python
info = get(f"/organizations/{org}").json()
name = info.get("name", {}).get("default")  # a locale map, absent when the org has no name
```
:::

```jsonc
{ "address": "0x4a3b...", "type": "association", "name": { "default": "Maple Street HOA" },
  "meta": { "name": { "default": "Maple Street HOA" } } }
```

## Updating organization info

Update the descriptive metadata (name, type, and other `meta` fields). The on-chain identity - the
`address` - never changes. Like creation, this needs a user session token, not an API key.

:::code-tabs

```bash
curl -H "Authorization: Bearer $SESSION" -H "Content-Type: application/json" -X PUT "$B/organizations/$ORG" \
  -d '{"type":"association","defaultLang":"es","meta":{"name":"Maple Street HOA","city":"Springfield"}}'
```
```ts
await session.organizations.update(org, { // the user-session client from above
  type: 'association',
  defaultLang: 'es',
  meta: { name: 'Maple Street HOA', city: 'Springfield' },
} as Parameters<typeof session.organizations.update>[1]) // defaultLang is not in the SDK types yet
```
:::

## Notification language

Every organization has a `defaultLang`: the language of the emails and SMS sent on its behalf, such
as the one-time codes voters receive and member import reports. It defaults to `en` at creation; set
another one on create or update (sending it empty on update leaves it unchanged, it cannot be
cleared). Codes are trimmed and lowercased on input, so `PT-BR` is stored as `pt-br`. An unsupported
value is a `400`. `GET /organizations/languages` lists the supported languages and the fallback
default, and needs no authentication.

- **GET** `/organizations/languages`

```bash
curl "$B/organizations/languages"
```

```jsonc
{ "languages": ["ca", "de", "el", "en", "es", "eu", "fr", "it", "pt", "pt-br"], "default": "en" }
```

> [!NOTE] Not in the SDK yet
> `@vocdoni/api-client` does not wrap this endpoint yet, and its organization types do not carry
> `defaultLang`: pass it on create or update with a cast, as the client sends the body through as is.

On the **public** endpoints, where the caller is the person being notified - a voter requesting a
one-time code, for example - a supported `?lang=` query parameter wins over `defaultLang`, so the
code arrives in the language of the voting UI. The SDK sends it for you when the client is created
with a `lang` option. On authenticated endpoints, `defaultLang` always wins.

## The integrator relationship

Your **integrator organization** is the parent account; each managed organization is an isolated
tenant beneath it, with its own address, members, groups, and processes. Customers never need a
Vocdoni account - your integrator key acts as the admin of every org it creates. An organization is an
integrator when it was created with `integrator: true`. It cannot own processes itself (creating or
publishing one there answers `403`, error code `40174`): run every election in a managed organization.

- To **provision** a managed org, see [Managed organizations](/developers/docs/managed-organizations).
- To add people to it, see [Members and groups](/developers/docs/members-and-groups).
- For pricing, the wallet that pays for every managed org, and the limits every organization has, see
  [Billing and limits](/developers/docs/quotas-and-subscriptions).
