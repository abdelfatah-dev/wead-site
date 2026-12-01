# WAED Entity Relationship Diagram

This proposed ERD is greenfield and has not been applied. Tenant-owned entities carry `center_id`; tenant FKs use composite `(center_id,id)` keys. Cardinality notation: `||` one, `o|` zero-or-one, `|{` one-or-many, `o{` zero-or-many.

## Tenant, identity, and authorization

~~~mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : authenticates
  PROFILES ||--o{ CENTER_MEMBERSHIPS : joins
  CENTERS ||--o{ CENTER_MEMBERSHIPS : has
  CENTERS ||--o{ BRANCHES : contains
  BRANCHES ||--o{ DEPARTMENTS : organizes
  CENTERS ||--o{ ACADEMIC_TERMS : defines
  CENTER_MEMBERSHIPS ||--o{ MEMBERSHIP_ROLE_ASSIGNMENTS : receives
  ROLES ||--o{ MEMBERSHIP_ROLE_ASSIGNMENTS : assigned
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : includes
  CENTER_MEMBERSHIPS ||--o{ ACCESS_SCOPES : limited_by
  PROFILES ||--o| STUDENT_PROFILES : may_represent
  PROFILES ||--o| GUARDIANS : may_represent
  CENTER_MEMBERSHIPS ||--o| STAFF_MEMBERS : may_represent
  STAFF_MEMBERS ||--o| TEACHER_PROFILES : specializes
  STUDENT_PROFILES ||--o| STUDENT_PORTAL_ACCOUNTS : portal
  PROFILES ||--o{ STUDENT_PORTAL_ACCOUNTS : login
  GUARDIANS ||--o{ GUARDIAN_STUDENT_LINKS : linked
  STUDENT_PROFILES ||--o{ GUARDIAN_STUDENT_LINKS : linked
~~~

## Academic delivery and Quran progress

~~~mermaid
erDiagram
  PROGRAM_TYPES ||--o{ PROGRAMS : classifies
  BRANCHES o|--o{ PROGRAMS : hosts
  ACADEMIC_TERMS o|--o{ PROGRAMS : schedules
  PROGRAMS ||--o{ PROGRAM_ENROLLMENTS : enrolls
  STUDENT_PROFILES ||--o{ PROGRAM_ENROLLMENTS : attends
  PROGRAMS ||--o{ CIRCLES : contains
  CIRCLES ||--o{ CIRCLE_MEMBERSHIPS : includes
  STUDENT_PROFILES ||--o{ CIRCLE_MEMBERSHIPS : joins
  CIRCLES ||--o{ CIRCLE_STAFF_ASSIGNMENTS : staffed
  STAFF_MEMBERS ||--o{ CIRCLE_STAFF_ASSIGNMENTS : works
  CIRCLES ||--o{ CIRCLE_SCHEDULES : scheduled
  CIRCLES ||--o{ CLASS_SESSIONS : meets
  CLASS_SESSIONS ||--o{ ATTENDANCE_RECORDS : records
  STUDENT_PROFILES ||--o{ ATTENDANCE_RECORDS : present
  STUDENT_PROFILES ||--o{ LEARNING_PLANS : follows
  LEARNING_PLANS ||--|{ LEARNING_PLAN_ITEMS : contains
  QURAN_SURAHS ||--|{ QURAN_AYAHS : contains
  STUDENT_PROFILES ||--o{ QURAN_SESSIONS : learns
  STAFF_MEMBERS ||--o{ QURAN_SESSIONS : teaches
  CLASS_SESSIONS o|--o{ QURAN_SESSIONS : context
  QURAN_SESSIONS ||--|{ QURAN_SESSION_SEGMENTS : records
  QURAN_SESSION_SEGMENTS ||--o{ QURAN_ERRORS : details
  STUDENT_PROFILES ||--o{ STUDENT_SURAH_PROGRESS : projection
  QURAN_SURAHS ||--o{ STUDENT_SURAH_PROGRESS : passage
  EVALUATION_RUBRICS ||--|{ EVALUATION_CRITERIA : defines
  STUDENT_PROFILES ||--o{ STUDENT_EVALUATIONS : assessed
  EVALUATION_RUBRICS ||--o{ STUDENT_EVALUATIONS : uses
  STUDENT_EVALUATIONS ||--|{ EVALUATION_SCORES : itemized
  EVALUATION_CRITERIA ||--o{ EVALUATION_SCORES : scored
  CIRCLES ||--o{ SUPERVISION_VISITS : reviewed
  SUPERVISION_VISITS ||--o{ SUPERVISION_VISIT_SCORES : scored
  SUPERVISION_VISITS o|--o{ FOLLOW_UP_ACTIONS : creates
  STUDENT_PROFILES o|--o{ FOLLOW_UP_ACTIONS : concerns
~~~

## Family-facing records, finance, and operations

~~~mermaid
erDiagram
  STUDENT_PROFILES ||--o{ STUDENT_REPORTS : reported
  STUDENT_PROFILES ||--o{ INTERNAL_STUDENT_NOTES : private_notes
  STUDENT_PROFILES ||--o{ STUDENT_SUBSCRIPTIONS : subscribes
  FEE_PLANS ||--o{ STUDENT_SUBSCRIPTIONS : priced_by
  STUDENT_SUBSCRIPTIONS ||--o{ INVOICES : billed
  STUDENT_PROFILES ||--o{ INVOICES : owes
  INVOICES ||--|{ INVOICE_ITEMS : itemized
  STUDENT_PROFILES ||--o{ PAYMENTS : pays
  PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : allocated
  INVOICES ||--o{ PAYMENT_ALLOCATIONS : settled_by
  PAYMENTS ||--o{ REFUNDS : reversed
  PAYMENTS ||--o| RECEIPTS : receipted
  CENTER_MEMBERSHIPS ||--o{ TASKS : assigned
  TASKS ||--o{ TASK_COMMENTS : discussed
  STUDENT_PROFILES ||--o{ SUPPORT_REQUESTS : subject
  GUARDIANS ||--o{ SUPPORT_REQUESTS : opens
  SUPPORT_REQUESTS ||--|{ SUPPORT_REQUEST_MESSAGES : discussed
  ANNOUNCEMENTS ||--|{ ANNOUNCEMENT_TARGETS : targeted
  PROFILES ||--o{ NOTIFICATIONS : receives
  NOTIFICATIONS ||--o{ NOTIFICATION_DELIVERIES : delivered
  CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : includes
  PROFILES ||--o{ CONVERSATION_PARTICIPANTS : joins
  CONVERSATIONS ||--o{ MESSAGES : contains
  LEARNING_RESOURCES ||--o{ RESOURCE_TARGETS : shared_to
  CIRCLES ||--o{ ASSIGNMENTS : assigned
  ASSIGNMENTS ||--o{ ASSIGNMENT_SUBMISSIONS : receives
  STUDENT_PROFILES ||--o{ ASSIGNMENT_SUBMISSIONS : submits
  CIRCLES ||--o{ EXAMS : assesses
  EXAMS ||--o{ EXAM_ATTEMPTS : attempted
  STUDENT_PROFILES ||--o{ EXAM_ATTEMPTS : takes
  STUDENT_PROFILES ||--o{ CERTIFICATES : earns
  CLASS_SESSIONS ||--o{ VIRTUAL_MEETINGS : connects
  PROFILES ||--o{ STORAGE_OBJECTS : owns
  CENTER_MEMBERSHIPS ||--o{ AUDIT_LOGS : actor
~~~

## Relationship notes and cardinality rules

- Centers own center-scoped data. A person can hold memberships in multiple centers, each with separate roles and scopes. A student's login profile is optional; a guardian can link to multiple students and vice versa.
- Role assignment and access scope are distinct. Roles grant capabilities; scope rows limit which records those capabilities can affect. Parent portal access additionally requires an active, verified guardian-student link and per-purpose flags.
- Program enrollments and circle memberships are date-bounded historical relationships. Transfers preserve the old period.
- A class session has many attendance rows, at most one per student. Quran sessions may refer to a scheduled class or be individual; each has ordered segments and optional error details.
- A monthly evaluation belongs to one student and rubric period and has criterion scores. A parent report is a published snapshot. Internal notes never flow into reports by default.
- Payments can settle several invoices through allocations; invoices can be settled by several payments. Refunds reverse payment amounts. Posted invoices, payments, allocations, receipts, and audit rows are immutable; corrections use compensating records.
- Announcements, resources, and access scopes use typed targets. Exactly one applicable target is required with database checks and tenant-scoped FKs.
- Optional student references on conversations, tasks, and follow-ups do not imply permission to read student data.
- Quran reference entries are global, versioned catalog data. Learning activity is tenant-owned. Progress is derived from reviewed records and corrected only through an audited workflow.

## ERD review flags

The complete proposed columns and constraints are cataloged in `database-schema.md`. Before migration, resolve the decisions in `roadmap-and-open-questions.md`, validate every composite FK, add the specified `exam_attempts.attempt_no` uniqueness detail, and decide whether financial and notification flows need an outbox. No existing database was modified.

