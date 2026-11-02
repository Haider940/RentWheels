# RentWheels — Complete Setup Guide

**React · NestJS · Supabase**\
Pakistan edition · English · PKR · Asia/Karachi\
Prepared 1 November 2026

## 1. What you are installing

RentWheels is a single-company rental application with customer, administrator, fleet manager, and driver workspaces. Bundled AI-generated imagery works without external image/font hosts. React provides the interface, NestJS owns pricing and authorization, and Supabase provides authentication and persistent cloud storage. A clearly labeled local demo mode runs without cloud credentials. Payments are simulations; no card details are collected and no money moves.

Repository layout:

- `apps/web`: React, TypeScript, Vite, Lucide icons, responsive dark/gold interface.
- `apps/api`: NestJS API, business rules, file persistence, Supabase adapter, domain tests.
- `supabase/migrations`: initial database schema, authentication profile trigger, concurrency RPC, RLS.
- `tests`: Playwright booking lifecycle and concurrent request checks.
- `docs`: this guide, project documentation, Word versions, and browser screenshots.

## 2. Prerequisites

Use Node.js 24 LTS and npm 11 (tested with Node 24.19.0 and npm 11.9.0), Git, and a current browser. Ports 3001 and 5173 must be available. No Java, Tomcat, MySQL, or Docker is required. Supabase is optional for the demo, required for real accounts. On Windows use PowerShell equivalents for file-copy commands.

## 3. Quick start: local demo

From the repository root:

```sh
npm ci
npm run dev
```

Open the Vite address printed in your own terminal (default port 5173). The API runs on port 3001. Vite forwards `/api` requests to NestJS. The top banner explicitly marks demo mode. Use the header's role selector to explore customer, admin, fleet manager, and driver views. This is intentional demo impersonation, not authentication. Never deploy demo mode publicly.

No `.env` files are needed for demo defaults. To customize:

