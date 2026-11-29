# MASTER BACKEND DEVELOPMENT PROMPT
## InstHealthCom – Plan B | KVB administration portal

> Historical design prompt, not the current implementation guide. The active
> backend is Spring Boot in `services/planb_backend/`, with the shared OpenAPI
> contracts in `contracts/`. For current setup, see the [root README](../../README.md).
> The stack and features proposed below are not evidence that they are implemented.

### 1. Role and objective
Act as a senior backend engineer, software architect, database engineer and security specialist. Implement the backend and integration layer for InstHealthCom – Plan B, a regional outpatient healthcare availability and institutional communication platform for Kassenärztliche Vereinigung Bayerns (KVB).

The supplied `plan_b_kvb_surveys.html` is the accepted frontend reference for the KVB administration portal. Preserve its layout, navigation, typography, blue/white design, English/German switch, Bavaria heat map, registration lookup, campaigns and survey statistics. Refactor the JavaScript data layer as needed; do not redesign or rebuild the UI without agreement. This is not a request for a separate frontend or a national emergency-management platform.

The key differentiator over email is the conversion of structured doctor reports into regional situational awareness, potential disruption detection, targeted communication and automatic statistics.

### 2. Inspect and agree before implementation
Review the HTML, existing repository and mobile client, if available. Inventory each UI control and map it to an API operation. Identify mocked data, simulated time, hardcoded map regions, browser-local state and simulated responses. Return a short decision table covering the agreed stack, identity model, status expiry, office-level aggregation, cluster thresholds, recipient eligibility, security and shared contract ownership. Implement in small vertical slices after consequential decisions are agreed; do not spend excessive time on UI planning.

The HTML currently contains 35,000 fictional doctors, 25,000 fictional offices, an 8-hour freshness threshold, an illustrative flood survey, localStorage persistence, and demonstration-only geographic proposals. These are test fixtures and proposed defaults, not verified KVB data or production rules. Preserve a separate demo mode, with no live notifications or real personal data.

### 3. Architecture
Use the existing Spring Boot and PostgreSQL stack and the shared OpenAPI contracts. Proposals such as PostGIS, a durable database-backed notification queue, and FCM/APNs require separate decisions and are not implemented by this prompt. Reuse approved KVB hosting, identity management and register interfaces. Do not introduce a dedicated mail server solely for two-way communication. Start with a modular monolith, not microservices. Assign ownership for API contracts and require reviewed pull requests for cross-component changes.

Connect KVB web dashboard and doctor app to the same backend. The backend is authoritative for accepted reports, user roles, recipient groups, message interactions and computed statistics. Use polling initially or authenticated server-sent events if justified. Do not use browser localStorage as an operational database.

### 4. Core data model
Define stable IDs, UTC timestamps, foreign keys, unique constraints, indexes and retention rules. Minimum entities:
- Doctor: external register ID, approved professional identity, specialties and competencies.
- Practice and PracticeLocation: external IDs, address, region, coordinates, associations with doctors; support many-to-many doctor-location relationships.
- AccountLink, UserRole, DeviceRegistration: verified identity, permission scope, activation state and push tokens.
- StatusReport: doctor ID, location ID, available/unavailable, optional reason, observed time, accepted time, request ID if relevant, idempotency key.
- EffectiveAvailability: scope, effective state, last accepted report, freshness and conflict indicator.
- AffectedArea: geometry, supporting reports, detection criteria, state, reviewer and timestamps.
- Campaign, RecipientSnapshot, StatusRequest, Survey, Response, MessageInteraction: typed communications, fixed audience, responses and event history.
- AuditEvent, NotificationJob, Settings: authorized changes, delivery attempts and configurable thresholds.

Do not collect patient data. Do not silently overwrite conflicting reports from doctors at the same office. Agree with KVB how doctor-location reports roll up to a single office state and how multi-location doctors are counted in specialty statistics. Never count multiple doctors at one office as multiple disrupted locations. A simple provisional aggregation rule may flag conflicting fresh reports as Unknown with a conflict reason until reviewed; document and validate it before use.

### 5. Connect every frontend module
**Overview / Map:** Return scoped distinct doctor and practice counts, office availability totals, recent reports, current requests, tasks, active/proposed areas and timestamped trends. Replace traced schematic polygons with approved real Bavaria region boundaries when available. Map, tables and statistics must use consistent geography, status rules and timestamps. Show uncertainty separately; do not equate aggregate map colors with confirmed capacity.

