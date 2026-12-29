---
title: API keys
lead: API keys let your backend authenticate without a password. Each key belongs to an organization, carries a set of scopes and an optional expiry, and can be revoked at any time.
group: integrator_platform
order: 20
seo:
  en:
    title: "API keys | Vocdoni"
    description: "Create, list and revoke scoped API keys for the Vocdoni API, and follow best practices for storing and rotating secrets."
  ca:
    title: "Claus d'API | Vocdoni"
    description: "Creeu, llisteu i revoqueu claus d'API amb abast per a la Vocdoni API, i seguiu les bones pràctiques per emmagatzemar i rotar secrets."
  de:
    title: "API-Schlüssel | Vocdoni"
    description: "Erstelle, liste und widerrufe bereichsbezogene API-Schlüssel für die Vocdoni API und halte bewährte Methoden zum Speichern und Rotieren von Secrets ein."
  el:
    title: "Κλειδιά API | Vocdoni"
    description: "Δημιουργήστε, εμφανίστε και ανακαλέστε API κλειδιά με περιορισμένο πεδίο για το Vocdoni API και ακολουθήστε βέλτιστες πρακτικές για την αποθήκευση και την περιοδική εναλλαγή των μυστικών."
  es:
    title: "Claves de API | Vocdoni"
    description: "Crea, lista y revoca claves de API con alcance para la API de Vocdoni, y sigue las buenas prácticas para guardar y rotar secretos."
  eu:
    title: "API-gakoak | Vocdoni"
    description: "Sortu, zerrendatu eta baliogabetu esparruko API-gakoak Vocdoni APIarentzat, eta jarraitu sekretuak gordetzeko eta biratzeko jardunbide egokiei."
  fr:
    title: "Clés d'API | Vocdoni"
    description: "Créez, listez et révoquez des clés d'API à portée pour l'API Vocdoni, et suivez les bonnes pratiques pour stocker et faire tourner les secrets."
  hi:
    title: "API कीज़ | Vocdoni"
    description: "Vocdoni API के लिए सीमित दायरे वाली API कीज़ बनाएँ, देखें और रद्द करें, और सीक्रेट्स को सहेजने व बदलने के बेहतर तरीके अपनाएँ।"
  it:
    title: "Chiavi API | Vocdoni"
    description: "Crea, elenca e revoca chiavi API con ambito per la Vocdoni API e segui le migliori pratiche per salvare e ruotare i segreti."
  pt:
    title: "Chaves de API | Vocdoni"
    description: "Crie, liste e revogue chaves de API com âmbito para a Vocdoni API e siga as melhores práticas para guardar e rotacionar segredos."
  pt-br:
    title: "Chaves de API | Vocdoni"
    description: "Crie, liste e revogue chaves de API com escopo para a Vocdoni API, e siga as melhores práticas para armazenar e rotacionar segredos."
---

An **API key** authenticates your backend without a password. The key *is* your integrator identity:
the server resolves your integrator organization from it, which is why the integrator endpoints take no
address in the path. Each key carries a set of **scopes** and an optional expiry, and can be revoked at
any time.