```sh
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Commands run in each application's working directory, so their `.env` files are read there. Restart the appropriate server after changing environment variables. Browser variables are public and embedded at build time.

## 4. Demo walkthrough

1. As customer, choose pickup/return dates, click Find your drive, and filter by type, model name, or daily budget.
2. Choose an available vehicle. Add a driver, child seat or Wi-Fi, review the line-item quote and refundable deposit, and select a simulated payment method.
3. Confirm the booking. It appears in My bookings and creates an in-app notification.
4. Switch to admin. In Bookings, assign the demo driver to a driver-included rental.
5. Record pickup with nondecreasing odometer, fuel percentage, and condition notes. Then record return with updated readings. Late fees use the server's actual clock.
6. Refund or withhold the deposit after inspection. Reports show completed-rental revenue and utilization; export CSV if desired.
7. Switch to fleet manager to schedule maintenance or record completed service. Overdue or blocked cars cannot be booked.
8. Switch to driver to see only that identity's assigned trips. It cannot change bookings or fleet data.

Date selection follows the browser's device timezone. Stored timestamps are UTC ISO strings. Booking and maintenance display uses Asia/Karachi. Rental days are elapsed 24-hour periods rounded up, independent of midnight.

## 5. Data persistence and safe reset

The demo starts with six vehicles. Successful changes persist atomically in `apps/api/data/state.json`, which is ignored by Git. Processes must be restarted in new cloud tasks; files may survive via environment snapshots. Demo mode supports one API process only. Do not run multiple API replicas against the same file.

To reset, stop the API, back up `apps/api/data/state.json`, then remove or rename that file. Restart the API to get a fresh seed. Do not reset a real Supabase database this way. Automated browser tests create bookings in an isolated temporary file, leaving the regular demo instance untouched.

## 6. Connect Supabase

### Create schema

Create a Supabase project under your own account. Run the entire `supabase/migrations/001_initial.sql` file once in the SQL Editor of a fresh project. The script creates `profiles`, `app_state`, a new-user profile trigger and a service-role-only compare-and-swap function. It deliberately fails on repeated table creation rather than silently modifying existing data. For an existing deployment, apply subsequent versioned migrations instead.

Configure the backend in `apps/api/.env`:

```dotenv
APP_MODE=supabase
PORT=3001
WEB_ORIGIN=http://localhost:5173
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_KEY
```

Enter real keys locally or through secure environment settings, never in chat, Git, screenshots, or documentation. The server requires a Supabase service-role key; do not use a proxy placeholder unless it is actually supported for that project's API destination. Do not expose this key via any `VITE_` variable.

Configure `apps/web/.env`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

The public anon key is intended for the browser, protected by RLS. The service role is never sent to the browser.

Initialize the fleet from the repository root:

```sh
npm run seed -w apps/api
npm run dev
```

The seed uses insert-on-conflict-ignore and preserves existing fleet state. Never replace production data with the demo seed. Check `/api/health` reports `supabase`, then register a customer via Sign in → Create account. If email confirmation is enabled, complete the confirmation flow. Configure Supabase Auth Site URL and allowed redirect URLs for your real frontend origin; configure your email provider for a public deployment.

### Bootstrap the first administrator

Register your own account first. In Supabase SQL Editor, run the following with that account's UUID from Authentication → Users:

```sql
update public.profiles
set role = 'admin'
where id = 'YOUR_REGISTERED_USER_UUID';
```

Sign out and in or refresh the workspace. As administrator, use Pricing & team to assign fleet-manager and driver roles to other registered accounts. Users cannot self-promote; client metadata never determines roles. Self-role changes are blocked in the application to avoid accidental loss of the last administrator. Demo roles do not exist in Supabase.

### Verify access

A customer should see only their own bookings and notifications. A driver should see only assigned trips, without billing details. A fleet manager can operate fleet and pickup/return records; an admin can manage rates, policies, team and reports. Anonymous browser requests cannot read or write the private aggregate table. The backend validates every bearer token with Supabase Auth and retrieves roles from `profiles`.

## 7. Commands and validation

```sh
npm test
npm run build
npm run dev
```

The domain suite contains 10 independent tests for availability, pricing, cancellation, permissions, maintenance, driver conflicts and rental lifecycle. Build compiles both packages and bundles the frontend.

Browser verification requires Chromium; the test runner starts dedicated local servers on ports 3002 and 5174 with a unique temporary demo data file:

```sh
npx playwright install chromium
npm run test:e2e
```

On the supplied cloud machine, system Chromium is available at `/usr/bin/chromium`, so browser downloads are unnecessary. The configuration auto-selects that path when installed; elsewhere Playwright uses its bundled Chromium. Set `CHROMIUM_PATH` to override. Linux browser dependencies may require `npx playwright install --with-deps chromium` in your own machine or CI image. The isolated browser-test dataset does not modify your regular demo data. Ensure ports 3002 and 5174 are free.

## 8. Production build and hosting

Run `npm ci` and `npm run build`. Serve `apps/web/dist` with a static host configured for your frontend origin. Start the compiled API with `npm run start -w apps/api`; its working directory must be `apps/api` so `.env` resolves correctly. Put an HTTPS reverse proxy in front of the API and forward the same-origin `/api` path. Vite's development proxy is not included in the production build. Configure `WEB_ORIGIN` for the exact frontend origin and set API environment variables securely. Use Supabase mode for public hosting; verify email configuration, access controls and backup policy before release.

The Supabase adapter uses a version-checked atomic update. Across API replicas, simultaneous mutations against the same version cannot both succeed; the losing request receives a refresh/retry error. Do not blindly retry a payment action against a real gateway without idempotency keys. This project has only simulated payments.

## 9. Cloud environment reuse

Use the existing checkout at `/workspace/RentWheels`. Cloud tasks are already isolated; do not create Git worktrees unless explicitly requested. Install using `npm ci`. Restart `npm run dev` in each new task, inspect API logs, check `/api/health`, and request `/api/catalog`. A PID or open port alone is insufficient verification. Development servers and sessions do not survive snapshots reliably.

Required network destinations for setup include npm registries and the platform's GitHub proxy. Supabase mode additionally requires your exact project hostname. Use environment settings to add that hostname if restricted networking denies it. Never bypass the session proxy or disable TLS verification.

## 10. Troubleshooting

- **Blank page / API unavailable:** inspect both terminals, verify ports and Vite's `/api` forwarding, and request `/api/health` and `/api/catalog`.
- **Unexpected demo mode:** place `APP_MODE=supabase` in the backend environment and restart Nest. Failures in Supabase mode are not silently downgraded to demo.
- **Missing relation / empty fleet:** apply migration, then run the seed. Check project URL and service-role key belong to the same project.
- **Profile missing:** create schema before registering; for preexisting accounts, insert matching profile rows as a trusted administrator.
- **No confirmation email:** inspect Supabase Auth email settings, rate limits and provider delivery. Do not treat sign-up success as confirmed login.
- **Vehicle unavailable:** check overlap, active overdue rental, maintenance block, deactivation and service thresholds. Complete service only after the active rental returns.
- **Stale availability:** refresh the search; confirmation always performs the authoritative server check.
- **Concurrent state conflict:** refresh the workspace, review the current booking and retry only the intended operation.
- **Date mismatch:** selectors use device local time while booking records display Pakistan time.
- **Service interval reached:** logging completed service resets the odometer/date baseline and completes scheduled blocks. Do not mark service completed before actual work.

## 11. Scope and release limits

Supabase integration is implemented but requires your project configuration and live validation. Notifications are in-app, with return reminders computed when the workspace is loaded; there is no email/SMS delivery or background scheduler. Demo payments, refunds and deposits are records, not money transfers. The aggregate storage is optimized for a semester demonstration, not normalized reporting at large scale. Performance at 500 vehicles has not been benchmarked. See the project document for design tradeoffs and future work.

## 12. Regenerate the Word documents

Install Pandoc and Python 3 with `python-docx` (`python -m pip install python-docx`), then run `scripts/create-docs.sh` from the repository root. The script converts the two Markdown sources and applies the document styles. Diagram source files are included in `docs/*.dot`; Graphviz is required only if you change and regenerate those diagrams. Word documents can be read without any of these development tools.
