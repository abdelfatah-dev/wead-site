# WAED — Phase 1 Design Package

**Status:** architecture and requirements review draft. This folder contains documentation only; no application code or database migrations were added as part of this package.

## Project and database inspection

- The actual frontend project was found at C:\Users\CompuMarts\OneDrive\Desktop\waed-site (React 19, Vite, React Router). It has a parent portal shell and a partially implemented “My Children” experience.
- The working tree already contains uncommitted edits and untracked UI files in src/; these were not overwritten. The reviewed interface currently reads local static fixtures through src/data/ and src/services/portalService.js. No Supabase client, database migrations, schema, or server-side authorization was found.
- A second folder C:\Users\CompuMarts\OneDrive\Desktop\waed site also exists and contains a copy of the frontend. Confirm which folder is the canonical project before implementation or deployment.
- The only existing connected Supabase project is growth-journal (PostgreSQL 17, healthy), with habit/discovery data unrelated to WAED. It was not modified. The schema in this documentation is a proposal only; the user clarified that a collaborator owns WAED backend/database work, so it must be reconciled with that implementation before adoption.
- The full WAED master prompt was reviewed and mapped to requirements, modules, tables, screens, and phases.

## Documents

1. PRD.md — product scope, actors, functional and non-functional requirements.
2. system-architecture.md — current-state findings, proposed boundaries, diagrams, repository direction.
3. database-schema.md — proposed PostgreSQL tables, columns, keys, constraints, indexes.
4. ERD.md — entity relationships with cardinalities, split into readable domains.
5. security-and-authorization.md — role/scope model, family privacy, RLS and storage strategy.
6. flows-and-sitemap.md — page map and principal workflows.
7. requirements-traceability.md — prompt requirement → module → tables → pages → delivery phase.
8. roadmap-and-open-questions.md — staged delivery, edge cases, assumptions, unresolved decisions.

## Review boundary

This is a proposed design, not an applied schema. Do not connect the prototype to the unrelated Growth Journal database. Confirm the canonical frontend folder and coordinate the API contract with the backend collaborator. No Supabase project or WAED database was created by this review.

