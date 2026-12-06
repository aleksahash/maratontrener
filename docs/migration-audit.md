# Maraton trener migration audit

## Baseline

The supplied source uses Node.js 24, native HTTP and SQLite, three server-served HTML pages, one DOM script, and shared JavaScript planner rules. The imported snapshot is commit `35a678b`. The supplied folder contained neither Git metadata nor the Git bundle described in its README.

The two existing tests passed on Node.js 24.13.0. They cover generation and tapering, and an HTTP integration flow for pages, validation, account isolation, and SQLite CRUD.

## Features to preserve

| Surface | Behavior |
| --- | --- |
| `/` | Show today's scheduled activity, progress, current-plan link, city selection and Open-Meteo weather. Race weather uses Belgrade and appears within the existing forecast window. |
| `/novi-plan` | Validate the date, race distance, level, starting distance, pace, training days, and long-run selection. Generate the plan using the signed-in username. |
| `/moj-plan?id=…` | Select a plan, inspect its weekly schedule and target pace, rename or delete it, log or edit results, substitute squats for eligible easy sessions, add today's unscheduled activity, and remove activity results. Keep progress, distance, XP, and badges accurate. |
| Account dialog | Register, log in and log out. `/nalog` opens the dialog through a redirect. Sessions use HTTP-only cookies and expire after seven days. Registration can claim older plans from the legacy cookie. |
| Planner | Retain all four distances, Serbian Latin copy, Belgrade date handling, preferred long-run day, partial weeks, distance progression, and tapering. Preserve already stored schedules. |

## Contracts and storage

- Keep the `/api/planovi` and `/api/planovi/:id` contracts, nested `/treninzi` routes, and the `?zapis=1` distinction between clearing a result and deleting a workout. Ownership checks span the plan and nested activity routes.
- Keep `GET` and `POST /api/profil`, the `GET /api/nalog` alias, and the legacy `/api/prijava`, `/api/registracija`, and `/api/odjava` endpoints.
- Keep the SQLite schema, existing add-column migrations, unique workout dates per plan, cascading delete, and transactional plan creation and legacy ownership transfer. Preserve the `DB_PATH` setting and default database location.
- The README mentions editing the plan city, but the actual API updates only the name. The form and forecast behavior distinguish the selected local weather city from the fixed race city of Belgrade.
- The inspected app has no document upload, Markdown surface, DOCX/PDF parser, or browser persistence. Document integrations need a defined user-facing purpose. SQLite is the current persistence layer.

## Design and coverage

- Preserve the hero image and existing color tokens: background `#0a101e`, panel `#111b2d`, border `#35445b`, text `#f2f5fa`, muted text `#b3bfd1`, yellow `#ffc107`, orange `#ff6b35`, and ink `#151410`.
- Keep existing visible keyboard focus, native dialog behavior, and responsive layouts. Browser checks should cover focus and form errors, mobile widths, weather failures, and account and training workflows.
- Keep server checks for cross-site API requests, JSON limits, session and ownership checks, and response headers while moving routing to Express. Exercise an older SQLite schema and use controlled weather responses in automated tests.
