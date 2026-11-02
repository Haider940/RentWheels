# RentWheels — Project Documentation

**Car Rental & Management System**\
Haider Ali · F24-072-5B\
Software Engineering / Design Patterns · Individual semester project\
Implementation edition: 1 November 2026

## 1. Executive summary

RentWheels supports the rental lifecycle for one Pakistani car-rental operator. Customers find and reserve vehicles with transparent charges, administrators manage commercial policies and team access, fleet managers maintain vehicles and record handovers, and drivers view assigned trips. The system addresses double bookings, unclear billing, overdue service and missing pickup/return records.

The supplied proposal is requirements reference material. The user's explicit choice replaces its Java/JSP/Tomcat/MySQL implementation with React, NestJS and Supabase. Its central business rules remain: conflict-free reservations, independent price calculation, maintenance-aware availability, simulated payments and role-based workspaces. The selected visual direction is dark luxury with gold accents and cinematic vehicle imagery. The current implementation is an educational application with explicit limits, not a claim of production certification.

## 2. Confirmed decisions and defaults

- Scope: customer, admin, fleet manager, driver, booking, fleet, maintenance, reports, simulated payments.
- Locale: English, PKR, Pakistan display time; single Lahore pickup location.
- Delivery: runnable local demo plus configurable Supabase integration; two Word documents with Markdown sources.
- Billing: elapsed 24-hour rental days rounded up, PKR 10,000 refundable deposit, PKR 1,000 per started late hour.
- Optional driver: PKR 2,500/day; child seat PKR 500/day; Wi-Fi PKR 300/day.
- Weekly pricing: 10% rental discount from seven days; initial seasonal multiplier 1.0.
- Cancellation: full refund with at least 24 hours' notice; otherwise 80% of rental charges plus the deposit. These defaults were proposed in questions and remain configurable by the administrator.
- Maintenance: due at 5,000 km or 90 elapsed days since last logged service; either threshold blocks new bookings.
- Payment choices: cash, bank transfer, card and mobile wallet, all simulations.

Student attribution is retained from the proposal and can be edited in this document before submission.

## 3. Stakeholders and use cases

| Role          | Main actions                                                               | Scope                               |
| ------------- | -------------------------------------------------------------------------- | ----------------------------------- |
| Visitor       | Browse vehicles, search dates and inspect prices                           | Public active catalog               |
| Customer      | Register/sign in, quote, book, cancel, view notifications/history          | Own reservations                    |
| Administrator | Fleet/rates/policies, all bookings, driver assignment, reports, team roles | Operator-wide                       |
| Fleet manager | Fleet, maintenance, pickup/return, deposit settlement                      | Operational data                    |
| Driver        | Read assigned trip time and vehicle                                        | Own assignments; no billing details |

Mechanic and accountant tasks are represented through fleet-manager and administrator roles, as permitted by the proposal. There is no independent mechanic/accountant login or multi-company tenancy.

## 4. Requirements traceability

| ID   | Requirement                                           | Implementation and evidence                                                                                          |
| ---- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| FR1  | Reject overlapping reservations or maintenance blocks | Half-open date ranges; authoritative mutation checks; queue plus cloud version check; unit and concurrent HTTP tests |
| FR2  | Transparent pricing                                   | Server quote, season multiplier, duration, extras, weekly discount, driver, deposit; browser line items              |
| FR3  | Registration, login, filtering, booking               | Supabase Auth path; type/name/date/budget search; demo identity path without credentials                             |
| FR4  | Vehicle/rate administration                           | Add, edit name/type/rate, activate/deactivate; configurable extra/driver tariffs in pricing settings                 |
| FR5  | Pickup/return evidence                                | Odometer, fuel percentage, condition/damage notes, timestamps retained per booking                                   |
| FR6  | Automatic late fee                                    | Completed return calculates started extra hours using server clock                                                   |
| FR7  | Service thresholds                                    | Mileage/date checks block booking; service logging resets baselines                                                  |
| FR8  | Payments and deposits                                 | Method recorded at booking; held, refund pending, refunded, withheld deposit lifecycle; no gateway                   |
| FR9  | Confirmation and 24h reminder                         | In-app confirmation history and computed reminders; no outbound delivery or scheduled worker                         |
| FR10 | Role restrictions                                     | Server token validation, trusted profile role, read filtering and mutation role checks                               |
| FR11 | Revenue and utilization                               | Date filters, vehicle breakdown and CSV export; completed rentals exclude refundable deposits                        |
| FR12 | Cancellation                                          | Configurable notice/refund policies, ownership checks and immediate release                                          |
| FR13 | Driver assignment                                     | Admin assigns existing driver to driver-included booking; overlap rejected                                           |

