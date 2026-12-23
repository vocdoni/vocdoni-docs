---
title: Overview
lead: The Vocdoni API lets you add secure, anonymous and end-to-end verifiable voting to your own product. This section explains how the pieces fit together and where to go next.
group: get_started
order: 0
reference:
  title: Where to go next
  columns: 3
  items:
    - title: Quickstart
      description: Run a full election in a few API calls.
      href: /developers/docs/quickstart
      icon: rocket
    - title: API keys
      description: Authenticate with a scoped API key.
      href: /developers/docs/api-keys
      icon: key
    - title: Organizations
      description: Create the account that owns elections.
      href: /developers/docs/organizations
      icon: boxes
    - title: Census
      description: Decide who can vote and how.
      href: /developers/docs/census
      icon: users
    - title: Voting processes
      description: Configure ballots and run elections.
      href: /developers/docs/voting-processes
      icon: vote
    - title: Results
      description: Read verifiable tallies.
      href: /developers/docs/results
      icon: list-checks
seo:
  en:
    title: "Developer docs overview | Vocdoni"
    description: "Understand how the Vocdoni API fits together: organizations, censuses, voting processes, results and jobs, and how to integrate verifiable voting."
  ca:
    title: "Panoràmica de la documentació per a desenvolupadors | Vocdoni"
    description: "Descobriu com encaixa la Vocdoni API: organitzacions, censos, processos de votació, resultats i feines, i com integrar una votació verificable."
  de:
    title: "Überblick Entwicklerdokumentation | Vocdoni"
    description: "Verstehe, wie die Vocdoni API zusammenpasst: Organisationen, Teilnehmerlisten, Abstimmungsprozesse, Ergebnisse und Jobs, und wie du eine verifizierbare Abstimmung integrierst."
  el:
    title: "Επισκόπηση για προγραμματιστές | Vocdoni"
    description: "Κατανοήστε πώς συνδέονται μεταξύ τους το Vocdoni API: οργανισμοί, μητρώα, διαδικασίες ψηφοφορίας, αποτελέσματα και εργασίες, και πώς να ενσωματώσετε επαληθεύσιμη ψηφοφορία."
  es:
    title: "Resumen de la documentación para desarrolladores | Vocdoni"
    description: "Descubre cómo encaja la API de Vocdoni: organizaciones, censos, procesos de votación, resultados y jobs, y cómo integrarla para unas votaciones verificables."
  eu:
    title: "Garatzeko dokumentazioaren ikuspegi orokorra | Vocdoni"
    description: "Uler ezazu nola lotzen den Vocdoni APIa: erakundeak, erroldak, boto-ematearen prozesuak, emaitzak eta lanak, eta nola integratu egiaztagarriak diren boto-emateak."
  fr:
    title: "Aperçu de la documentation développeur | Vocdoni"
    description: "Comprenez comment l’API Vocdoni s’assemble: organisations, listes électorales, processus de vote, résultats et jobs, et comment intégrer un vote vérifiable."
  hi:
    title: "डेवलपर दस्तावेज़ का परिचय | Vocdoni"
    description: "समझें कि Vocdoni API के हिस्से आपस में कैसे जुड़ते हैं: संगठन, मतदाता सूचियाँ, मतदान प्रक्रियाएँ, परिणाम और जॉब्स, और सत्यापन योग्य मतदान को कैसे जोड़ा जाए।"
  it:
    title: "Panoramica per sviluppatori | Vocdoni"
    description: "Capisci come si incastra la Vocdoni API: organizzazioni, censimenti, processi di voto, risultati e job, e come integrare un voto verificabile."
  pt:
    title: "Visão geral da documentação para dev | Vocdoni"
    description: "Perceba como a Vocdoni API funciona em conjunto: organizações, listas de participantes, processos de votação, resultados e tarefas, e como integrar a votação verificável."
  pt-br:
    title: "Visão geral da documentação para desenvolvedores | Vocdoni"
    description: "Entenda como a API da Vocdoni se encaixa: organizações, listas de participantes, processos de votação, resultados e jobs, e como integrar uma votação verificável."
---

> [!WARNING] Alpha
> The Vocdoni API is in **alpha**. Endpoints, fields and responses may still change between versions. Build against it for evaluation and early integration, and check the [OpenAPI specification]({{SWAGGER_URL}}) for the current contract.

## Who this is for

These docs are written for **integrators**: developers who add voting to their own software. The
SaaS API is shaped for a multi-tenant model - you provision one **managed organization per customer**
and run everything inside it with your integrator key, so your customers never need a Vocdoni account.
Every example is shown in **bash + curl**, with **.NET (C#)** and **Python** variants.

## How the API fits together

Most integrations follow the same path. Each step maps to a small group of endpoints documented here.

- **Organization** - the tenant that owns members, groups, processes and API keys. Everything is
  scoped to an organization address; as an integrator you create one managed org per customer.
- **Members and groups** - the people in an organization, and named subsets of them. Import them once,
  then reuse them across many elections.
- **Census** - who can vote and *how* they authenticate. It is declared inline in a process, not built
  and published separately.
- **Process** - one authoring call that carries shared settings, an inline census, and one or more
  questions; each question becomes its own on-chain election. Create it as a draft, then publish.
- **Results** - live or final tallies, one per question, that anyone can verify against the protocol.

> [!TIP] Heavy work runs asynchronously
> Process publishing, status changes and bulk member imports (with `?async=true`) can take time, so they
> return a job id you poll until completion. See [Jobs](/developers/docs/jobs) for the pattern.

## Two ways to integrate

Most teams use the REST API documented here, which handles organizations, members, censuses, processes
and results for you. Casting a ballot is voter-facing cryptography that runs client-side in the
voter's browser via the TypeScript SDK. See [SDKs and tools](/developers/docs/sdks-and-tools) for when
to use each.
