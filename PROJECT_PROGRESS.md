# Project Progress

## Completed stages

- **Stage 1 – Inspection and planning:** Reviewed the current workspace and Git state, and locally extracted both reference PDFs for requirements analysis.
- Confirmed `main` is connected to the private GitHub repository. The two original PDFs remain local and are ignored by Git.
- The Milestone 1 report contains the business scenario, research, eight-entity model, relationships, relational schema, and 3NF discussion.

## Current stage

- **Stage 2 – PostgreSQL:** Planned; implementation is waiting on the policy clarifications in [the implementation plan](docs/IMPLEMENTATION_PLAN.md).
- No application modules are implemented yet.

## Remaining work

1. Implement and test the PostgreSQL schema, constraints, supporting tables, triggers, stored procedures, views, and fictional seed data.
2. Build the Express API, PostgreSQL access, session authentication, role authorization, validation, and automated endpoint tests.
3. Build the React/Vite application, role-specific screens, API integration, charts, and CSV exports.
4. Run end-to-end workflow and access-control tests; resolve failures.
5. Complete database, screen/query, workflow, and UI documentation; update the README with setup and demo-account instructions.
6. Prepare the required SQL script, runnable code archive, final report, and application demonstration materials. The interview recording remains a separate course deliverable and will not be published by this project.

## Implemented modules

- None. Repository setup currently contains only the README and `.gitignore`.

## Known issues and decisions pending

- Payroll day-rate and explicit-absence treatment need confirmation.
- The official teacher start time is not in the reference material and needs confirmation.
- The Grade 1 failed-admission-test case needs a defined outcome.
- See the implementation plan for the proposed safe defaults.

## Testing status

- Workspace, Git tracking, and reference-file ignore rules verified.
- Database and application tests have not started because implementation has not started.
