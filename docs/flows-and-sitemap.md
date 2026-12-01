# Application Sitemap and Core Flows

## Page map

All pages are Arabic-first and RTL with responsive layouts. Menus are permission-filtered, but database policies remain the enforcement boundary.

| Area | Pages / views | Main roles |
|---|---|---|
| Shared | Sign in, password recovery, choose center, profile, notifications, help | all authenticated users |
| Management | Center overview, branches, departments, terms, users, roles, scopes, audit log, settings | owner/admin |
| Students | Search/list, profile, guardian links, enrollments, attendance history, learning plan, Quran timeline, evaluations, reports, documents | admin, academic staff; guardian/student limited portal views |
| Staff | Staff directory, teacher profile, role/branch assignment, availability, performance evaluation | admin, supervisors |
| Academic | Programs, circles, roster, schedule, session calendar, attendance, learning plan, Quran session entry, rubrics, monthly evaluations, supervision visits, follow-up actions | academic manager, supervisor, teacher |
| Parent portal | Linked children, progress, published report, attendance, invoices/receipts if allowed, support requests, announcements, resources | verified guardian |
| Student portal | Own schedule, assignments, resources, own progress, exam results when released, certificates | enabled learner |
| Finance | Fee plans, discounts, subscriptions, invoice drafts/posting, payments, allocations, receipts, refunds, expenses, reconciliation reports | finance staff; guardians view only allowed records |
| Staff work | My tasks, team board, task detail, student follow-up | staff per scope |
| Communication | Announcements, conversations, support queue, delivery status, notification preferences | role/scope-based |
| Learning online | Resources, assignments/submissions, exams/attempts, session meeting links | teachers, students, guardians per policy |
| Reporting | Attendance, enrollment, Quran progress, assessments, finance, staff workload, exports | scoped roles; no synthetic numbers |

## Core workflows

### Onboarding student and guardian

1. Authorized staff creates a student profile, assigning a center-generated student number.
2. Add guardian contact and relationship; verify identity/contact according to the center's approved process.
3. Create a guardian-student link with explicit academic, finance, absence, and request permissions and a validity period.
4. Invite the guardian only after verification and consent rules are satisfied. Invitation delivery is idempotent.
5. Assign program/circle membership with effective dates. All steps create audit records; rollback or correction preserves history.

### Class session and attendance

1. Teacher opens a session only for an assigned circle and valid time.
2. Load the roster as of the session date, not today's roster.
3. Record each learner once as present, absent, late, excused, or another approved state; store who recorded and when.
4. Permit corrections with reason and audit history; do not erase the original action.
5. Guardian absence notes are requests until staff accepts them; they do not silently overwrite attendance.

### Quran lesson and progress

1. Teacher records a Quran session, ordered activity segments (new memorization, near revision, distant revision, recitation), passage range, outcome, mistake counts, and private/parent-visible notes separately.
2. Validate Surah and ayah ranges against the approved Quran catalog.
3. Update mastery only after an authorized review step. Derived progress references source sessions and supports correction/rebuild.
4. Publish only the selected parent summary after review; staff notes stay private.

### Monthly evaluation and report

1. Choose an active, versioned rubric and period.
2. Enter bounded criterion scores and comments, save draft, then submit.
3. Apply reviewer/publisher permissions; parent-facing text must be expressly selected and reviewed.
4. Generate a report snapshot from real attendance, Quran, and assessment records with source period and generation timestamp.
5. Publish to verified guardians with academic permission. Corrections create a new version or audited amendment.

### Subscription and payment

1. Assign a fee plan and approved discount/waiver with dates and approval.
2. Draft invoice lines from the subscription snapshot; a reviewer validates totals before posting.
3. Record cash/bank/provider payment with idempotency reference; provider webhook is signature-checked.
4. Allocate payment amounts to one or more invoices inside a transaction and enforce balance bounds.
5. Issue a receipt; refund by authorized workflow with reason and approval. Never edit posted amounts; use reversal/credit records.
6. Reconcile provider references and cash collection daily; exceptions appear in a scoped queue.

### Parent support request and communications

1. Guardian selects a linked student for which the request flag is enabled and submits a categorized request.
2. Authorized staff triages, assigns, and replies; internal staff-only messages remain invisible to the guardian.
3. Status changes notify involved users according to preferences and current authorization.
4. Close with resolution, retaining history and a re-open path defined by policy.

## Loading, error, and empty states

Every page needs explicit loading, retryable error, permission-denied, no-data, and stale-session states. Empty states should explain the next authorized action. Mutations should prevent duplicate submission, show progress, preserve user input after recoverable failures, and display a clear success or validation result. Pagination and filters must preserve center/scope boundaries.