**Add Doctor:** Search the existing authoritative KVB register by approved ID/name fields through a read-only adapter. Show existing professional details, specialty and practice associations for review. Link the existing identity to Plan B with institutional identity verification and authorized activation. Repeated linking must be idempotent. Do not create another register entry or increase the registered-doctor count merely because an existing doctor was linked. Keep registered, linked, activated and notification-reachable counts distinct. Use a mock adapter until authorized access is supplied. Do not assume the register exposes all fields or APIs.

**Practices & Doctors:** Server-side search, filters, pagination, authorized detail views, association handling, last accepted report and effective state. Keep register-derived information read-only unless a separate approved correction workflow exists.

**Status Requests:** Select eligible recipients by geography, specialty, competency or approved register groups. Preview recipients before publication. Persist a deduplicated immutable recipient snapshot with a clearly declared response unit (doctor or doctor-location). Support publication, deadline, responses, unanswered recipients and reminders to nonresponders. The doctor app submits Available or Not Available for the correct location; Unknown is system-derived. Track request responses separately from effective status. The latest accepted report updates the map, list and relevant statistics according to the agreed ordering and aggregation rules.

**Message Campaigns:** Provide New Message and New Survey. Messages need title, body, authorized sender, target filters, optional acknowledgement requirement and expiry. Track publication, notification attempts/provider acceptance, device receipt if verifiable, opened and explicitly acknowledged events separately. Reminders and publishing require authorized actions; no automated emergency broadcasts.

**Surveys:** Keep the MVP to a single question with fixed Yes / No / Unaware responses (German: Ja / Nein / Unklar). Example: Are you affected by the flood? / Sind Sie vom Hochwasser betroffen? Use the same recipient preview and snapshot workflow. Store one effective answer per eligible recipient per survey, retaining an audit trail if corrections are permitted. Unaware is an explicit reply; No response is system-derived. Survey answers must never change operational status or create confirmed outage evidence automatically. Display counts, percentages, distribution and response rate below each survey. Example fixture: 1,000 recipients, 180 Yes, 420 No, 80 Unaware, 320 No response; response rate 68%. Percentages use all targeted doctors. Handle empty audiences safely; reject publication without recipients. Keep original approved content and separately approved language variants; interface switching must not auto-translate official messages.

**Reports & Statistics:** Server-computed specialty availability, regional metrics, incident reports and timestamped trends. Explicit denominators and scope; do not present availability as verified patient treatment capacity.

**Settings:** Configurable Unknown threshold (8 hours in current HTML, subject to team validation), response deadlines and cluster settings. Authorized and audited changes. Simulation time advancement/reset only in isolated demo mode.

### 6. Status and detection rules
The current UI uses AVAILABLE, UNAVAILABLE and UNKNOWN, with only the first two actively reported. Confirm whether LIMITED is required later; it was in the earlier specification but is absent from the accepted simplified UI. Do not add a fourth control unilaterally. No report or an expired report means Unknown; a missing request reply never means Unavailable. Preserve the last accepted report and original observation time. Prevent stale offline reports from overwriting newer reports. Distinguish normal closures from disruption-related unavailability.

Replace the hardcoded flood simulation with deterministic geographic detection over sufficiently recent, disruption-related UNAVAILABLE reports. Proposed initial parameters: 3 distinct affected practice locations within a configurable 5 km neighborhood and 2-hour reporting window; agree on the exact distance/clustering rule and validation. Unknown, survey answers, expired reports and scheduled closures are excluded from confirmed outage counts. Deduplicate proposals. Include evidence, area boundaries, affected and registered location counts, specialty indicators and timestamps. Only authorized KVB staff may confirm, modify, dismiss or close an area; no automatic disaster declarations or messages.

### 7. Proposed API contract
Use `/api/v1` as an illustrative prefix; finalize OpenAPI with the frontend/mobile developer. All endpoints require appropriate authorization except approved authentication entry points. Use stable IDs, validation, consistent error envelopes, pagination, idempotency for writes and server-generated acceptance timestamps.

