# WAED System Architecture

## 1. Current-state assessment

The WAED frontend exists at C:\Users\CompuMarts\OneDrive\Desktop\waed-site. It is a React 19/Vite single-page portal with a parent dashboard and local sample records. The working tree contains uncommitted changes for the children list/profile UI. It has no Supabase client, schema, migrations, or server-side authorization yet. A second similarly named folder (waed site) is also present and must be reconciled before deployment.

The only connected Supabase project is growth-journal, unrelated to WAED; it was not modified. The user clarified that a separate collaborator is responsible for the backend and database, while the user is responsible for the frontend. Therefore this document's schema design is a proposal for coordination only; do not create a competing database or migrate the frontend to a guessed backend contract. Align API contracts and ownership with the backend collaborator first.
## 2. Proposed architecture

Use a modular monolith for the first production release: one React SPA, one Supabase/PostgreSQL tenant data plane, and a small number of narrowly scoped Edge Functions for trusted integrations/background delivery. Do not introduce microservices before measured load or team boundaries justify their operational cost.

```mermaid
flowchart LR
  U[Staff / Guardian / Student browser]
  SPA[React + TypeScript + Vite + Tailwind RTL SPA]
  AUTH[Supabase Auth]
  DOMAIN[Feature services / domain rules]
  API[Supabase Data API]
  DB[(PostgreSQL 17+ public tenant tables with RLS)]
  PRIVATE[(private schema: narrow auth helpers / outbox)]
  STORE[(Private Supabase Storage buckets + object policies)]
  EDGE[Edge Functions: webhooks, delivery, scheduled jobs]
  PROVIDERS[Email / SMS / payment / Zoom or Meet providers]
  OBS[Logs, audit trail, metrics, backup/restore]

  U --> SPA
  SPA --> AUTH
  SPA --> DOMAIN
  DOMAIN --> API
  API --> DB
  DB --> PRIVATE
  SPA --> STORE
  DB --> EDGE
  EDGE --> PROVIDERS
  EDGE --> DB
  DB --> OBS
  EDGE --> OBS
```

## 3. Request and trust boundaries

1. The browser authenticates through Supabase Auth; `auth.users.id` identifies the actor. Public profile data lives in a separate `profiles` table.
2. The SPA uses only the publishable/anon client key. It never contains a service-role or secret key, private provider credential, payment webhook secret, or trusted administrative credential.
3. Feature modules call typed domain services; business rules are not embedded only in components. The service layer is not itself a security boundary: Postgres RLS and constraints remain authoritative.
4. Tenant-owned rows carry `center_id`. RLS checks both active center membership and the relevant role capability/scope or verified guardian/student relationship.
5. Private file metadata maps Storage object keys to typed owner FKs and visibility. Upload and download are checked against the same tenant and relationship rules as the owning record.
6. Edge Functions handle only flows requiring trusted secrets or asynchronous delivery (payment webhooks, mail/SMS provider credentials, notification retry). They validate caller/provider signatures, tenant context, idempotency, and audit outcomes.
7. Views over protected data use `security_invoker = true` on supported PostgreSQL versions. Any unavoidable privileged helper lives in a non-exposed schema, has a fixed search path, validates `auth.uid()`, exposes the minimum result, and is separately reviewed/tested.

## 4. Proposed repository structure

The current workspace has no application repository. The following is the proposed structure after the design is approved; only `docs/` is created in this phase.

```text
waed/
  docs/
  src/
    app/                 # router, providers, guards, app shell
    features/
      auth/ organization/ students/ guardians/ staff/
      programs/ circles/ sessions/ attendance/ quran/
      evaluations/ reports/ finance/ tasks/ communication/
      resources/ assignments/ exams/ notifications/ analytics/
    shared/
      components/ hooks/ lib/ types/ validation/ i18n/
    services/            # typed application/domain services
  supabase/
    config.toml
    migrations/
    functions/
    seed-reference/      # reference data only; never fake production reports
  tests/
    unit/ integration/ e2e/ security/
  public/
  package.json
  lockfile
```

