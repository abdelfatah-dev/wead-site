# WAED Database Schema Proposal

**Status:** conceptual design only. No SQL or migrations have been applied. PostgreSQL types are shown explicitly. UUID primary keys are generated with `gen_random_uuid()`; timestamps use `timestamptz` in UTC. `center_id` is required on tenant-owned rows and every tenant FK must include `center_id` so a row cannot reference another center.

## Conventions

`TenantBase` means `id uuid PK`, `center_id uuid NOT NULL FK centers(id)`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`, `created_by uuid NULL FK profiles(id)`, `updated_by uuid NULL FK profiles(id)`, plus `UNIQUE(center_id,id)` for composite FKs. `EntityBase` means `id uuid PK`, timestamps and actor IDs as above but no `center_id` (global catalog). Do not physically delete posted financial rows or audit records; archive mutable master records with `archived_at timestamptz NULL`.

## Identity, tenancy, and access

| Table (base fields) | Additional columns | Keys, constraints, indexes |
|---|---|---|
| `profiles` (EntityBase; `id` equals `auth.users.id`) | `display_name text NOT NULL`, `email citext NULL`, `phone text NULL`, `preferred_locale text NOT NULL DEFAULT 'ar'`, `avatar_object_id uuid NULL`, `disabled_at timestamptz NULL` | PK/FK to `auth.users`; unique normalized email/phone when present; index disabled state |
| `centers` (EntityBase) | `name text NOT NULL`, `slug citext NOT NULL`, `status text NOT NULL`, `default_timezone text NOT NULL`, `default_currency char(3) NOT NULL`, `country_code char(2) NULL`, `created_by uuid NULL` | CHECK status in active/suspended/closed; unique slug; currency/country format checks |
| `center_settings` (TenantBase) | `settings jsonb NOT NULL DEFAULT '{}'`, `academic_year_label text NULL`, `locale text NOT NULL`, `week_starts_on smallint NOT NULL` | unique center; CHECK weekday 0..6; JSON limited to non-security preferences |
| `branches` (TenantBase) | `name text NOT NULL`, `code citext NOT NULL`, `timezone text NOT NULL`, `address jsonb NULL`, `status text NOT NULL`, `archived_at timestamptz NULL` | unique(center_id,code); status CHECK; index status |
| `departments` (TenantBase) | `branch_id uuid NULL`, `name text NOT NULL`, `code citext NOT NULL`, `archived_at timestamptz NULL` | composite FK to branch; unique(center_id,code); index branch |
| `academic_terms` (TenantBase) | `name text NOT NULL`, `starts_on date NOT NULL`, `ends_on date NOT NULL`, `status text NOT NULL` | CHECK ends_on >= starts_on; status CHECK; index dates/status |
| `center_memberships` (TenantBase) | `user_id uuid NOT NULL`, `status text NOT NULL`, `joined_at timestamptz NULL`, `ended_at timestamptz NULL` | FK profile; unique(center_id,user_id); status and interval checks; index user/status |
| `roles` (EntityBase) | `key citext NOT NULL`, `label text NOT NULL`, `is_system boolean NOT NULL DEFAULT false` | unique key; seeded role catalog |
| `permissions` (EntityBase) | `key citext NOT NULL`, `description text NOT NULL` | unique key |
| `role_permissions` (EntityBase) | `role_id uuid NOT NULL`, `permission_id uuid NOT NULL` | FKs; unique(role_id,permission_id) |
| `membership_role_assignments` (TenantBase) | `membership_id uuid NOT NULL`, `role_id uuid NOT NULL`, `granted_by uuid NOT NULL`, `valid_from timestamptz NOT NULL`, `valid_until timestamptz NULL` | composite membership FK; role/granter FKs; CHECK interval; index membership validity |
| `access_scopes` (TenantBase) | `membership_id uuid NOT NULL`, `scope_type text NOT NULL`, `branch_id uuid NULL`, `department_id uuid NULL`, `program_id uuid NULL`, `circle_id uuid NULL`, `student_id uuid NULL`, `valid_from timestamptz NOT NULL`, `valid_until timestamptz NULL` | exactly one scope target except center-wide; composite tenant FKs; indexes membership and each target |

## People and family relationships

| Table (TenantBase) | Additional columns | Keys, constraints, indexes |
|---|---|---|
| `student_profiles` | `membership_id uuid NULL`, `student_number citext NOT NULL`, `first_name text NOT NULL`, `last_name text NOT NULL`, `preferred_name text NULL`, `birth_date date NULL`, `gender text NULL`, `status text NOT NULL`, `joined_on date NULL`, `left_on date NULL`, `medical_alert_private text NULL`, `address_private jsonb NULL` | unique(center_id,student_number); membership FK; gender/status/date checks; index status/name and birth_date; sensitive fields access restricted |
| `guardians` | `membership_id uuid NULL`, `first_name text NOT NULL`, `last_name text NOT NULL`, `email citext NULL`, `phone text NULL`, `status text NOT NULL`, `verification_status text NOT NULL` | unique membership when non-null; at least one contact method; indexes normalized phone/email |
| `guardian_student_links` | `guardian_id uuid NOT NULL`, `student_id uuid NOT NULL`, `relationship text NOT NULL`, `is_primary boolean NOT NULL DEFAULT false`, `can_view_academic boolean NOT NULL DEFAULT false`, `can_view_finance boolean NOT NULL DEFAULT false`, `can_justify_absence boolean NOT NULL DEFAULT false`, `can_submit_requests boolean NOT NULL DEFAULT false`, `valid_from date NOT NULL`, `valid_until date NULL`, `verified_by uuid NULL`, `verified_at timestamptz NULL`, `revoked_at timestamptz NULL` | composite FKs; unique active guardian/student relationship via partial unique index; interval CHECK; indexes guardian/student active |
| `staff_members` | `membership_id uuid NOT NULL`, `branch_id uuid NULL`, `department_id uuid NULL`, `staff_number citext NOT NULL`, `job_title text NOT NULL`, `status text NOT NULL`, `started_on date NOT NULL`, `ended_on date NULL` | unique membership and staff number; composite FKs; status/interval checks; index branch/status |
| `teacher_profiles` | `staff_id uuid NOT NULL`, `quran_qualification text NULL`, `teaching_notes_private text NULL` | unique staff; composite FK |
| `student_portal_accounts` | `student_id uuid NOT NULL`, `profile_id uuid NOT NULL`, `enabled_by uuid NOT NULL`, `enabled_at timestamptz NOT NULL`, `disabled_at timestamptz NULL` | unique student/profile; explicit age/consent policy to be decided; indexes profile/student |

## Programs, circles, sessions, attendance

| Table (TenantBase) | Additional columns | Keys, constraints, indexes |
|---|---|---|
| `program_types` | `name text NOT NULL`, `delivery_modes text[] NOT NULL`, `archived_at timestamptz NULL` | unique name; delivery-mode CHECK via trigger/catalog |
| `programs` | `program_type_id uuid NOT NULL`, `branch_id uuid NULL`, `term_id uuid NULL`, `name text NOT NULL`, `description text NULL`, `delivery_mode text NOT NULL`, `status text NOT NULL`, `starts_on date NULL`, `ends_on date NULL` | composite FKs; mode/status/date checks; indexes term/status and branch |
| `program_enrollments` | `program_id uuid NOT NULL`, `student_id uuid NOT NULL`, `enrolled_on date NOT NULL`, `ended_on date NULL`, `status text NOT NULL` | unique active student/program partial index; composite FKs; status/date checks; indexes student/program/status |
| `circles` | `program_id uuid NOT NULL`, `branch_id uuid NULL`, `name text NOT NULL`, `capacity integer NULL`, `gender_policy text NULL`, `status text NOT NULL`, `archived_at timestamptz NULL` | composite FKs; capacity >0; unique(center_id,program_id,name); index branch/status |
| `circle_memberships` | `circle_id uuid NOT NULL`, `student_id uuid NOT NULL`, `starts_on date NOT NULL`, `ends_on date NULL`, `status text NOT NULL` | composite FKs; partial unique active circle/student; interval check; indexes student/circle active |
| `circle_staff_assignments` | `circle_id uuid NOT NULL`, `staff_id uuid NOT NULL`, `assignment_role text NOT NULL`, `starts_on date NOT NULL`, `ends_on date NULL` | composite FKs; interval check; index staff/date and circle/date |
| `circle_schedules` | `circle_id uuid NOT NULL`, `weekday smallint NOT NULL`, `starts_at time NOT NULL`, `ends_at time NOT NULL`, `timezone text NOT NULL`, `effective_from date NOT NULL`, `effective_until date NULL`, `location text NULL` | weekday 0..6; ends_at > starts_at; effective range; index circle/effective dates |
| `class_sessions` | `circle_id uuid NOT NULL`, `schedule_id uuid NULL`, `starts_at timestamptz NOT NULL`, `ends_at timestamptz NOT NULL`, `session_type text NOT NULL`, `delivery_mode text NOT NULL`, `meeting_url text NULL`, `status text NOT NULL`, `cancel_reason text NULL`, `created_by uuid NOT NULL` | composite FKs; ends > starts; status/type checks; unique(circle_id,starts_at) unless canceled; index center/start and circle/start |
| `attendance_records` | `session_id uuid NOT NULL`, `student_id uuid NOT NULL`, `status text NOT NULL`, `arrived_at timestamptz NULL`, `left_at timestamptz NULL`, `recorded_by uuid NOT NULL`, `recorded_at timestamptz NOT NULL`, `excuse text NULL`, `guardian_note_id uuid NULL`, `updated_reason text NULL` | unique(session_id,student_id); composite FKs; status CHECK; time checks; indexes student/session and session/status |

## Quran learning and assessment

| Table (base fields) | Additional columns | Keys, constraints, indexes |
|---|---|---|
| `quran_surahs` (EntityBase) | `number smallint NOT NULL`, `name_ar text NOT NULL`, `name_transliteration text NULL`, `ayah_count smallint NOT NULL`, `revelation_type text NULL`, `source_version text NOT NULL` | unique number 1..114; ayah_count >0 |
| `quran_ayahs` (EntityBase) | `surah_number smallint NOT NULL`, `ayah_number smallint NOT NULL`, `text_ar text NOT NULL`, `text_source_version text NOT NULL` | FK surah; unique(surah_number,ayah_number); source/license provenance required |
| `learning_plans` (TenantBase) | `student_id uuid NOT NULL`, `circle_id uuid NULL`, `created_by uuid NOT NULL`, `title text NOT NULL`, `status text NOT NULL`, `starts_on date NOT NULL`, `ends_on date NULL`, `reviewed_at timestamptz NULL` | composite FKs; date/status checks; index student/status |
| `learning_plan_items` (TenantBase) | `plan_id uuid NOT NULL`, `sequence_no integer NOT NULL`, `surah_number smallint NOT NULL`, `from_ayah smallint NOT NULL`, `to_ayah smallint NOT NULL`, `activity_type text NOT NULL`, `target_date date NULL`, `status text NOT NULL` | composite plan FK; Quran composite FK; unique(plan_id,sequence_no); ayah range check; index target/status |
| `quran_sessions` (TenantBase) | `class_session_id uuid NULL`, `student_id uuid NOT NULL`, `teacher_id uuid NOT NULL`, `occurred_at timestamptz NOT NULL`, `duration_minutes smallint NULL`, `overall_rating smallint NULL`, `teacher_note_private text NULL`, `parent_summary text NULL`, `published_to_parent_at timestamptz NULL` | composite FKs; rating/duration checks; indexes student/time and teacher/time |
| `quran_session_segments` (TenantBase) | `quran_session_id uuid NOT NULL`, `sequence_no smallint NOT NULL`, `activity_type text NOT NULL`, `surah_number smallint NOT NULL`, `from_ayah smallint NOT NULL`, `to_ayah smallint NOT NULL`, `result text NOT NULL`, `mistake_count smallint NOT NULL DEFAULT 0`, `notes_private text NULL`, `notes_parent_visible text NULL` | composite FKs; unique(session,sequence); range/count/type/result checks; indexes session and passage |
| `quran_errors` (TenantBase) | `segment_id uuid NOT NULL`, `ayah_number smallint NULL`, `error_type text NOT NULL`, `count smallint NOT NULL DEFAULT 1`, `corrected boolean NOT NULL DEFAULT false`, `note text NULL` | composite FK; optional ayah in segment range; count >0; index segment/type |
| `student_surah_progress` (TenantBase) | `student_id uuid NOT NULL`, `surah_number smallint NOT NULL`, `memorized_through_ayah smallint NULL`, `last_revision_at timestamptz NULL`, `mastery_status text NOT NULL`, `verified_by uuid NULL`, `verified_at timestamptz NULL` | unique(student,surah); computed only from reviewed records or audited correction; ayah bounds; indexes student/status |
| `evaluation_rubrics` (TenantBase) | `name text NOT NULL`, `version integer NOT NULL`, `max_score numeric(5,2) NOT NULL`, `active boolean NOT NULL` | unique(name,version); max >0 |
| `evaluation_criteria` (TenantBase) | `rubric_id uuid NOT NULL`, `key citext NOT NULL`, `label text NOT NULL`, `max_score numeric(5,2) NOT NULL`, `weight numeric(6,4) NOT NULL`, `sort_order smallint NOT NULL` | composite FK; unique(rubric,key); max/weight checks |
| `student_evaluations` (TenantBase) | `student_id uuid NOT NULL`, `circle_id uuid NULL`, `rubric_id uuid NOT NULL`, `period_start date NOT NULL`, `period_end date NOT NULL`, `status text NOT NULL`, `total_score numeric(6,2) NULL`, `teacher_summary_private text NULL`, `parent_summary text NULL`, `submitted_by uuid NOT NULL`, `published_at timestamptz NULL` | one evaluation per student/rubric/period; composite FKs; range/status/score checks; index student/period |
| `evaluation_scores` (TenantBase) | `evaluation_id uuid NOT NULL`, `criterion_id uuid NOT NULL`, `score numeric(5,2) NOT NULL`, `comment_private text NULL`, `comment_parent text NULL` | unique evaluation/criterion; composite FKs; score range check |
| `teacher_evaluations` (TenantBase) | `teacher_id uuid NOT NULL`, `reviewer_id uuid NOT NULL`, `period_start date NOT NULL`, `period_end date NOT NULL`, `score numeric(5,2) NULL`, `feedback_private text NULL`, `status text NOT NULL` | composite staff FKs; date/score checks; index teacher/period |
| `supervision_visits` (TenantBase) | `circle_id uuid NOT NULL`, `supervisor_id uuid NOT NULL`, `visited_at timestamptz NOT NULL`, `status text NOT NULL`, `summary_private text NULL` | composite FKs; index circle/time and supervisor/time |
| `supervision_visit_scores` (TenantBase) | `visit_id uuid NOT NULL`, `criterion text NOT NULL`, `score numeric(5,2) NULL`, `comment text NULL` | composite FK; score bounds; index visit |
| `follow_up_actions` (TenantBase) | `visit_id uuid NULL`, `student_id uuid NULL`, `assignee_id uuid NOT NULL`, `title text NOT NULL`, `due_at timestamptz NULL`, `status text NOT NULL`, `completed_at timestamptz NULL` | at least one parent reference; composite FKs; status/due indexes |
| `student_reports` (TenantBase) | `student_id uuid NOT NULL`, `period_start date NOT NULL`, `period_end date NOT NULL`, `generated_at timestamptz NOT NULL`, `generated_by uuid NOT NULL`, `published_at timestamptz NULL`, `snapshot jsonb NOT NULL` | unique student/period; generated only from source records; indexes student/period and published |
| `internal_student_notes` (TenantBase) | `student_id uuid NOT NULL`, `author_id uuid NOT NULL`, `category text NOT NULL`, `body text NOT NULL`, `created_at timestamptz NOT NULL`, `restricted boolean NOT NULL DEFAULT true` | composite FKs; index student/time; never parent-visible |

## Fees, payments, and expenses

| Table (TenantBase) | Additional columns | Keys, constraints, indexes |
|---|---|---|
| `fee_plans` | `name text NOT NULL`, `program_id uuid NULL`, `billing_period text NOT NULL`, `amount numeric(12,2) NOT NULL`, `currency char(3) NOT NULL`, `active boolean NOT NULL` | composite program FK; amount >=0; period/currency checks; index active |
| `student_subscriptions` | `student_id uuid NOT NULL`, `fee_plan_id uuid NOT NULL`, `starts_on date NOT NULL`, `ends_on date NULL`, `status text NOT NULL`, `discount_snapshot jsonb NOT NULL DEFAULT '{}'` | composite FKs; interval/status checks; index student/status/dates |
| `discounts` | `name text NOT NULL`, `discount_type text NOT NULL`, `amount numeric(12,2) NOT NULL`, `currency char(3) NULL`, `percent numeric(5,2) NULL`, `starts_on date NULL`, `ends_on date NULL`, `active boolean NOT NULL` | exactly one fixed amount/percent; range and period checks |
| `subscription_adjustments` | `subscription_id uuid NOT NULL`, `discount_id uuid NULL`, `kind text NOT NULL`, `amount numeric(12,2) NOT NULL`, `reason text NOT NULL`, `approved_by uuid NOT NULL`, `starts_on date NOT NULL`, `ends_on date NULL` | composite FKs; nonnegative amount; interval check; index subscription/dates |
| `invoices` | `student_id uuid NOT NULL`, `subscription_id uuid NULL`, `invoice_number citext NOT NULL`, `issued_on date NOT NULL`, `due_on date NULL`, `status text NOT NULL`, `subtotal numeric(12,2) NOT NULL`, `discount_total numeric(12,2) NOT NULL`, `total numeric(12,2) NOT NULL`, `currency char(3) NOT NULL`, `issued_by uuid NOT NULL`, `posted_at timestamptz NULL` | unique(center,invoice_number); composite FKs; totals checks; posted immutable; index student/status/due |
| `invoice_items` | `invoice_id uuid NOT NULL`, `description text NOT NULL`, `quantity numeric(8,2) NOT NULL`, `unit_amount numeric(12,2) NOT NULL`, `discount_amount numeric(12,2) NOT NULL`, `line_total numeric(12,2) NOT NULL`, `source_kind text NULL`, `source_id uuid NULL` | composite FK; quantity >0; monetary checks; index invoice |
| `payments` | `student_id uuid NOT NULL`, `payment_reference citext NULL`, `paid_at timestamptz NOT NULL`, `amount numeric(12,2) NOT NULL`, `currency char(3) NOT NULL`, `method text NOT NULL`, `status text NOT NULL`, `provider text NULL`, `provider_transaction_id text NULL`, `received_by uuid NULL`, `idempotency_key text NULL` | positive amount; unique provider transaction/idempotency within center where non-null; index student/time/status |
| `payment_allocations` | `payment_id uuid NOT NULL`, `invoice_id uuid NOT NULL`, `amount numeric(12,2) NOT NULL` | composite FKs; positive amount; unique payment/invoice; sum <= payment and invoice balance enforced transactionally |
| `refunds` | `payment_id uuid NOT NULL`, `amount numeric(12,2) NOT NULL`, `reason text NOT NULL`, `status text NOT NULL`, `requested_by uuid NOT NULL`, `approved_by uuid NULL`, `provider_ref text NULL`, `processed_at timestamptz NULL` | composite FK; amount bounded by unrefunded payment; approval/status checks; index payment/status |
| `receipts` | `payment_id uuid NOT NULL`, `receipt_number citext NOT NULL`, `issued_at timestamptz NOT NULL`, `issued_by uuid NOT NULL`, `voided_at timestamptz NULL`, `void_reason text NULL` | unique center/receipt; composite FK; void pair check |
| `expenses` | `branch_id uuid NULL`, `category text NOT NULL`, `description text NOT NULL`, `amount numeric(12,2) NOT NULL`, `currency char(3) NOT NULL`, `incurred_on date NOT NULL`, `status text NOT NULL`, `recorded_by uuid NOT NULL`, `approved_by uuid NULL`, `receipt_object_id uuid NULL` | amount >0; composite branch FK; approval/status checks; indexes branch/date and status/date |

## Staff work, communication, learning resources

| Table (TenantBase) | Additional columns | Keys, constraints, indexes |
|---|---|---|
| `tasks` | `title text NOT NULL`, `description text NULL`, `assignee_id uuid NOT NULL`, `created_by uuid NOT NULL`, `student_id uuid NULL`, `circle_id uuid NULL`, `priority text NOT NULL`, `status text NOT NULL`, `due_at timestamptz NULL`, `completed_at timestamptz NULL` | composite FKs; status/priority checks; indexes assignee/status/due and student |
| `task_comments` | `task_id uuid NOT NULL`, `author_id uuid NOT NULL`, `body text NOT NULL`, `created_at timestamptz NOT NULL` | composite FKs; index task/time |
| `support_requests` | `student_id uuid NOT NULL`, `guardian_id uuid NOT NULL`, `category text NOT NULL`, `subject text NOT NULL`, `status text NOT NULL`, `assigned_to uuid NULL`, `created_at timestamptz NOT NULL`, `closed_at timestamptz NULL` | guardian link must be active/authorized; composite FKs; status index |
| `support_request_messages` | `request_id uuid NOT NULL`, `author_id uuid NOT NULL`, `body text NOT NULL`, `visibility text NOT NULL`, `created_at timestamptz NOT NULL` | composite FKs; visibility staff/guardian; index request/time |
| `announcements` | `author_id uuid NOT NULL`, `title text NOT NULL`, `body text NOT NULL`, `published_at timestamptz NULL`, `expires_at timestamptz NULL`, `status text NOT NULL` | date/status checks; index published/expiry |
| `announcement_targets` | `announcement_id uuid NOT NULL`, `target_type text NOT NULL`, `branch_id uuid NULL`, `program_id uuid NULL`, `circle_id uuid NULL`, `role_id uuid NULL` | composite FKs; exactly one target; index target |
| `notifications` | `recipient_id uuid NOT NULL`, `kind text NOT NULL`, `title text NOT NULL`, `body text NOT NULL`, `resource_type text NULL`, `resource_id uuid NULL`, `created_at timestamptz NOT NULL`, `read_at timestamptz NULL` | profile FK; index recipient/read/created |
| `notification_deliveries` | `notification_id uuid NOT NULL`, `channel text NOT NULL`, `provider text NULL`, `status text NOT NULL`, `attempt_count smallint NOT NULL DEFAULT 0`, `last_attempt_at timestamptz NULL`, `provider_message_id text NULL`, `error_code text NULL` | composite FK; channel/status checks; idempotency unique; index status/retry time |
| `notification_preferences` | `user_id uuid NOT NULL`, `kind text NOT NULL`, `channel text NOT NULL`, `enabled boolean NOT NULL` | unique user/kind/channel |
| `conversations` | `kind text NOT NULL`, `student_id uuid NULL`, `created_by uuid NOT NULL`, `created_at timestamptz NOT NULL`, `closed_at timestamptz NULL` | tenant base; composite student FK; index student/time |
| `conversation_participants` | `conversation_id uuid NOT NULL`, `user_id uuid NOT NULL`, `participant_role text NOT NULL`, `joined_at timestamptz NOT NULL`, `left_at timestamptz NULL` | composite conversation FK; unique active membership; index user/conversation |
| `messages` | `conversation_id uuid NOT NULL`, `sender_id uuid NOT NULL`, `body text NOT NULL`, `sent_at timestamptz NOT NULL`, `edited_at timestamptz NULL`, `deleted_at timestamptz NULL` | composite FKs; index conversation/sent_at; edits audited |
| `learning_resources` | `title text NOT NULL`, `description text NULL`, `object_id uuid NULL`, `external_url text NULL`, `visibility text NOT NULL`, `created_by uuid NOT NULL`, `archived_at timestamptz NULL` | require object or URL; private object policy; index visibility |
| `resource_targets` | `resource_id uuid NOT NULL`, `program_id uuid NULL`, `circle_id uuid NULL`, `student_id uuid NULL` | exactly one target; composite FKs; target indexes |
| `assignments` | `resource_id uuid NULL`, `circle_id uuid NOT NULL`, `title text NOT NULL`, `instructions text NULL`, `due_at timestamptz NULL`, `created_by uuid NOT NULL`, `status text NOT NULL` | composite FKs; index circle/due |
| `assignment_submissions` | `assignment_id uuid NOT NULL`, `student_id uuid NOT NULL`, `submitted_at timestamptz NULL`, `object_id uuid NULL`, `text_answer text NULL`, `grade numeric(6,2) NULL`, `feedback text NULL`, `graded_by uuid NULL`, `status text NOT NULL` | unique assignment/student; composite FKs; response non-empty; index student/status |
| `exams` | `circle_id uuid NOT NULL`, `title text NOT NULL`, `starts_at timestamptz NULL`, `max_score numeric(6,2) NOT NULL`, `created_by uuid NOT NULL`, `status text NOT NULL` | composite FK; max >0; index circle/date |
| `exam_attempts` | `exam_id uuid NOT NULL`, `student_id uuid NOT NULL`, `started_at timestamptz NULL`, `submitted_at timestamptz NULL`, `score numeric(6,2) NULL`, `answers jsonb NULL`, `graded_by uuid NULL` | unique exam/student/attempt sequence is required (add `attempt_no smallint NOT NULL`); score/time checks; index student/exam |
| `certificates` | `student_id uuid NOT NULL`, `program_id uuid NULL`, `certificate_number citext NOT NULL`, `issued_at timestamptz NOT NULL`, `issued_by uuid NOT NULL`, `object_id uuid NULL`, `revoked_at timestamptz NULL` | unique number and student/program; composite FKs; index student/date |
| `virtual_meetings` | `class_session_id uuid NOT NULL`, `provider text NOT NULL`, `meeting_url text NOT NULL`, `provider_meeting_id text NULL`, `created_by uuid NOT NULL`, `expires_at timestamptz NULL` | one per session/provider; tenant authorized access; never expose host credentials |
| `storage_objects` | `bucket_id text NOT NULL`, `object_name text NOT NULL`, `owner_id uuid NOT NULL`, `resource_kind text NOT NULL`, `resource_id uuid NULL`, `classification text NOT NULL`, `retention_until timestamptz NULL`, `deleted_at timestamptz NULL` | unique(bucket,object_name); owner/resource indexes; object path is not authorization |

## Audit and transactional integrity

| Table (TenantBase) | Additional columns | Constraints/indexes |
|---|---|---|
| `audit_logs` | `actor_id uuid NULL`, `action text NOT NULL`, `entity_type text NOT NULL`, `entity_id uuid NULL`, `occurred_at timestamptz NOT NULL DEFAULT now()`, `request_id uuid NULL`, `ip_hash text NULL`, `before_data jsonb NULL`, `after_data jsonb NULL`, `reason text NULL` | append-only; no UPDATE/DELETE grant; index center/time, actor/time, entity; redact secrets and sensitive body content |

## Cross-cutting database controls

- Composite tenant FK pattern: child `FOREIGN KEY(center_id, parent_id) REFERENCES parent(center_id,id)`. Make `UNIQUE(center_id,id)` on referenced tenant tables. This prevents cross-center links even if application checks fail.
- Use explicit `CHECK` constraints for finite states, numeric ranges, date/time order, one-of-N targets, and coherent nullable pairs. For transitions and totals spanning rows, use transactional RPC/domain service with row locks and database constraints where possible.
- Partial unique indexes enforce one active enrollment/link/subscription. Index FKs and common RLS predicates, typically `(center_id, branch_id)`, `(center_id, student_id, occurred_at DESC)`, `(center_id, status, due_at)`. Avoid indexing every column; validate with query plans after real workload exists.
- Every list page needs stable pagination order and tenant-scoped indexes. Add trigram/full-text indexes only after Arabic search requirements and normalization are decided.
- Store money in `numeric(12,2)` with ISO currency code and immutable invoice/payment snapshots. Cross-currency allocation is forbidden unless an explicit exchange-rate table and rounding policy are approved.
- `student_surah_progress` is a derived projection with auditable rebuild rules, not an independent claim of mastery. Materialize only after usage evidence.
- Store private files in non-public buckets. Database metadata alone does not grant storage access. Never store secrets, payment card data, access tokens, or full payment payloads in audit JSON.
- `profiles.email/phone` should be normalized before uniqueness. Exact phone normalization and whether contacts may be shared are unresolved.

## Outstanding schema decisions

See `roadmap-and-open-questions.md`: tenant boundary, jurisdiction/retention, child portal eligibility, guardian verification/custody, fee/tax/payment rules, Quran text source/license, notification provider, and AI data handling. Resolve them before migrations. The connected Growth Journal database is unrelated and was not changed.