## 5. Architecture

```text
Browser
  React / Vite / TypeScript
    Catalog, quote dialog, role workspaces
                 |
          same-origin /api
                 |
  NestJS controllers + domain rules
    Authentication -> role checks -> load state
    Availability / pricing / lifecycle / maintenance
                 |
       +---------+----------+
       |                    |
  Local demo            Supabase mode
  JSON file             Auth + profiles
  One process           Private app_state + atomic RPC
```

`apps/api/src/domain.ts` is the business-rule boundary. It does not depend on React, HTTP or Supabase. `main.ts` adapts requests, authenticates, serializes state operations and persists successful changes. `apps/web/src/main.tsx` supplies customer and staff views. In Supabase mode the browser authenticates with a public anon key and sends an access token to Nest. Nest validates the token using Supabase Auth and reads the server-controlled profile role. No frontend selector can elevate a Supabase user.

The Nest controller is an application facade over domain operations. Pricing and availability are pure functions for testability. Persistence is selected at runtime and never silently falls back when cloud configuration fails.

![Application architecture](architecture.png){width=5.8in}

## 6. Data model and storage decision

### Logical entities

| Entity        | Important fields                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Profile       | Auth user UUID, display name, trusted role                                                                                     |
| Vehicle       | ID, name, category, rate, seats, transmission, plate, mileage, service baseline/date, active                                   |
| Booking       | ID, customer ID, vehicle ID, start/end, status, extras, driver flag/assignment, quoted charges, payment method, deposit status |
| Pickup/Return | Mileage, fuel, condition notes, actual time; return has late hours/penalty                                                     |
| Maintenance   | ID, vehicle ID, interval, notes, completed flag, serviced mileage                                                              |
| Notification  | ID, owner, booking ID, message, creation time                                                                                  |
| Policies      | Deposit, late hourly fee, season multiplier, weekly discount, cancellation notice/refund                                       |

```text
Auth User 1 -- 1 Profile
Customer 1 -- * Booking * -- 1 Vehicle
Driver   1 -- * Booking (optional assignment)
Vehicle  1 -- * Maintenance
Booking  1 -- 0..1 Pickup
Booking  1 -- 0..1 Return
Customer 1 -- * Notification
```

![Logical entity relationships — stored inside the versioned aggregate](data-model.png){width=6.1in}

### Physical implementation

`profiles` is relational with a foreign key to Supabase Auth. `app_state` contains one versioned JSONB aggregate for this operator. Bookings, vehicles, maintenance and notifications are logically linked by IDs inside that aggregate. A server-only `save_rentwheels_state` function atomically updates the payload only when the expected version matches. All browser access to that aggregate is denied by RLS and explicit grants.

This differs from the proposal's normalized relational model. The choice makes the educational demo and cloud mode share one domain model and guarantees one atomic save for interdependent changes. Tradeoffs are a global write bottleneck, full-aggregate reads, no SQL foreign keys inside JSON, and limited analytics scalability. A normalized production migration should use separate vehicle, booking, payment, maintenance and event tables with PostgreSQL range exclusion constraints and explicit transactions. That migration is future work; this report does not claim normalization or a 500-vehicle benchmark.

## 7. Booking and availability rules

