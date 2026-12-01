# Master Prompt Traceability

This map ties the supplied WAED master prompt to design modules, schema, screens, and delivery phases. Detailed data columns live in database-schema.md; screens and flows in flows-and-sitemap.md. Phase numbering: P0 foundations, P1 core operations, P2 learning/portals, P3 finance/communications/reporting, P4 integrations/AI and scale. No phase has been implemented.

| Requirement from prompt | Design module / tables | Pages | Phase |
|---|---|---|---|
| Multi-center SaaS and center/branch setup | centers, center_settings, branches, departments, academic_terms | center setup, branches, departments, terms | P0 |
| Authentication | profiles, center_memberships, Supabase Auth | sign-in, recovery, center selection | P0 |
| RBAC and scoped access | roles, permissions, role_permissions, membership_role_assignments, access_scopes | users, roles, scopes | P0 |
| Student management | student_profiles, guardian_student_links, program_enrollments | student list/profile | P1 |
| Teacher/staff management | staff_members, teacher_profiles, teacher_evaluations | staff directory/profile | P1 |
| Quran circles/groups | programs, circles, circle_memberships, circle_staff_assignments, circle_schedules | programs/circles, roster, schedule | P1 |
| Session management | class_sessions, virtual_meetings | session calendar/detail | P1 |
| Attendance, absences, lateness | attendance_records, support requests/notes | session attendance, student history, parent portal | P1 |
| Quran memorization, review, recitation, mistakes | learning_plans, learning_plan_items, quran_sessions, segments, errors, surah progress, Quran catalog | learning plan, Quran timeline, session entry | P2 |
| Student monthly evaluations | evaluation_rubrics, criteria, student_evaluations, evaluation_scores | rubric editor, evaluation form/history | P2 |
| Supervisor visits and teacher performance | supervision_visits, visit scores, follow_up_actions, teacher_evaluations | visit review, follow-ups, staff evaluation | P2 |
| Parent portal | guardians, links, student reports, attendance, invoices, requests | linked children, progress, reports, finance, requests | P2 |
| Student portal | student_portal_accounts, assignments, submissions, exams, attempts, certificates | schedule, resources, tasks, results | P2 |
| Subscriptions and recurring fees | fee_plans, student_subscriptions | fee plans, student billing | P3 |
| Discounts and waivers | discounts, subscription_adjustments | discount approvals | P3 |
| Invoices, payments, receipts, refunds | invoices/items, payments/allocations, receipts, refunds | billing, payments, receipt, refund approval | P3 |
| Expenses and finance reporting | expenses | expense entry, finance reports | P3 |
| Staff tasks | tasks, task_comments | my tasks, team board | P2 |
| Support requests | support_requests, support_request_messages | parent submission, staff queue | P2 |
| Announcements and messages | announcements/targets, conversations/participants/messages | announcements, inbox | P3 |
| Notifications | notifications, notification_deliveries, notification_preferences | notification center, preferences | P3 |
| Reports and analytics | student_reports plus queries over real source records | attendance, progress, enrollment, finance, workload reports | P3 |
| Audit logs | audit_logs | restricted audit log/search | P0 foundational, views P3 |
| Private documents and resources | storage_objects, learning_resources, resource_targets | student documents, resource library | P2 |
| Online learning/provider meetings | assignments, exams, virtual_meetings | online session links and learning pages | P2 |
| AI support / future AI | no AI execution tables in initial model; source data is existing learning records | explicit opt-in assistance, if approved | P4 |
| Arabic-first RTL, responsive UI | UI architecture and design system | all pages | P0 foundation, delivered incrementally |
| Loading/error/empty states and accessibility | shared UI patterns and acceptance criteria | all pages/forms | each relevant phase |
| Performance and maintainability | modular monolith, query indexes, typed service layer | all features | P0 guardrails, ongoing |
| Unit, integration, E2E tests | phase-specific verification strategy | build pipeline, no customer page | each phase |
| No fake reporting data | source-record-derived reports, audit-able snapshots | reporting pages | P3 |
| No frontend secrets | security design, Edge Functions for trusted calls | no UI display | P0 |
| RLS and privacy | policy design on every exposed entity and private storage | all scoped screens | P0, policies before each entity release |
| Staged review; no automatic phase advance | delivery governance | review checkpoint | every phase |

## Gaps in the supplied prompt that require product decisions

The prompt provides module names and quality constraints but does not specify exact workflows, fields, legal jurisdiction, fee and tax rules, Quran data provenance, parent verification, notification vendors, detailed report formulas, or acceptance thresholds. These are called out as open questions in roadmap-and-open-questions.md. A proposed entity does not imply final approval of its exact workflow.

