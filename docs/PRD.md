# WAED Product Requirements Document

## 1. Product definition

WAED is a multi-center education and Quran learning management system. It coordinates academic delivery, Quran progress, attendance, family communication, staff operations, programs, and center finances through one tenant-isolated platform. It is not a dashboard-only product; dashboards are role-specific views over operational records.

### Product outcomes

- Give each center one auditable source of truth for learners, guardians, staff, programs, sessions, and financial obligations.
- Let teachers record attendance and learning outcomes during or immediately after a session without a page reload.
- Give supervisors actionable oversight of assigned circles, plans, reporting, visits, and at-risk learners.
- Give guardians and learners only the information and actions explicitly authorized for them.
- Support additional centers, branches, delivery modes, and program types without redesigning core tables.
- Make reports reproducible from recorded data; never present demonstration numbers as operational facts.

## 2. Product boundary

### In scope

- Arabic-first, RTL, mobile-first responsive web application with distinct experiences for management, academic staff, teachers, guardians, and learners.
- Multi-center tenant model; center branches and departments.
- Authentication, membership, permissions, scopes, audit trail, and private file access.
- Learner and guardian records, staff and teacher records, programs, circles, enrollments, schedules, sessions, attendance, Quran learning plans and records, evaluations, reports, tasks, requests, communication, notifications, subscriptions, invoices, payments, receipts, discounts, waivers, and expenses.
- Parent and learner portals; private learning resources, assignments, exams, and certificates.
- Online-session scheduling and provider-link storage; use Zoom/Meet or another provider rather than building conferencing.
- Data-driven reports, filtering, and export; future AI interfaces must be reviewable and must not invent educational conclusions.

### Explicitly not in the initial release

- Building a video-conferencing service or recording classes by default.
- Payroll, full general ledger, tax filing, or financial forecasting.
- Autonomous AI decisions, automatic student risk labels without an explainable rule and staff review, or unreviewed parent-facing recommendations.
- A points-only incentive system for Quran memorization.
- Publicly accessible student files or unrestricted exports.

## 3. Actors and goals

| Actor | Main goals | Data boundary |
|---|---|---|
| Platform operator | Operate the SaaS and support tenants | No routine unrestricted student-data access; exceptional support must be time-bound and audited |
| Center director / executive manager | Manage center operations and see authorized center-wide summaries | Assigned center(s), with sensitive finance and student data permission-gated |
| Academic manager | Manage curricula, quality, evaluations, academic reporting | Assigned center and academic scope |
| General supervisor | Monitor all assigned center circles and teachers | Explicit center/branch scope |
| Department supervisor | Monitor a department and its descendants | Assigned department scope |
| Circle supervisor | Monitor assigned circles, visits, and follow-up actions | Assigned circle scope |
| Teacher | Teach assigned circles, record attendance and learning outcomes | Assigned learners/circles and permitted fields only |
| Student affairs | Maintain enrollment, family links, requests, and student administration | Assigned center/branch; no financial write access by default |
| Accountant | Manage fee plans, subscriptions, invoices, payments, discounts, receipts, and permitted expense records | Financial scope; student academic notes excluded |
| Program manager | Operate assigned programs, enrollments, resources, and reports | Assigned program scope |
| Guardian | Follow linked children, receive published reports, communicate, and manage permitted requests | Verified active guardian-child link only; finance visibility is a separate permission |
| Student | View own learning journey, tasks, resources, results, and certificates | Own learner account only; age-appropriate features and consent rules TBD |

## 4. Functional requirements

### Identity, organization, and access

- FR-01: A user may belong to multiple centers; each center membership has its own status, roles, and access scopes.
- FR-02: Maintain branches, departments, academic terms, staff, teachers, supervisors, roles, permissions, and scope assignments with history.
- FR-03: Separate job/functional role from the data scope (center, branch, department, program, circle, or explicitly assigned learner).
- FR-04: Support view, create, edit, delete/archive, approve, export, and manage capabilities. Actual deletion of educational or financial history is restricted; corrections use audited amendments or reversals.
- FR-05: A platform super-admin is a control-plane operator, not a normal tenant role that silently bypasses tenant RLS.

### Students, guardians, staff, and circles

- FR-06: Maintain learner profile, enrollment state, contact/guardian links, learning level, placement, status, and longitudinal history.
- FR-07: Maintain multiple verified guardians per learner and multiple learners per guardian, including relationship, verification, access state, and permissions.
- FR-08: Maintain staff and teacher profile, employment status, assignments, and supervisory responsibility.
- FR-09: Manage circle capacity, level/age grouping, teachers, supervisors, schedules, status, and effective-dated learner membership.
- FR-10: Preserve transfer, teacher reassignment, and circle history instead of overwriting past assignments.
- FR-11: Support generic programs (in-person, online, seasonal, intensive, Tajweed, Arabic, teacher preparation, and future types) separately from Quran circles.

### Sessions, attendance, Quran learning, and assessment