A booking interval is `[start, end)`: return at exactly the next pickup time does not itself overlap. Invalid or reversed dates fail. Pickup must be in the future at reservation time. Confirmed and active bookings occupy their quoted intervals; an active overdue rental additionally blocks future availability until it is returned. Deactivated vehicles, overdue service and unfinished overlapping maintenance blocks are unavailable.

The client search is advisory. The server repeats the authoritative availability check immediately before creating the booking. The quote and simulated payment record are saved in the same aggregate operation. Local demo mutations are queued and saved by temporary-file rename. Cloud writes compare versions: one competing writer wins and others are rejected with a refresh/retry message. The same pattern serializes driver assignments.

Pickup requires a confirmed booking, valid service status, no other active rental for that vehicle, and no overlapping maintenance block. Pickup and return require fuel in 0–100 and a nondecreasing odometer. Return changes status to completed, records the actual condition, calculates late fees and marks the deposit pending inspection. It does not silently resolve the next customer's booking or promise a substitute vehicle. An operator must contact affected customers and cancel/rebook explicitly.

Lifecycle:

```text
confirmed -> active -> completed
    |
    +------> cancelled

held deposit -> refund_pending -> refunded OR withheld
cancelled booking -> deposit refunded (simulated)
```

## 8. Pricing and accounting

For a duration of `D` days rounded upward:

```text
rental = D × daily rate × season multiplier
weekly discount = rental × discount percent, when D >= 7
extras = D × (selected daily extra tariffs)
driver = D × 2,500 when selected
total = rental - discount + extras + driver + security deposit
late penalty = ceil(positive actual delay in hours) × hourly late fee
```

Money is displayed in PKR. No taxes, insurance premium or real processor fees are calculated. Quoted amounts are retained with the booking when rates later change. Cancellation and late-return rules use the policy in force when the operation occurs; production contract terms should snapshot those rules too. Discounts use rounded whole-rupee amounts. The current implementation uses JavaScript numeric arithmetic, so a production finance system should standardize integer minor units and rounding across all line items.

Example: seven days at PKR 22,000 with season 1.2, 10% discount, driver and both extras yields rental 184,800, discount 18,480, extras 5,600, driver 17,500, deposit 10,000, total PKR 199,420. This example is tested.

Reports recognize completed rentals at return time and exclude deposits from rental revenue. Utilization measures reserved hours overlapping the chosen window, capped at 100%. The default utilization window is the previous 30 days; date inputs use Pakistan calendar boundaries. Revenue without filters covers all completed records. CSV contains the vehicle breakdown, not a general ledger. Held deposits are a current balance independent of the date filter.

## 9. Maintenance and dependencies

Reaching 5,000 km or 90 days triggers service due. A future maintenance block also removes overlapping availability. Maintenance cannot be scheduled over confirmed/active bookings; staff must resolve those reservations first. Completed service cannot be logged while the car is on an active rental. Logging service records notes/mileage, resets thresholds and completes outstanding blocks.

There is no live telemetry: mileage changes through staff handover records. Maintenance due can therefore only reflect recorded mileage and elapsed time. A late return can make later rentals unavailable, but automatic substitute selection and customer communications remain operator decisions.

## 10. Design-pattern mapping

The React presentation, Nest controller and domain layer follow MVC-style separation. `BookingFacade` gives HTTP callers one entry point to availability, pricing, payment and notification coordination. `SeasonalPricing` and `LongStayDiscount` implement the `PricingStrategy` interface. `VehicleFactory` selects category-specific defaults, while `PaymentFactory` validates and produces a simulated payment descriptor. `BookingEvents` implements synchronous Observer subscriptions for notification persistence. The Supabase client and mutation queue are module singletons per process; Supabase manages its own database connection pooling.

The Observer is intentionally synchronous so the in-app notification and booking commit atomically together. External email delivery would require a durable outbox and asynchronous retrying subscriber. Factory products are TypeScript objects rather than the Java inheritance tree from the proposal. These adaptations preserve the patterns' responsibilities without introducing a raw singleton database connection.

