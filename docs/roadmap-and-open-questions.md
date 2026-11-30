# Delivery Roadmap, Edge Cases, Assumptions, and Decisions

## Proposed roadmap

| Phase | Scope | Exit review |
|---|---|---|
| P0 — foundations | Confirm tenant model and legal/security decisions; create repository and environments; auth, center membership, role/scope model, audit skeleton, RLS test harness, Arabic RTL shell, CI | Security model reviewed; anonymous/cross-center access tests pass; schema baseline approved |
| P1 — center operations | Branches, terms, staff/students/guardians, programs/circles, schedules, class sessions, attendance | Historical roster and attendance corrections verified; operational users sign off |
| P2 — learning and portals | Quran catalog/provenance, plans, session segments/errors, evaluations, supervision, reports, tasks, parent/student portals, resources/assignments | Teacher and family scenarios verified; portal isolation tests pass |
| P3 — finance and communication | Fee plans/subscriptions, discount approvals, invoice/payment/receipt/refund flows, expenses, support, announcements, notifications, analytics/exports | Reconciliation and financial immutability verified; consent/preferences and delivery failures handled |
| P4 — integrations and scale | Payment/notification/meeting providers, optional AI assist, performance tuning, data retention automation, operational monitoring | Provider security and opt-in reviewed; measured performance and recovery objectives accepted |

Each phase has a user review checkpoint. No phase automatically begins after the prior one.

## Major edge cases to design and verify

### Identity and privacy
- One person is both guardian and staff, or linked to children in multiple centers.
- Shared guardian phone/email, duplicate profiles, changed phone, unverified invite, account takeover, lost device, staff termination, stale sessions.
- Custody dispute, guardian link revoked while portal is active, family has different access rights per child, child reaches eligible age, deceased/withdrawn learner, wrong-center record.
- A user has teacher permission but not the circle scope; role is removed while signed in; membership suspended during a long session.
- Sensitive medical/address data appears in search, export, browser cache, notification preview, audit snapshot, signed URL, or support ticket.

### Academic operations
- Student joins/leaves/transfers during a billing or evaluation period; historical roster differs from current roster.
- Session crosses midnight/time-zone/DST change; schedule changes after sessions generated; duplicate session; canceled then reopened; teacher substitutes.
- Student late, leaves early, excused after initially absent, guardian submits conflicting excuse, attendance correction after published report.
- Quran passage range crosses Surah boundary (must be rejected or represented as two segments); Quran version changes; error refers to a verse outside segment; missing/duplicate session data; teacher correction after review; progress rebuild consistency.
- Rubric version changes mid-period, weighted score rounding, missing criterion, draft accidentally published, parent-visible note copied from private note.
- Student record merges or duplicate account discovered; reports preserve original identity and audit references.

### Finance and integrations
- Duplicate provider webhook, delayed/out-of-order success/failure, provider timeout after charge, payment without invoice, partial payment, overpayment, multiple currency, changed fee plan, backdated discount, refund race, duplicate receipt number.
- Allocation/refund sums concurrent updates; invoice total and line totals disagree; rounding at fractional quantity; void/refund after a period closes.
- Cash collection without assigned cashier; expense approval conflict; reconciliation mismatch; invoice delivered to unauthorized guardian.
- Notification provider retry duplicates message; user opts out after queueing; bounced phone; sensitive details in lock-screen notification.
- Resource upload interrupted, MIME mismatch, malware, private link forwarded, deleted file referenced by published report.

### SaaS reliability and reporting
- RLS recursive policy or view bypass; forgotten table/storage policy; broad export; slow Arabic search; pagination duplicates after inserts; stale dashboard counts.
- Tenant deletion request versus legal retention; restore from backup; audit table growth; failed background job; external AI/provider outage.
- Reports on empty periods, differing timezone boundaries, canceled sessions, archived students, missing source fields; totals must not silently treat unknown as zero.

## Assumptions used in this proposal

1. WAED is a greenfield, multi-center SaaS: a center is the tenant boundary and branches sit inside a center.
2. One React/Vite SPA and a modular monolith are sufficient initially; narrow Edge Functions handle secrets, webhooks, scheduled delivery, and integrations.
3. PostgreSQL is the source of truth; all client-accessible business tables use RLS and center-owned data also uses composite tenant FKs.
4. A person can hold multiple center roles and scopes. Role means capability; scope means reachable records.
5. Parent/guardian access needs verification plus per-child, per-purpose grants. A generic Parent role is never sufficient.
6. Quran progress is recorded through structured sessions and reviewed outcomes; a progress summary is derived and auditable.
7. Posted finance records are immutable and corrected using compensating transactions.
8. Parents only see expressly published summaries/reports, not internal notes.
9. Online classes use a third-party meeting provider; WAED stores authorized session links rather than building conferencing.
10. AI is future, optional, human-reviewed, and excluded from initial release.
11. Arabic/RTL is first-class; currency, timezone, and locale are configurable by center.
12. No assumptions about jurisdiction, child consent, legal receipt format, exact grading, fee cadence, or provider are final until approved.

## Questions requiring your decision

1. Is WAED intended for multiple independent centers from launch, or one center with future expansion? Proposal: tenant-ready multi-center.
2. Which country/jurisdiction governs student records, minors' consent, retention, and data hosting? This affects consent and deletion rules.
3. Can students log in directly? If yes, minimum age/guardian consent and which actions should be allowed?
4. How will guardians be verified, and how should custody disputes or restricted guardians be handled? Do guardians get separate finance and academic permissions?
5. Which attendance statuses, late threshold, make-up class policy, and guardian excuse workflow are required?
6. Which Quran text/metadata source and license should the product use? Should audio recordings be supported, and if so what consent and retention rules apply?
7. What monthly evaluation rubric, score scale, weights, rounding, approval, and parent publication rules are expected?
8. Which fee periods, currency/currencies, taxes, legal receipt format, payment provider, cash/bank methods, and refund approvals apply?
9. Which notification channels (in-app, email, SMS, WhatsApp), providers, consent requirements, and message retention should be used?
10. Should parent-staff messaging be supported, and what moderation, business-hour, and retention rules apply?
11. Which report formulas and export roles are required? Are exports watermarked or approval-gated?
12. Which online learning provider is preferred? Is there any recording requirement?
13. Should AI assistance ever receive identifiable student data? Proposal: no identifiable data sent to external AI without separate approval, consent, and retention review.
14. What recovery targets, backup retention, audit retention, and service availability targets should the SaaS promise?

## Decisions explicitly deferred

- Exact permission matrix and which actions require dual approval.
- Tenant onboarding, center suspension and offboarding, data export and deletion.
- Parent/child age, consent, and custody procedures.
- Quran data vendor/license and handling of audio.
- Tax, invoice/receipt numbering and corrections by jurisdiction.
- Provider selection for payments, messaging, meetings, and AI.
- Arabic transliteration/search matching, calendar display rules, and localization beyond Arabic-first.
- Report publication cadence and whether generated snapshots are immutable versions.
- Data retention durations and legal holds.

Do not begin database migrations or application implementation until these are resolved or explicitly accepted as phase-one assumptions.