| Method and route | Purpose |
|---|---|
| GET /overview?regionId= | Dashboard aggregate snapshot |
| GET /regions | Approved map geometry and regional statistics |
| GET /register/doctors?q=&page= | Authorized existing-register lookup |
| POST /accounts/doctor-links | Link existing register identity |
| GET /doctors; GET /practice-locations | Scoped paginated lists |
| GET /me; GET /me/practice-locations | Doctor's authorized profile and locations |
| POST /status-reports | Submit authorized operational report |
| GET /affected-areas | List proposals and confirmed areas |
| POST /affected-areas/{id}/decisions | Confirm, modify, dismiss or close |
| POST /recipient-previews | Resolve eligible targets for review |
| POST /campaigns | Publish message, status request or survey with reviewed audience |
| GET /campaigns; GET /campaigns/{id}/statistics | Communication list and statistics |
| POST /campaigns/{id}/responses | Doctor submits authorized structured response |
| POST /campaigns/{id}/interactions | Record opened or explicit acknowledgement |
| POST /campaigns/{id}/reminders | Authorized reminders to unanswered targets |
| GET /me/inbox | Retrieve authorized and missed communications |
| POST /me/devices; DELETE /me/devices/{id} | Register/revoke device token |
| GET /reports/specialties; GET /reports/trends | Scoped availability analytics |
| GET /settings; PATCH /settings | Read/change authorized configuration |

Use a server-issued preview token or snapshot reference at publication to prevent silent recipient changes. Return accepted counts and skipped/ineligible counts with clear reasons. Use separate statistics for total registered doctors, practice locations, targeted recipients and actual notification reach. For a survey, Yes + No + Unaware + No response = target total; response rate = explicit replies / target total. For a practice snapshot, Available + Unavailable + Unknown = distinct practice total in scope. Never substitute one denominator for another.

### 8. Communication and mobile integration
Server-to-client: FCM for Android and APNs for iOS (or approved unified provider). Send minimal notification payloads and an opaque message ID; retrieve actual content securely via the API. Provider acceptance does not prove delivery or reading. Keep tokens protected, handle expiration/revocation, retries and permanent failures, and use durable job processing. Do not depend on push alone: sync inbox on launch/reconnect.

Client-to-server: authenticated HTTPS/JSON for reports, responses, opening and acknowledgement. Handle duplicate retries, network failures, offline queues and server acceptance explicitly. Local queued reports must never be shown as accepted. Derive identity from authentication, not an arbitrary doctor ID supplied by the client.

### 9. Security, privacy and scale
Use approved institutional authentication (OIDC/SSO if available), server-side role and object-level authorization, least privilege, secure session management, TLS, secure secrets, input validation, CSRF protections where applicable, rate limiting, audit logs and protected mass-message publication. KVB staff access only assigned scopes; doctors access only their authorized identities, locations and messages. Verify register/push provider contracts, data minimization, retention, privacy assessment and institutional requirements before using real data. No claim of GDPR compliance or KVB approval without review.

Test with the synthetic 35,000-doctor/25,000-location dataset. Use indexed geographic and relational queries, server pagination, batched recipients and notification jobs; avoid sending the entire register to the browser. Establish measurable performance targets with the team and report actual timings. Handle unavailable register, invalid tokens, failed sync and concurrent submissions gracefully.

### 10. Implementation phases and acceptance tests
1. Inspect frontend, agree contracts and permissions, implement mock register adapter and database migrations.
2. Implement account linkage and one end-to-end status report from doctor app to KVB overview.
3. Add regional aggregation, real or approved demo geometry, clustering and human review.
4. Add targeted status requests, messages, simple surveys, notification adapter and statistics.
5. Integrate every visible frontend control, preserve EN/DE and existing layout, remove or gate simulated actions.
6. Run automated unit, API integration, end-to-end, authorization and load tests; prepare controlled pilot only after institutional approval.

Required tests: duplicate doctor linking leaves authoritative totals unchanged; multiple doctors at one office do not inflate office counts; stale and absent reports become Unknown; nonresponse never becomes Unavailable; conflicting reports are visible; regional filters agree across map and list; clusters deduplicate and need human confirmation; recipient snapshots remain stable; duplicate responses count once; survey Unaware differs from No response; survey does not alter availability; opening differs from acknowledgement; unauthorized cross-account access and mass publication fail; offline retries cannot overwrite newer accepted data; notification failure and register outage are handled; bilingual UI remains functional.

### 11. Deliverables
Provide runnable backend source, migrations, synthetic seed data, OpenAPI specification, frontend integration changes, mock/production adapter interfaces, `.env.example` without secrets, local setup instructions, automated tests with actual results, a security/permissions matrix, and documented limitations and unresolved decisions. Include a short API-to-UI mapping for all eight navigation sections. Clearly label unimplemented integrations. Keep the existing HTML as a visual baseline and preserve a standalone offline demo for presentations.

Final rule: Build the smallest secure working end-to-end system. The HTML defines the desired user experience; the backend defines validated operational truth. Do not expand into patient records, resource allocation, unrestricted chat, complex questionnaire builders or AI-based medical decisions.