Feature modules may depend on shared primitives and domain services; they must not reach into each other's UI internals. Money, learner identity, relationship, permission, and publish/unpublish rules belong in validated service/domain boundaries and database constraints.

## 5. Major architecture decisions

| Decision | Proposal | Reason / trade-off |
|---|---|---|
| Tenant root | `centers` with every operational row scoped to a center | Supports multiple independent customers and branch growth; adds tenant keys to indexes and foreign keys |
| Product shape | Modular monolith on Supabase | Fastest maintainable path for a small product team; avoids premature distributed transactions |
| Identity | Global `profiles` linked 1:1 to Auth user; center-specific `center_memberships` | Same person can work in more than one center without reusing a global role claim |
| Authorization | Role grants a capability; access-scope assignment limits its resource set | Prevents role names from implicitly granting center-wide data access |
| Parent/child | Verified guardian-student relation is an independent gate | A `parent` role alone never grants access to any learner |
| Quran evidence | Immutable session/segment/error records plus a current reviewed mastery projection | Preserves history and lets dashboards explain progress; projection is not the sole evidence |
| Parent reports | Explicitly published report records, separate from internal notes | Prevents accidental exposure of staff-only observations |
| Financial corrections | Posted transactions remain immutable; use allocations, refunds, and reversals | Preserves reconciliation and auditability |
| Online classes | Integrate meeting provider; do not build video transport | Scope explicitly excludes custom conferencing in the first release |
| AI | Phase 4, opt-in, human review | Avoids fake capabilities and unsafe decisions about children |
| Data access | RLS on every exposed table, plus Storage policies | UI hiding cannot prevent API-level IDOR/BOLA |

## 6. Module boundaries

- **Identity and center administration:** centers, branches, departments, settings, terms, profiles, memberships.
- **Authorization:** roles, permissions, grants, scope assignments, audit.
- **People and enrollment:** students, guardians, staff, teacher profiles, programs, enrollments, circles, memberships.
- **Teaching operations:** schedules, class sessions, attendance, learning plans, Quran records, evaluations, visits, follow-ups, reports.
- **Finance:** fee plans, subscriptions, adjustments, invoices, payments, allocations, receipts, refunds, expenses.
- **Operations and communication:** tasks, support requests, conversations, announcements, notifications, attachments.
- **Learning extension:** resources, assignments, exams, virtual meeting metadata, certificates.
- **Analytics:** server-side aggregations/views over authorized records; no separate mutable dashboard totals.

## 7. Data flow for sensitive operations

- **Record attendance:** teacher membership → active circle assignment/scope → session belongs to center/circle → learner has active circle membership on session date → unique attendance row; all checked in one transaction.
- **Publish parent report:** teacher/supervisor drafts structured report → review permission (if configured) → explicit publish action → audit event → guardian notification; parent RLS selects only a published report and an active verified guardian link.
- **Post payment:** authorized accountant records payment → idempotency reference checked → allocation matches invoice/center/currency and does not exceed balance unless credit is explicitly enabled → receipt issued; correction uses refund/reversal.
- **Upload attachment:** authenticated uploader → private bucket path includes center and owner type → typed storage metadata row → owner-specific read policy; never use permanent public URLs for child records.

## 8. Scalability and operations

- Use indexes for center + status + time and resource ownership; use cursor pagination for feeds and high-volume lists.
- Build operational reports with indexed query paths first. Materialized summaries can be introduced only after query plans show a need and refresh/permission semantics are specified.
- Use an outbox/delivery state for notifications and webhook retries; make handlers idempotent.
- Partition high-volume append-only tables (audit, notification delivery, attendance/session data) only after volume measurements and retention decisions.
- Define backup and restore drills, migration review, error monitoring, dependency pinning, and release environments before production onboarding.