- FR-12: Generate/schedule class sessions from a circle timetable; allow cancellations, make-up sessions, and timezone-aware display.
- FR-13: Record one attendance outcome per learner per session, with late arrival/early departure and an optional restricted note.
- FR-14: Maintain learner learning plans with targets, due dates, activity type, and completion state.
- FR-15: Record new memorization, near revision, far revision, recitation, passage range, mastery, repeated memorization errors, Tajweed errors, pronunciation issues, and teacher notes.
- FR-16: Use canonical Surah/Ayah references; Quran text and numbering source/licensing must be approved before importing content.
- FR-17: Track mastered/needs-reinforcement status with source record, reviewer, and date; avoid counting an unreviewed recitation as verified mastery.
- FR-18: Support monthly student evaluations with versioned criteria, score, evaluator, commentary, and publication state.
- FR-19: Support human-authored teacher evaluations and supervisory visits, scored criteria, recommendations, follow-up actions, and next review date.
- FR-20: Store internal pedagogical notes separately from reports published to guardians.
- FR-21: Create daily, weekly, and monthly student/circle/teacher reports from actual recorded data; guardians see only published reports.

### Parent and learner portals

- FR-22: Guardian home shows linked children, circle/teacher/supervisor, recent published progress, attendance, permitted subscription status, and notifications.
- FR-23: Progress views cover memorization, near/far revision, mastered/reinforcement passages, reading, Tajweed, and parent-shareable educational observations.
- FR-24: A guardian can send a complaint, suggestion, meeting request, transfer request, financial question, or subscription-pause request with reference number, owner, status, replies, attachments, and status history.
- FR-25: Learners can view age-appropriate learning plans, assignments, resources, progress, achievements, challenges, competitions, and certificates.
- FR-26: Motivation must be educational and teacher/guardian contextualized; no default ranking that humiliates learners or equates Quran learning with points.

### Operations, programs, and online learning

- FR-27: Staff tasks have owner, priority, start/due date, state, comments, attachments, overdue view, and review/approval history.
- FR-28: Provide internal conversations, announcements, complaints/suggestions, meetings/decisions, and action history with participant and tenant checks.
- FR-29: Programs support type, manager, supervisor, teachers, learners, plan/content, schedule, attendance, tests, assessments, reports, subscriptions, and certificates.
- FR-30: Online learning supports meeting schedule/provider link, attendance, assignments, files, exams, and certificates; recordings require explicit consent and retention rules.

### Finance, notifications, analytics, and audit

- FR-31: Manage fee plans, learner subscriptions, invoice snapshots, discounts, fee waivers, payments, allocations, refunds/reversals, receipts, and arrears.
- FR-32: Preserve a money trail: posted payments are not edited/deleted; corrections use refunds or reversal transactions linked to the original.
- FR-33: Add expense tracking in the planned operations/finance phase; payroll and full ledger stay out of the initial release.
- FR-34: Notify users in-app and, when configured, by external channel; store delivery attempts and allow preferences without leaking student details in lock-screen previews.
- FR-35: Provide real-data reports for learners, teachers, circles, supervisors, attendance, Quran progress, pedagogy, programs, and finance. Filter by date, branch, department, circle, teacher, and program as authorized.
- FR-36: Support PDF/Excel export only through permission-checked server/report paths; record export activity and avoid cross-tenant data.
- FR-37: Append audit events for sensitive reads/exports and all privileged mutations, including actor, tenant, action, entity, timestamp, request correlation, and redacted before/after fields.

### Future AI

- FR-38: Keep AI as a later, opt-in capability. Any generated summary or recommendation must be stored as a draft with source references, reviewer, approval state, and model/version metadata.
- FR-39: AI must not make enrollment, discipline, financial, or progression decisions; no AI feature may use child data with an external provider before consent, retention, and vendor terms are approved.

## 5. Non-functional requirements

- NFR-01 Security: tenant isolation and least privilege enforced by database RLS and Storage policies, not just frontend routing.
- NFR-02 Privacy: collect only necessary child/family data; segregate guardian-shared reporting from internal notes; define retention, consent, and access revocation.
- NFR-03 Correctness: constraints prevent cross-center references, duplicate attendance, invalid Quran ranges, negative money values, and inconsistent invoice/payment allocations.
- NFR-04 Availability and recovery: define service objective, backup schedule, recovery point/time objectives, and restore drills before production.
- NFR-05 Performance: paginate long lists; index tenant and time filters; aggregate reports server-side; avoid N+1 queries and unbounded Realtime subscriptions.
- NFR-06 Accessibility/usability: Arabic RTL, responsive/mobile-first, readable typography, keyboard access, accessible status messaging, and low-friction teacher workflows.
- NFR-07 Maintainability: typed client generated from the schema, domain services separate from UI, reusable components/hooks, versioned migrations, and explicit module ownership.
- NFR-08 Observability: structured logs, request correlation, error tracking without student PII, audit trail, and alertable background-job failures.
- NFR-09 Integrity: timestamps stored as timestamptz; center timezone used for schedules and business dates; money stored as integer minor units or numeric with currency and explicit rounding policy.
- NFR-10 Export and retention: exports have short-lived access, owner/audit metadata, expiry, and no public storage URLs for private reports.

## 6. Product success measures

To be approved and baselined after operational discovery: teacher attendance-entry completion time, session-report completion rate, guardian report delivery/read rate, overdue follow-up actions, billing reconciliation rate, unauthorized-access test pass rate, and report-data reconciliation against source transactions. No target values are invented in this draft.