Create your keys in the API Dashboard of the environment you call (see
[environments](/developers/docs/api-conventions#environments)); API keys can only be created
under integrator organizations. The full secret is shown only once, at creation - store it in your
secret manager immediately. Afterwards only the key metadata (id, prefix, scopes and timestamps) is
available.

## Using a key

Send the key as a bearer token on every request, exactly like a session token - the same header for
every call in this documentation. The plaintext secret is prefixed `vsk_`; the prefix (e.g. `vsk_ab12`)
is safe to log for identification, the full secret is not.

:::code-tabs

```bash
# GET /integrator needs the quota:read scope
curl "{{API_BASE_URL}}/integrator" \
  -H "Authorization: Bearer vsk_your_api_key"
```
```ts
import { VocdoniApiClient } from '@vocdoni/api-client'

// The SDK sends the key as the bearer token on every request.
const client = new VocdoniApiClient({ apiUrl: '{{API_BASE_URL}}', authToken: 'vsk_your_api_key' })
const { enabled, usage } = await client.organizations.getIntegratorInfo() // needs quota:read
```
:::

A key works only on endpoints its scopes allow, and only on the organization that owns it and the
organizations that one manages.

## Scopes

A key only works on an endpoint if it carries the right scope. Scopes are deny-by-default, so mint keys
with exactly what the integration needs.

| Scope | Grants |
| --- | --- |
| `managed:write` | Create and delete managed organizations (`POST` / `DELETE /integrator/organizations`) and set their spend caps (`PUT /integrator/organizations/{orgAddress}`). |
| `managed:read` | List managed organizations (`GET /integrator/organizations`). |
| `quota:read` | Read your integrator status and usage (`GET /integrator`) and your organization's wallet (`GET /organizations/{addr}/wallet`), and download its top-up invoices (`GET /organizations/{addr}/wallet/history/{entryId}/invoice`). |
| `members:write` | Manage members, groups and labels inside a managed org (`/organizations/{addr}/members`, `/groups` and `/labels`), the members summary and preview (`/members/summary`, `/members/preview`) included. |
| `voting:write` | Author, price and publish processes, read them, validate a census (`POST /processes/census/validation`), buy census room and buy the signed certificate after publishing (`/processes`). Also list a managed org's censuses (`GET /organizations/{addr}/censuses`). |

The election lifecycle inside a managed org is split across `members:write` (members and groups) and
`voting:write` (processes and their censuses), so an integration that runs a vote end to end
needs **both**, in addition to the `managed:*` scopes it uses to provision the org. An admin user
logging in with email/password carries these implicitly; an API key must be granted each one
explicitly.

Relaying votes needs no scope and no key: `POST /vote` and `POST /votes` are public, and the envelope
carries the voter's own credential - see [Casting votes](/developers/docs/casting-votes).

> [!TIP] Least privilege
> Grant the minimum scopes a workload needs, use a separate key per environment (each environment needs
> its own account), set an expiry where you can, and rotate keys periodically. Revoke immediately any key
> that may be compromised. The available scopes are shown in the API Dashboard during key creation.

## Managing keys

Review and revoke keys in the API Dashboard of the environment you call (see
[environments](/developers/docs/api-conventions#environments)). The same operations are
available programmatically for multi-tenant provisioning. They are **session-only**: an API key cannot
manage keys, so authenticate as an admin user (`POST /auth/login`, plus its
[second step](/developers/docs/sessions-and-mfa#signing-in-with-a-second-factor) when the account has a second factor) and send that session token instead
of a `vsk_` key. Creating or deleting a key needs a session that authenticated in the last 10 minutes
(see [step-up](/developers/docs/sessions-and-mfa#step-up)).

- **GET** `/integrator/organizations/{address}/apikeys`
- **DELETE** `/integrator/organizations/{address}/apikeys/{keyID}`

:::code-tabs

```bash
# $SESSION: an admin session token (POST /auth/login; with a second factor, its challenge returns no token)
curl -H "Authorization: Bearer $SESSION" "$B/integrator/organizations/$ORG/apikeys"                  # list
curl -H "Authorization: Bearer $SESSION" -X DELETE "$B/integrator/organizations/$ORG/apikeys/$KEYID" # revoke
```
```ts
// A client authenticated with an admin's session token, not an API key. Assumes no second factor:
// with one, login returns an MFA challenge (`mfaRequired`) instead of a token.
const admin = new VocdoniApiClient({ apiUrl: '{{API_BASE_URL}}' })
admin.setAuthToken((await admin.auth.login(email, password)).token)

const keys = await admin.organizations.listApiKeys(org) // list
await admin.organizations.revokeApiKey(org, keyId)      // revoke
```
:::

Listing returns only metadata (id, prefix, scopes, timestamps) - never the secret.

## Authentication failure modes

| Status | Meaning | Fix |
| --- | --- | --- |
| `401 Unauthorized` | Missing or invalid key. | Check the `Authorization` header and key value. |
| `403` insufficient scope | The key lacks the endpoint's scope. | Re-mint with the needed scope (`managed:write` / `managed:read` / `quota:read` / `members:write` / `voting:write`). |
| `403` not an integrator | The resolved organization isn't an integrator. | Use a key minted under your integrator organization. |
