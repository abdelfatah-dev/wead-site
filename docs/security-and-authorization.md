# Security and Authorization Design

## Trust boundaries

- Supabase Auth authenticates a user; the signed JWT supplies auth.uid() identity. Authorization comes from database membership, active role assignments, access scopes, and verified family links. Never trust user-editable JWT metadata or client-supplied center_id as proof of access.
- React visibility checks improve usability only. Every read/write path must be authorized by PostgreSQL RLS and, for trusted external actions, a narrow Edge Function. Never place Supabase service-role secrets in the browser.
- The platform operator role is separate from center staff roles. Routine support has no tenant student access. Exceptional access requires explicit reason, time-limited grant, audited access, and a revocation path.

## Role versus scope

Roles define allowed actions (for example student.read, attendance.record, payment.refund.approve). Scopes define which records those actions apply to: center, branch, department, program, circle, or an explicitly linked student. A user can hold multiple roles with different scopes. Effective access is the intersection of permission and scope, plus row-specific privacy conditions.

Baseline roles are center owner/admin, academic manager, supervisor, teacher, finance operator, support staff, guardian, and learner. This list is a proposal, not a grant of broad access. Use a permission catalog and audited assignments, not hardcoded role-name checks scattered in UI.

## Family and minor privacy

- guardian_student_links is the authoritative portal boundary. Validate active date, verification, revocation, center match, and individual permissions on every request.
- The guardian sees academic data only when can_view_academic permits it; financial data only with can_view_finance; absence notes and support requests require their dedicated flags.
- Do not assume every legal guardian can view every child or financial record. Keep relationship, custody restrictions, verification evidence, and revocation operationally auditable. Conflict escalation policy is an open decision.
- Student portal accounts are optional and explicitly enabled. Age/consent policy is unresolved; until approved, do not infer an independent login right from a student row.
- Separate internal staff notes from parent-facing summaries. Default-deny parent access to staff evaluations, medical details, internal notes, private teacher comments, other students, staff directories, and unrestricted exports.
- Minimize sensitive collection. Medical alerts and addresses should be narrowly available to named staff roles with a valid student scope; avoid placing them in broad dashboard payloads or audit snapshots.

## RLS plan

Enable RLS for every table exposed through Supabase Data API. Use policies for SELECT, INSERT, UPDATE, and DELETE independently; updates need both row visibility (USING) and allowed resulting state (WITH CHECK). Start from deny; grant only the operations required by the workflow.

For tenant tables, every policy must establish:
1. Authenticated principal has an active center membership.
2. The row's center matches the authorized center.
3. The principal has a permission for the requested action.
4. The row matches one of that membership's active scopes.
5. Any special condition holds (for example assignment to the teacher, verified guardian link, published parent report, or unposted invoice).

Tenant composite FKs prevent cross-center relationships independently of RLS. Do not allow clients to set audit actor or payment approval fields without server-side validation.

Authorization helpers should normally be SECURITY INVOKER. If a narrowly-scoped SECURITY DEFINER helper is unavoidable to avoid recursive RLS checks, place it outside exposed schemas, set a fixed safe search_path, schema-qualify objects, validate auth.uid() inside, revoke default/public execute, grant only intended calls, and test cross-tenant and unauthenticated cases. Views must use security_invoker=true where supported; otherwise expose only a reviewed RPC.

## Storage and integrations

- Use private buckets. Object policies must validate center, owner, classification, resource target, and current scope; an unpredictable path or signed URL is not a substitute for authorization. Use short-lived signed URLs only after an authorized lookup.
- Payment provider secrets and webhook verification live in Edge Functions/server-side secret storage. Verify signatures, use idempotency keys, and persist minimal provider references, not card data.
- Meeting links and host controls are restricted to assigned staff; guardians/students receive only participant links for their session.
- Notification jobs should resolve recipients from current authorization at send time, respect preferences and consent, retry idempotently, and record delivery outcomes.

## Audit, lifecycle, and operational controls

Audit privileged reads where required by policy, all role/scope changes, sensitive record access, exports, student/guardian link changes, financial posting/refund, and security-sensitive state transitions. Audit records are append-only. Exclude passwords, tokens, full payment payloads, and unnecessary private text. Define log retention and access.

Use soft archival for operational master data; preserve financial, attendance, learning, and audit history. Account deletion/deactivation must revoke sessions and links while following jurisdiction-specific retention requirements. Backups, restore drills, incident response, and retention periods need explicit owners.

## Required policy verification before release

Test anonymous access, cross-center access, same-center wrong branch, teacher assigned versus unassigned circle, parent active versus revoked guardian link, each portal permission flag, unpublished versus published report, internal notes, sensitive files, financial approval separation, and mutation attempts that forge center/actor/status fields. These tests belong to implementation phases; no policies have been created in this design phase.

