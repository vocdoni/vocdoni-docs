---
title: Sessions and multi-factor authentication
lead: How an admin session signs in when the account has a second factor, which changes need a recent authentication, and what an organization that requires MFA means for its members. API keys are not affected.
group: integrator_platform
order: 25
seo:
  en:
    title: "Sessions and multi-factor authentication | Vocdoni"
    description: "Sign in to the Vocdoni API with a second factor, step up a session before sensitive changes, and handle organizations that require MFA."
---

Users can protect their account with a second factor: an authenticator app (TOTP), one or more passkeys,
and a set of single-use recovery codes. They enroll and manage them from the Account page of the
dashboard. This page covers what changes for a client that signs in as a user.

> [!NOTE] API keys are exempt
> A request authenticated with an [API key](/developers/docs/api-keys) never gets a second-factor
> challenge, a step-up error or an organization MFA block. A backend that only uses `vsk_` keys needs no
> change. Creating or deleting a key from a session does need a recent authentication (see
> [step-up](#step-up)).

## Signing in with a second factor

`POST /auth/login` (and `POST /oauth/exchange` for Google sign-in) answers `200` with a session token as
before when the account has no second factor. When it has one, the same `200` carries a challenge
instead of a token:

```json
{
  "mfaRequired": true,
  "mfaToken": "q3Vt...",
  "methods": ["otp", "passkey", "recovery"],
  "expiresAt": "2026-12-23T10:05:00Z"
}
```

Check `mfaRequired` before reading `token`. Redeem the challenge within 5 minutes with one of the listed
methods. It is single use, and it dies after 5 wrong attempts or when the password changes.

```bash
curl -X POST "{{API_BASE_URL}}/auth/mfa/verify" \
  -H "Content-Type: application/json" \
  -d '{"mfaToken": "q3Vt...", "method": "otp", "code": "123456"}'
```

`@vocdoni/api-client` does not wrap this endpoint yet - call it with any HTTP client.

`method` is `otp` for a 6-digit authenticator code or `recovery` for a recovery code. The response is a
normal session (`token`, `expirity`), plus `recoveryCodesLeft` when a recovery code was spent. For a
passkey, get the WebAuthn options from `POST /auth/mfa/passkey/options` with the `mfaToken`, run the
browser ceremony, and send the assertion to `POST /auth/mfa/passkey/verify`. A passkey can also sign in
on its own, without a password: `POST /auth/passkey/options`, then `POST /auth/passkey/login`.

> [!NOTE] Passkeys work only on the Vocdoni app
> Passkeys are bound to the Vocdoni app's domain (its WebAuthn RP ID). On any other origin the browser
> rejects the ceremony with a `SecurityError`, for the second step, the passwordless sign-in and the step-up
> alike. A client on its own domain offers `otp` or `recovery` instead.

## Session lifetime

A session lasts at most 30 days after its last interactive authentication (a sign-in or a step-up).
`POST /auth/refresh` renews the token within that limit, but `expirity` does not reflect it: a token can stop
working before its `expirity`. Past the limit, every endpoint that needs a session, `GET /users/me` included,
answers `401` with code `40195` while the token itself is still valid; a token past its own `expirity` answers
`401` with code `40001`. Either way, sign in again.

## Step-up

Security-sensitive changes need a session that authenticated in the last 10 minutes, with its second
factor if the user has one. Otherwise they answer `401` with code `40194`. These are: adding or removing
a second factor, regenerating recovery codes, changing the email or password, setting a first password,
linking or unlinking Google, creating or deleting an API key, and changing an organization's MFA
requirement.

Refresh the current session with `POST /auth/stepup` (`{"method": "otp", "code": "123456"}`, or
`recovery`), or with a passkey through `POST /auth/stepup/passkey/options` and
`POST /auth/stepup/passkey/verify`. Both answer with a new session (`token`, `expirity`): replace the
stored token with it before retrying, as the old one still answers `40194`. A user without a second factor
steps up by signing in again.

Adding or removing a factor, changing the email or password, or setting a first password ends the user's other sessions: only the
client that made the change gets a replacement token, and the others answer `401` with code `40001`.

## Organizations that require MFA

An admin can require a second factor from every member with `PUT /organizations/{address}/mfa`
(`{"required": true}`); the admin's own session must be fresh and verified with a second factor. From then
on, a member session without a verified second factor gets `403` on the routes that need a session and
have the organization's address in the path (public ones such as `GET /organizations/{address}` still answer), on integrator routes and when creating a sub-organization:

- `40196`: the user has no second factor yet; they must enroll one, then sign in again, as enrolling ends
  their other sessions (`401`, `40001` on the old token).
- `40197`: the user has one but this session did not verify it; step up or sign in again with it.

Elsewhere a blocked member is treated as a non-member: `POST /processes` and `GET /jobs?orgAddress=` answer
`401` with code `40001`, and a draft on `GET /processes/{id}` answers `404`.

`GET /users/me` and `GET /auth/addresses` still list every organization, and mark the blocked ones
(`mfaBlocked`: `enroll` or `stepup`). A member cannot remove their last factor while one of their
organizations requires MFA (`409`, `40201`).

## Error codes

| Code | HTTP | Meaning |
| --- | --- | --- |
| `40168` | 401 | Challenge or ceremony unknown, used or expired: start again. |
| `40169` | 429 | Too many attempts; retry after the `Retry-After` delay. |
| `40186` | 401 | Wrong verification code. |
| `40192` | 403 | The method is not available for this account, or no usable factor is left (ask support). |
| `40193` | 401 | Passkey verification failed. |
| `40194` | 401 | The change needs a recent authentication: step up. |
| `40195` | 401 | Session older than 30 days: sign in again. |
| `40196` | 403 | The organization requires MFA and the user has no second factor. |
| `40197` | 403 | The organization requires MFA and this session did not verify it. |
| `40201` | 409 | The last factor cannot be removed while an organization requires MFA. |
| `50306` | 503 | Second factors are not configured on this server. |