## 11. Security and privacy

Supabase Auth handles password hashing and token issuance. New accounts receive customer profiles regardless of submitted role metadata. Browser RLS permits users to read only their own profile; role updates occur only through the authorized backend. Only the server service-role key can access aggregate persistence or the compare-and-swap function. Never expose that key in frontend variables.

The backend filters customer booking/history/notifications and driver assignments. Driver response records omit prices, deposit state and condition logs. Staff capabilities are checked again for every mutation. Customer cancellation requires ownership, except administrator actions. Demo mode intentionally permits header-based role simulation and must remain local/private.

Remaining public-release hardening includes rate limits, structured DTO validation and length limits, audit events for every staff action, CSP/security headers, account recovery UX, normalized database constraints, gateway idempotency, background delivery retries, monitoring and load tests. Do not deploy the demo as a real customer service without addressing these items.

## 12. Testing and acceptance

The existing automated checks cover:

1. Overlap rejection and adjacent interval acceptance.
2. Seasonal/weekly pricing, extras, driver and deposit arithmetic.
3. Mileage/date service thresholds and restoration after service.
4. Maintenance scheduling and availability blocks.
5. Cancellation ownership, release and early full refund.
6. Late cancellation partial refund.
7. Role restrictions on fleet, pricing and booking actions.
8. Pickup/return lifecycle, odometer validation, late penalty and deposit settlement.
9. Conflicting driver assignments.
10. Invalid date and policy inputs.

Playwright covers customer reservation, admin driver assignment, pickup, return and deposit settlement, reports, driver visibility, mobile/desktop layout, browser exceptions and simultaneous HTTP booking requests. Browser tests use isolated demo servers/data. Both frontend and API must build successfully. See `docs/VALIDATION.md` for the final executed results.

Supabase SQL, authentication and cloud concurrency require a configured live project before they can be marked validated. There is no claim of live email delivery, payment processing, 500-vehicle performance or published deployment.

## 13. Non-functional assessment

| Attribute       | Current evidence                                                         | Limit                                                        |
| --------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Correctness     | Domain and browser lifecycle tests                                       | More boundary/property tests advisable                       |
| Concurrency     | Serialized demo writes; version-checked Supabase RPC                     | Cloud contention not exercised live                          |
| Security        | Server role checks, token validation, private RLS tables                 | Public deployment hardening outstanding                      |
| Usability       | Responsive UI, labeled forms, focus states, Escape/focus-trapped dialogs | No user study or full accessibility audit                    |
| Maintainability | Separate domain and persistence/HTTP layer, TypeScript                   | Frontend should be split into feature components as it grows |
| Performance     | Local functional workflow                                                | Proposal's 3-second/500-vehicle target unbenchmarked         |
| Reliability     | Atomic local save; atomic cloud version update                           | Single-operator aggregate and no event delivery retries      |

## 14. Deliverables and next steps

Delivered source includes the React frontend, NestJS backend, Supabase migration/seed, configurable defaults, tests and setup documentation. The Word and Markdown documents describe what exists and how to reproduce it. UI imagery is generated locally and illustrative and must not be used as evidence of actual rental inventory.

Before submission, confirm student details, review the policy defaults, configure and validate a Supabase project, and review whether the assessment requires a fully normalized physical schema. Before public operation, replace simulated financial records with a reviewed payment integration, add operational audit trails, outbound reminders, backups, load testing and incident handling.

## 15. References

- User-supplied `CarRentalManagementSystem_HaiderAli_Proposal.docx`, requirements and semester-project context.
- React: https://react.dev/
- NestJS: https://docs.nestjs.com/
- Supabase Auth and PostgreSQL RLS: https://supabase.com/docs/
- Playwright: https://playwright.dev/

The proposal's competitor comparison is not reproduced as verified research; it requires current independent checking before an academic submission.
