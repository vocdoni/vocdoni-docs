---
title: Accounts can have a second factor
---

A user with an authenticator app or a passkey gets an MFA challenge from `POST /auth/login` instead of a session, sensitive
changes can answer 40194 until the session steps up, and organizations can require MFA from their members. API keys are not
affected. Read [Sessions and multi-factor authentication](/developers/docs/sessions-and-mfa).
