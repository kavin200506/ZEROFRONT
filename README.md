# ZEROFRONT

> **Official Project Title:** Design and Development of a Collaborative Adversarial Cyber Range for Real-Time Offensive Security Simulation and Defensive Response Evaluation

**ZEROFRONT** is a web-based, real-time cybersecurity simulation, learning, and competition platform where students operate simultaneously as **Red Team** attackers and **Blue Team** defenders inside strictly isolated, Docker-powered virtual battle rooms.

---

## Table of Contents

1. [Project Vision & Core Pillars](#1-project-vision--core-pillars)
2. [Approved Architecture & Engineering Refinements](#2-approved-architecture--engineering-refinements)
3. [Technology Stack (and Intentional Scope Cuts)](#3-technology-stack-and-intentional-scope-cuts)
4. [High-Level System Architecture](#4-high-level-system-architecture)
5. [Planned Monorepo Folder Structure](#5-planned-monorepo-folder-structure)
6. [Database Models (MongoDB)](#6-database-models-mongodb)
7. [REST API Endpoints](#7-rest-api-endpoints)
8. [Socket.IO Event Contracts](#8-socketio-event-contracts)
9. [Docker Cyber Range Architecture & Suricata Verification](#9-docker-cyber-range-architecture--suricata-verification)
10. [Security Boundaries & Threat Mitigation Matrix](#10-security-boundaries--threat-mitigation-matrix)
11. [Portability: Laptop Development to Linux Server / Cloud VM](#11-portability-laptop-development-to-linux-server--cloud-vm)
12. [Team Task Assignments (2–4 Students)](#12-team-task-assignments-24-students)
13. [4-Milestone Implementation Plan & Testing Criteria](#13-4-milestone-implementation-plan--testing-criteria)

---

## 1. Project Vision & Core Pillars

ZEROFRONT combines three cybersecurity education needs into one unified platform:

1. **Practical Cybersecurity Learning:** Students execute real offensive and defensive workflows inside safe, repeatable lab environments and review a structured remediation guide after every match.
2. **Live Adversarial Competitions:** Teams of 1–4 students compete in real-time Red-vs-Blue battle rooms (plus a scripted attack-bot mode for solo Blue Team practice and live demonstrations).
3. **Professional SOC Simulation:** Blue Team operates from a realistic Security Operations Center (SOC) dashboard fed by real network Intrusion Detection System (IDS) alerts, application/authentication logs, service health monitors, and incident triage workflows.

### Ethical & Authorized Use Scope

All offensive security actions in ZEROFRONT are **strictly confined** to platform-provisioned, internet-disconnected (`--internal`) Docker battle networks targeting intentionally vulnerable lab containers owned by the platform. Offensive tools are never pointed at host networks, college/home LANs, or external systems.

---

## 2. Approved Architecture & Engineering Refinements

This blueprint is engineered for a **2–4 student team on a 1–3 month timeline**, starting locally on a laptop with Docker and migrating cleanly to a Linux server or Cloud VM. It incorporates six mandatory architectural refinements:

1. **Trusted Backend Scoring & SLA Judge:** All flag generation, flag verification, SLA uptime probing, alert triage validation, and score calculation occur strictly under **backend control outside student-accessible containers**. Students cannot inspect scoring logic, spoof health checks, or tamper with dynamic flags.
2. **Verified Suricata Traffic Capture:** Suricata is never assumed to "just work" on a shared bridge. Because Docker bridges act as Layer-2 switches (hiding unicast traffic between sibling containers), Suricata attaches directly to the target container's network namespace (`NetworkMode: container:<targetId>`) with checksum validation disabled (`-k none`) and isolated PID/filesystem namespaces—and is gated by an explicit packet-capture verification test before SOC UI work proceeds.
3. **Strict Terminal Isolation:** Browser terminals (`xterm.js`) connect exclusively to `dockerode` `container.exec` PTY streams inside the user's assigned container (`Red -> Attacker Container`, `Blue -> Target Container`). The backend never spawns a host shell (`node-pty` / `bash` on the host) and never mounts the Docker socket into lab containers.
4. **Hardened Auth, WebSocket Authorization & CSRF:** Authentication uses `argon2id`/`bcrypt` password hashing, `httpOnly` + `SameSite=Lax` JWT cookies backed by server-side `Session` revocation checks, Double-Submit CSRF tokens + `Origin` validation on REST mutations, and Socket.IO handshake + per-event validation verifying active session, room membership, and Red/Blue team ownership.
5. **One Complete, Reliable Scenario First:** Milestones 1–3 deliver the full end-to-end battle lifecycle on **one polished scenario** (*Scenario 1: Operation GlassGate*) before adding additional scenarios, solo attack-bot automation, or advanced exports in Milestone 4.
6. **Modular & Portable Deployment:** Organized as a **TypeScript Modular Monolith** with `zod`-validated environment configuration and container-to-container SLA probing so the exact same architecture runs on macOS/Windows Docker Desktop (dev) and Ubuntu Linux Cloud VMs (prod) without premature microservices.

---

## 3. Technology Stack (and Intentional Scope Cuts)

### Selected Stack

| Layer | Technology | Role in ZEROFRONT |
| :--- | :--- | :--- |
| **Frontend** | React.js + Vite + TypeScript + Tailwind CSS | Fast SPA for Lobby, Admin Console, Red/Blue Workspaces, SOC Dashboard, and Debrief Reports |
| **In-Browser Terminal** | `xterm.js` + `@xterm/addon-fit` | Interactive command-line terminal inside browser piped to isolated container PTYs |
| **Backend** | Node.js + Express.js + TypeScript | Modular Monolith REST API, Auth/RBAC/CSRF, Docker Range Orchestrator, Trusted Scoring Engine |
| **Real-Time Transport** | Socket.IO | Isolated team chat, terminal I/O streams, live Suricata/log alerts, SLA & score updates |
| **Database** | MongoDB + Mongoose | Persistent users, sessions, teams, scenarios, battle rooms, security events, scores, reports |
| **Cyber Range Engine** | Docker Engine API (`dockerode`) | Programmatic creation/teardown of `--internal` networks, containers, and `exec` PTY sessions |
| **Network IDS** | Suricata (`eve.json`) | Lightweight (~200 MB RAM) packet inspection generating real IDS alerts for attacks |
| **Attacker Image** | Custom Slim Debian / Kali-Core Image | Pre-baked offensive CLI tools (`nmap`, `curl`, `sqlmap`, `hydra`, `nikto`, `gobuster`, `nc`, `python3`) |
| **Validation & Security** | `zod`, `helmet`, `express-rate-limit`, `argon2`/`bcryptjs`, `jsonwebtoken` | Schema validation, security headers, rate limiting, strong password hashing, token auth |

### Intentional Scope Cuts (Protecting the 1–3 Month Timeline & Laptop RAM)

- **No Wazuh:** Full Wazuh (Indexer + Manager + Dashboard) consumes 4–8+ GB RAM and adds weeks of tuning. Replaced by Suricata IDS + lightweight target app/auth log streaming straight into ZEROFRONT's own React SOC UI.
- **No Zeek in MVP:** Omitted in Milestones 1–3 to keep per-room container overhead minimal (can be added later as an optional sidecar).
- **No WebRTC Voice/Video:** Private Socket.IO text chat avoids STUN/TURN NAT traversal failures on college Wi-Fi.
- **No Microservices / Kubernetes:** Single modular Node.js backend + Docker Engine runs cleanly on one laptop or one Cloud VM.
- **No Headless Chrome PDF Generator:** Debrief reports use clean print-friendly CSS (`window.print()` → Save as PDF) plus JSON/Markdown export.

---

## 4. High-Level System Architecture

ZEROFRONT separates the **Trusted Control Plane** from the **Isolated Cyber Range Data Plane**:

```text
+-----------------------------------------------------------------------------+
|                        CLIENT LAYER (React + TypeScript)                    |
|                                                                             |
|  +------------------------+   +------------------------------------------+  |
|  | Red Team Workspace     |   | Blue Team Workspace                      |  |
|  | - xterm.js (Attacker)  |   | - Live SOC Alert Feed (Suricata + Logs)  |  |
|  | - Target Brief & Hints |   | - SLA & Service Health Indicator         |  |
|  | - Dynamic Flag Submit  |   | - Alert Triage & Mitigation Panel        |  |
|  | - Red Private Chat     |   | - xterm.js (Target Remediation Shell)    |  |
|  +-----------+------------+   | - Blue Private Chat                      |  |
|              |                +---------------------+--------------------+  |
+--------------|--------------------------------------|-----------------------+
               |  HTTPS (httpOnly Cookie + CSRF)      |
               |  WSS (Socket.IO + Origin/Cookie Auth)|
               v                                      v
+-----------------------------------------------------------------------------+
|              TRUSTED CONTROL PLANE (Node.js Modular Monolith)               |
|                                                                             |
|  +-------------+  +--------------+  +-------------------+  +-------------+  |
|  | Auth & RBAC |  | Lobby/Teams  |  | Telemetry         |  | Trusted     |  |
|  | & Sessions  |  | & Room Ctrl  |  | Collector         |  | Scoring &   |  |
|  +------+------+  +------+-------+  | (Suricata + Logs) |  | SLA Judge   |  |
|         |                |          +---------+---------+  +------+------+  |
|         |                v                    ^                   |         |
|         |         +---------------------------+-------------------+------+  |
|         |         |       Range Orchestrator (dockerode + TTL Reaper)    |  |
|         |         +---------------------------+--------------------------+  |
|         v                                     |                             |
|  +--------------+                             | Docker Engine API           |
|  |   MongoDB    |<----------------------------+ (unix socket / proxy)       |
|  +--------------+                                                           |
+-----------------------------------------------------------------------------+
                                                |
                                                v
+-----------------------------------------------------------------------------+
|            ISOLATED CYBER RANGE DATA PLANE (Per-Room Docker Network)        |
|            Bridge: zerofront_net_<roomId>  |  Internal: true (No Internet)  |
|                                                                             |
|  +---------------------+     Attack Traffic     +------------------------+  |
|  | Red Attacker Box    |----------------------->| Vulnerable Target Box  |  |
|  | (172.28.X.2)        |                        | (172.28.X.3)           |  |
|  | Non-root reduser    |                        | Web App + SSH + Logs   |  |
|  | Pre-baked CLI tools |                        +----+--------------+----+  |
|  +---------------------+                             | (shared      |       |
|                                                      |  netns eth0) |       |
|  +---------------------+                             v              |       |
|  | Trusted Judge Box   |   SLA HTTP Probes     +---------------+    |       |
|  | (172.28.X.4)        |---------------------->| Suricata Box  |    |       |
|  | Backend-only access |   (port 80/443)       | eve.json log  |    |       |
|  | No student shell    |                       | (No Blue PID) |    |       |
|  +---------------------+                       +---------------+    |       |
+-----------------------------------------------------------------------------+
```

### Architectural Separation Principles

- **Control Plane vs. Data Plane:** MongoDB, scoring formulas, flag hashes, and user credentials exist *only* in the Control Plane. Containers inside the Data Plane have zero access to the backend API, MongoDB, or Docker Engine.
- **Trusted Judge Container (`172.28.X.4`):** Because Docker Desktop on macOS/Windows does not allow the host OS to route directly to internal Docker bridge IPs, the backend uses a tiny, locked-down, backend-controlled Judge container inside the room's internal network (with **zero open ports** and **no student terminal access**) to run HTTP/TCP SLA health probes against the Target (`172.28.X.3`). This guarantees identical behavior on laptop dev and Linux production servers.

---

## 5. Planned Monorepo Folder Structure

```text
ZERO_FRONT/
├── README.md                          # Complete architecture, API, DB, and milestone documentation
├── .env.example                       # Template environment variables (laptop & server portable)
├── docker-compose.yml                 # Local dev services (MongoDB) + full-stack orchestration
├── docker-compose.prod.yml            # Production deployment (Caddy/Nginx TLS + Docker Socket Proxy)
├── package.json                       # Root workspace scripts (dev, build, typecheck, test)
│
├── shared/                            # Shared TypeScript contracts (Client <-> Server)
│   ├── package.json
│   └── src/
│       ├── types/
│       │   ├── auth.types.ts          # UserRole, AuthUser, SessionInfo
│       │   ├── room.types.ts          # RoomStatus, TeamSide, Participant, RoomState
│       │   ├── scenario.types.ts      # ScenarioTemplate, ObjectiveDef, MitigationDef
│       │   ├── telemetry.types.ts     # NormalizedSecurityEvent, Severity, EventSource
│       │   ├── scoring.types.ts       # ScoreBreakdown, SLACheckResult, TriagePayload
│       │   └── socket.types.ts        # Typed ClientToServerEvents & ServerToClientEvents
│       └── constants/
│           └── errorCodes.ts          # Standardized API/Socket error codes
│
├── ranges/                            # Cyber range Dockerfiles, Suricata rules, scenario specs
│   ├── base-attacker/
│   │   └── Dockerfile                 # Slim Debian/Kali-core image with non-root reduser & tools
│   ├── judge/
│   │   ├── Dockerfile                 # Minimal Alpine + curl/node health probe runner (no ports)
│   │   └── probe.mjs                  # Deterministic HTTP/content SLA verification script
│   ├── suricata/
│   │   ├── Dockerfile                 # Alpine + Suricata IDS
│   │   ├── suricata.yaml              # Checksum validation off (-k none), AF_PACKET/eve.json
│   │   └── rules/
│   │       └── zerofront.rules        # Custom tuned rules (Nmap scan, SQLi, CMDi, Brute Force)
│   └── scenarios/
│       └── glassgate/                 # Scenario 1: Operation GlassGate (build & verify first)
│           ├── scenario.json          # Metadata, objectives, flags template, SLA checks, guide
│           ├── attack-bot.sh          # Scripted 4-stage attack runner for solo Blue practice (M4)
│           └── target/
│               ├── Dockerfile         # Vulnerable Node/Express + SQLite/Auth target + log output
│               ├── entrypoint.sh      # Injects per-room dynamic flags at boot via env/tmpfs
│               └── app/               # Intentionally vulnerable web portal & admin endpoints
│
├── server/                            # Node.js + Express + Socket.IO Modular Monolith
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                   # App bootstrap, graceful shutdown, TTL reaper startup
│       ├── config/
│       │   ├── env.ts                 # Zod-validated environment config (portable dev/prod)
│       │   ├── db.ts                  # MongoDB connection & index initialization
│       │   └── docker.ts              # Dockerode client initialization (socket / TCP proxy)
│       ├── middleware/
│       │   ├── auth.middleware.ts     # JWT cookie + MongoDB Session verification
│       │   ├── rbac.middleware.ts     # Role enforcement ('student' | 'admin')
│       │   ├── csrf.middleware.ts     # Origin check + Double-Submit X-CSRF-Token validator
│       │   ├── rateLimit.middleware.ts# Auth, flag-submit, and room-create rate limiters
│       │   └── error.middleware.ts    # Centralized structured error handler
│       ├── modules/
│       │   ├── auth/                  # Register, login, logout, refresh, CSRF token endpoint
│       │   ├── users/                 # Profile + Admin user management (ban/role)
│       │   ├── teams/                 # Persistent team creation, invite codes, roster
│       │   ├── scenarios/             # Scenario template loader, validation, Admin toggles
│       │   ├── rooms/                 # Lobby, join codes, side selection, room state machine
│       │   ├── range-orchestrator/    # Docker network/container lifecycle, exec PTY, TTL reaper
│       │   ├── telemetry/             # Suricata eve.json & target log tailers + normalizer
│       │   ├── scoring/               # Trusted SLA judge loop, dynamic flag validator, triage/patch checks
│       │   └── reports/               # Battle history queries, timeline builder, JSON/Markdown export
│       ├── socket/
│       │   ├── index.ts               # Socket.IO server, Origin CSWSH guard, cookie/session auth
│       │   ├── terminal.handler.ts    # Strict container-only exec PTY bridge (Red/Blue verified)
│       │   ├── room.handler.ts        # Room state sync, readiness, start/stop broadcasts
│       │   └── chat.handler.ts        # Private Red-only & Blue-only team chat channels
│       └── utils/
│           ├── crypto.ts              # Dynamic flag generation, SHA-256 hashing, invite codes
│           └── logger.ts              # Structured Pino/Winston server logger
│
├── client/                            # React + Vite + TypeScript SPA
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                    # Router + Auth/Socket providers
│       ├── api/                       # Axios/Fetch client with credentials + X-CSRF-Token header
│       ├── context/                   # AuthContext, SocketContext
│       ├── hooks/                     # useTerminal, useBattleRoom, useTelemetry, useTeamChat
│       ├── components/
│       │   ├── common/                # Navbar, RoleBadge, CountdownTimer, ConfirmModal
│       │   ├── terminal/              # XTermPane.tsx (reusable xterm.js wrapper)
│       │   ├── soc/                   # AlertFeed, AlertDetailDrawer, TriageModal, SLAPanel, LogViewer
│       │   ├── red/                   # ObjectivesList, FlagSubmitForm, TargetInfoCard
│       │   └── chat/                  # TeamChatPanel (isolated Red/Blue channel)
│       └── pages/
│           ├── LoginPage.tsx
│           ├── RegisterPage.tsx
│           ├── DashboardPage.tsx      # Active rooms, quick launch, team status
│           ├── TeamsPage.tsx          # Create/join team via invite code
│           ├── LobbyPage.tsx          # Pre-battle team assignment & ready check
│           ├── RedWorkspacePage.tsx   # Live Red terminal + objectives + chat + score
│           ├── BlueWorkspacePage.tsx  # Live SOC dashboard + Blue target terminal + chat + score
│           ├── BattleHistoryPage.tsx  # Past battles & stats
│           ├── BattleDebriefPage.tsx  # Timeline replay + Remediation guide + Print-to-PDF/JSON
│           └── AdminPage.tsx          # Manage users, scenarios, active rooms (force stop)
│
└── docs/                              # Additional diagrams, demo script, and viva notes
    └── verification-checklist.md
```

---

## 6. Database Models (MongoDB)

All schemas use Mongoose with `timestamps: true` (`createdAt`, `updatedAt`).

### 6.1 `users`

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `username` | `String` | Unique, required, lowercase, `3–24` chars (`a-z0-9_`) |
| `email` | `String` | Unique, required, lowercase, validated email |
| `passwordHash` | `String` | Required, `argon2id` (or `bcrypt` cost 12), `select: false` |
| `role` | `String` | Enum: `'student' | 'admin'`, default `'student'` |
| `teamId` | `ObjectId` | Ref `'Team'`, nullable |
| `isBanned` | `Boolean` | Default `false` (blocks login & immediately kills active sockets) |
| `stats` | `Object` | `{ battlesPlayed, wins, totalRedPoints, totalBluePoints }` |

- **Indexes:** `{ email: 1 }` (unique), `{ username: 1 }` (unique).

### 6.2 `sessions`

Used for server-side session revocation, logout invalidation, and CSRF secret binding.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `userId` | `ObjectId` | Ref `'User'`, required |
| `tokenId` | `String` | UUID `jti` embedded in JWT, unique |
| `csrfSecret` | `String` | Random 32-byte hex bound to this session |
| `isRevoked` | `Boolean` | Default `false` |
| `userAgent` | `String` | Client metadata for auditability |
| `expiresAt` | `Date` | Required (MongoDB TTL index auto-deletes expired sessions) |

- **Indexes:** `{ tokenId: 1 }` (unique), `{ expiresAt: 1 }` (`expireAfterSeconds: 0`), `{ userId: 1, isRevoked: 1 }`.

### 6.3 `teams`

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `name` | `String` | Unique, required, `3–32` chars |
| `inviteCode` | `String` | Unique 8-char alphanumeric code for joining |
| `captainId` | `ObjectId` | Ref `'User'`, required |
| `memberIds` | `[ObjectId]` | Ref `'User'`, max 8 members |

- **Indexes:** `{ name: 1 }` (unique), `{ inviteCode: 1 }` (unique).

### 6.4 `scenarios`

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `slug` | `String` | Unique (e.g., `'operation-glassgate'`) |
| `title` | `String` | Required |
| `description` | `String` | Mission briefing shown to Red & Blue |
| `difficulty` | `String` | Enum: `'beginner' | 'intermediate' | 'advanced'` |
| `targetImage` | `String` | Docker image tag (e.g., `'zerofront/target-glassgate:1.0'`) |
| `defaultDurationMinutes` | `Number` | Default `20` |
| `isEnabled` | `Boolean` | Default `true` (Admin can enable/disable) |
| `objectives` | `[Object]` | `[{ key, title, description, points, flagTemplateEnvKey, order }]` |
| `mitigations` | `[Object]` | `[{ key, title, verificationType, points, description }]` |
| `slaEndpoints` | `[Object]` | `[{ path, expectedStatus, expectedSubstring }]` |
| `remediationGuide` | `[Object]` | Post-battle learning steps: `[{ vulnerability, attackSummary, fixCommands, explanation }]` |

- **Indexes:** `{ slug: 1 }` (unique).

### 6.5 `battleRooms`

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `roomCode` | `String` | Unique 6-char join code (e.g., `'ZF49K2'`) |
| `title` | `String` | Required |
| `scenarioId` | `ObjectId` | Ref `'Scenario'`, required |
| `createdBy` | `ObjectId` | Ref `'User'`, required |
| `mode` | `String` | Enum: `'team_vs_team' | 'solo_blue_bot'` |
| `isOfficial` | `Boolean` | `true` if launched by Admin |
| `status` | `String` | Enum: `'lobby' | 'provisioning' | 'active' | 'ended' | 'terminated' | 'error'` |
| `participants` | `[Object]` | `[{ userId, username, side: 'red' \| 'blue', isReady, joinedAt }]` (max 4 per side) |
| `dockerState` | `Object` | `{ networkId, subnet, redContainerId, targetContainerId, suricataContainerId, judgeContainerId, redIp, targetIp, judgeIp }` |
| `dynamicFlags` | `[Object]` | `[{ objectiveKey, flagHash, points, capturedByUserId, capturedAt }]` (`select: false` on public reads!) |
| `mitigationStates` | `[Object]` | `[{ mitigationKey, verified, verifiedAt, points }]` |
| `scores` | `Object` | `{ red: Number, blue: Number, slaUptimePercent: Number, slaChecksTotal: Number, slaChecksPassed: Number }` |
| `winner` | `String` | Enum: `'red' | 'blue' | 'draw' | null` |
| `durationMinutes` | `Number` | Default `20` |
| `startedAt` | `Date` | Nullable |
| `expiresAt` | `Date` | Hard TTL deadline (`startedAt + duration + grace`) for orphan reaper |
| `endedAt` | `Date` | Nullable |

- **Indexes:** `{ roomCode: 1 }` (unique), `{ status: 1, expiresAt: 1 }`, `{ 'participants.userId': 1 }`.

### 6.6 `securityEvents`

Stores normalized alerts from Suricata (`eve.json`) and target application/auth logs for live SOC streaming and post-battle timeline replay.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `roomId` | `ObjectId` | Ref `'BattleRoom'`, required |
| `source` | `String` | Enum: `'suricata' | 'target_app' | 'target_auth'` |
| `severity` | `String` | Enum: `'low' | 'medium' | 'high' | 'critical'` |
| `signature` | `String` | Rule name or event type (e.g., `'ZEROFRONT SQLi Attempt'`) |
| `srcIp` | `String` | Source IP observed inside lab network |
| `destIp` | `String` | Destination IP |
| `destPort` | `Number` | Nullable |
| `protocol` | `String` | `'TCP' | 'UDP' | 'HTTP' | 'SSH'` |
| `rawSummary` | `String` | Truncated sanitized log/payload preview (max 500 chars) |
| `triage` | `Object` | `{ status: 'open' \| 'true_positive' \| 'false_positive' \| 'mitigated', triagedByUserId, triagedAt, analystNote }` |
| `occurredAt` | `Date` | Event timestamp |

- **Indexes:** `{ roomId: 1, occurredAt: -1 }`, `{ roomId: 1, 'triage.status': 1 }`.

### 6.7 `scoreEvents`

Immutable audit ledger of every point awarded or deducted (ensures score transparency and timeline reconstruction).

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `roomId` | `ObjectId` | Ref `'BattleRoom'`, required |
| `side` | `String` | Enum: `'red' | 'blue'` |
| `category` | `String` | Enum: `'flag_capture' | 'sla_tick' | 'alert_triage' | 'verified_mitigation' | 'sla_penalty'` |
| `pointsDelta` | `Number` | Positive or negative integer |
| `description` | `String` | Human-readable reason (e.g., `'Captured Flag 2: Root Shell'`) |
| `actorUserId` | `ObjectId` | Nullable (null for automated SLA ticks) |
| `occurredAt` | `Date` | Timestamp |

- **Indexes:** `{ roomId: 1, occurredAt: 1 }`.

### 6.8 `chatMessages`

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `roomId` | `ObjectId` | Ref `'BattleRoom'`, required |
| `channel` | `String` | Enum: `'red' | 'blue' | 'system'` (strictly isolated by side) |
| `senderId` | `ObjectId` | Nullable (`null` for `'system'`/`'admin'` broadcasts) |
| `senderUsername` | `String` | Cached display name |
| `message` | `String` | Sanitized plain text, max 500 chars |
| `sentAt` | `Date` | Timestamp |

- **Indexes:** `{ roomId: 1, channel: 1, sentAt: 1 }`.

### 6.9 `battleReports`

Generated automatically when a battle transitions to `'ended'`.

| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary key |
| `roomId` | `ObjectId` | Ref `'BattleRoom'`, unique |
| `scenarioSlug` | `String` | Snapshot of scenario |
| `winner` | `String` | `'red' | 'blue' | 'draw'` |
| `finalScores` | `Object` | `{ red, blue, slaUptimePercent, redFlagsCaptured, blueMitigationsVerified, totalAlerts, triagedAlerts }` |
| `timeline` | `[Object]` | Merged chronological array of key milestones (flags, high alerts, mitigations, SLA drops) |
| `participantsSnapshot` | `[Object]` | `[{ userId, username, side }]` |
| `generatedAt` | `Date` | Timestamp |

- **Indexes:** `{ roomId: 1 }` (unique), `{ generatedAt: -1 }`.

---

## 7. REST API Endpoints

**Security Conventions Across All Routes:**
- **Auth:** `httpOnly` cookie (`zf_access`) validated against MongoDB `sessions`.
- **CSRF Protection:** All `POST`, `PUT`, `PATCH`, `DELETE` endpoints (except `/auth/login` and `/auth/register`, which still enforce strict `Origin` header validation) require a valid `X-CSRF-Token` header matching the session's CSRF cookie/secret.
- **Role Tags:** `Public` | `Auth (Student/Admin)` | `Admin Only` | `Room Member (Side-Checked)`.

### 7.1 Authentication & CSRF (`/api/auth`)

| Method | Endpoint | Auth / CSRF | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/csrf` | Public | Issues/refreshes readable `zf_csrf` token cookie for client headers |
| `POST` | `/api/auth/register` | Public + Origin | Registers `'student'` account (role forced to `'student'`), hashes password, creates session |
| `POST` | `/api/auth/login` | Public + Origin + RateLimit | Verifies password, creates `Session` in MongoDB, sets `httpOnly` JWT cookie + CSRF token |
| `POST` | `/api/auth/logout` | Auth + CSRF | Marks `Session.isRevoked = true`, clears cookies, disconnects user's active sockets |
| `GET` | `/api/auth/me` | Auth | Returns current user profile, role, and team summary |

### 7.2 Teams (`/api/teams`)

| Method | Endpoint | Auth / CSRF | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/teams` | Auth + CSRF | Creates a new team (`name`) and assigns creator as `captainId` + unique `inviteCode` |
| `POST` | `/api/teams/join` | Auth + CSRF | Joins a team using `{ inviteCode }` |
| `GET` | `/api/teams/my` | Auth | Returns current user's team roster and invite code |
| `POST` | `/api/teams/leave` | Auth + CSRF | Leaves current team (transfers captaincy or deletes empty team) |

### 7.3 Scenarios (`/api/scenarios`)

| Method | Endpoint | Auth / CSRF | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/scenarios` | Auth | Lists enabled scenarios (public briefing info only; hides flag secrets/solutions) |
| `GET` | `/api/scenarios/:slug` | Auth | Detailed briefing, objectives list, and SLA requirements for lobby preview |
| `PATCH` | `/api/scenarios/:id` | Admin Only + CSRF | Enables/disables scenario or updates default duration |

### 7.4 Battle Rooms & Cyber Range Lifecycle (`/api/rooms`)

| Method | Endpoint | Auth / CSRF | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/rooms` | Auth | Lists active/lobby rooms user can view or join (plus all rooms for Admin) |
| `POST` | `/api/rooms` | Auth + CSRF + RateLimit | Creates room (`{ title, scenarioId, mode, durationMinutes }`), enforces `MAX_CONCURRENT_ROOMS` |
| `POST` | `/api/rooms/join` | Auth + CSRF | Joins room via `{ roomCode, side: 'red' \| 'blue' }` (checks room capacity & status) |
| `GET` | `/api/rooms/:roomId` | Room Member / Admin | Returns sanitized room state (Red sees Red flags progress; Blue sees SOC summary; **never leaks opponent secrets**) |
| `PATCH` | `/api/rooms/:roomId/ready` | Room Member + CSRF | Toggles participant ready state in `'lobby'` |
| `POST` | `/api/rooms/:roomId/start` | Room Creator / Admin + CSRF | Transitions `'lobby'` → `'provisioning'` → `'active'`, spins up Docker network + containers + Suricata + Judge |
| `POST` | `/api/rooms/:roomId/stop` | Room Creator / Admin + CSRF | Ends battle early, computes final report, tears down Docker containers & network |

### 7.5 In-Battle Offensive, Defensive & SOC Actions (`/api/rooms/:roomId/...`)

| Method | Endpoint | Auth / CSRF | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/rooms/:roomId/flags/submit` | Red Member + CSRF + RateLimit | Submits `{ flag }` against backend SHA-256 `dynamicFlags`; awards Red points if valid & uncaptured |
| `GET` | `/api/rooms/:roomId/events` | Blue Member / Admin | Paginated/filtered Suricata & target log events (`?severity=high&status=open`) |
| `POST` | `/api/rooms/:roomId/events/:eventId/triage` | Blue Member + CSRF | Classifies alert (`true_positive` / `false_positive`) with analyst note; backend verifies & awards triage points |
| `POST` | `/api/rooms/:roomId/mitigations/verify` | Blue Member + CSRF | Triggers backend verification probe (e.g., checks if SQLi exploit is now blocked while SLA Judge stays green); awards mitigation points |
| `GET` | `/api/rooms/:roomId/scores` | Room Member / Admin | Returns current score ledger (`scoreEvents`) and SLA uptime percentage |

### 7.6 Battle History, Debrief Reports & Admin (`/api/reports`, `/api/admin`)

| Method | Endpoint | Auth / CSRF | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports` | Auth | Lists completed battle history for current user (or all for Admin) |
| `GET` | `/api/reports/:roomId` | Auth (Participant/Admin) | Full post-battle debrief: scores, timeline replay, and scenario `remediationGuide` |
| `GET` | `/api/reports/:roomId/export` | Auth (Participant/Admin) | Downloads structured JSON or Markdown report (`?format=json\|md`) |
| `GET` | `/api/admin/overview` | Admin Only | System health: active Docker containers/networks, RAM/room capacity, user list |
| `PATCH` | `/api/admin/users/:userId/ban` | Admin Only + CSRF | Bans/unbans user and revokes all active MongoDB sessions + disconnects sockets |
| `POST` | `/api/admin/rooms/:roomId/terminate` | Admin Only + CSRF | Emergency force-kill of room containers and network |

---

## 8. Socket.IO Event Contracts

### Handshake & Connection Security

Every Socket.IO connection passes through `io.use()` authentication middleware before joining any namespace or room:
1. **CSWSH Prevention:** Validate `socket.handshake.headers.origin === env.FRONTEND_URL`.
2. **Cookie & Session Validation:** Parse `zf_access` `httpOnly` cookie, verify JWT signature, and confirm `Session` exists in MongoDB with `isRevoked === false` and `user.isBanned === false`.
3. **Room & Side Isolation:** When emitting `room:join`, server checks MongoDB `BattleRoom.participants` to verify membership and binds the socket ONLY to side-isolated Socket.IO rooms:
   - `room:<roomId>:shared` (timer, score totals, status changes, admin broadcasts)
   - `room:<roomId>:red` (Red chat, Red flag confirmations, Red terminal)
   - `room:<roomId>:blue` (Blue chat, Suricata alerts, target logs, SLA details, Blue terminal)

### 8.1 Client → Server Events

| Event Name | Payload | Server Authorization & Behavior |
| :--- | :--- | :--- |
| `room:join` | `{ roomId: string }` | Verifies user is in `BattleRoom.participants` (or `admin` read-only). Joins `shared` + user's `side` channel. Emits `room:state`. |
| `room:leave` | `{ roomId: string }` | Leaves Socket.IO channels and detaches any active PTY stream owned by this socket. |
| `terminal:attach` | `{ roomId: string, cols: number, rows: number }` | Verifies `room.status === 'active'` and user's `side`. **Red** attaches *only* to `redContainerId` (`reduser`); **Blue** attaches *only* to `targetContainerId`. Opens `dockerode` `exec` PTY. |
| `terminal:input` | `{ roomId: string, data: string }` | Writes keystrokes directly to the server-side `docker exec` stream bound to this socket (max chunk size capped). |
| `terminal:resize` | `{ roomId: string, cols: number, rows: number }` | Resizes the container PTY (`exec.resize({ h: rows, w: cols })`) with clamped min/max bounds. |
| `chat:send` | `{ roomId: string, message: string }` | Sanitizes text (max 500 chars), persists to `chatMessages` under `channel: userSide`, broadcasts *only* to `room:<roomId>:<userSide>`. |

### 8.2 Server → Client Events

| Event Name | Target Channel | Payload |
| :--- | :--- | :--- |
| `room:state` | Socket / `shared` | `{ status, scores, slaUptimePercent, startedAt, expiresAt, participants }` |
| `room:countdown` | `shared` | `{ remainingSeconds: number }` (ticked by server) |
| `room:ended` | `shared` | `{ winner, finalScores, reportUrl }` (triggers immediate client redirect/modal + detaches terminals) |
| `terminal:ready` | Individual Socket | `{ containerRole: 'attacker' \| 'target' }` |
| `terminal:output` | Individual Socket | `{ data: string }` (raw PTY stream output) |
| `terminal:error` | Individual Socket | `{ code, message }` |
| `soc:alert` | `blue` only | `{ event: NormalizedSecurityEvent }` (real-time Suricata / target log alert) |
| `score:update` | `shared` | `{ scores, latestEvent: ScoreEvent }` |
| `sla:status` | `blue` + `shared` | `{ healthy: boolean, uptimePercent: number, latencyMs: number, checkedAt: string }` |
| `chat:message` | `red` or `blue` (or `shared` for system) | `{ id, channel, senderUsername, message, sentAt }` |
| `admin:broadcast` | `shared` | `{ message: string, sentAt: string }` |

---

## 9. Docker Cyber Range Architecture & Suricata Verification

### 9.1 Per-Room Container Topology

When a room starts, the **Range Orchestrator** provisions an isolated environment labeled `zerofront.roomId=<roomId>`:

| Component | Image | Network Mode | Static Room IP | Capabilities & Limits | Student Access |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Isolated Bridge Network** | Docker `bridge` | `Internal: true` | `172.28.<slot>.0/24` | Zero internet / host LAN routing | N/A |
| **Red Attacker Container** | `zerofront/attacker:1.0` | Room Bridge | `172.28.<slot>.2` | `CapDrop: ALL`, `NET_RAW` only on `nmap` via `setcap` (or `-sT`), `no-new-privileges`, `256–512 MB` RAM, `0.5 CPU`, `PidsLimit: 128` | Red Team `xterm.js` (`reduser`) |
| **Vulnerable Target Container** | `zerofront/target-glassgate:1.0` | Room Bridge | `172.28.<slot>.3` | `CapDrop: ALL`, `+NET_ADMIN` (only if `iptables` defense enabled), `256–512 MB` RAM, `0.5 CPU`, `PidsLimit: 128` | Blue Team `xterm.js` |
| **Suricata IDS Sidecar** | `zerofront/suricata:1.0` | `container:<targetId>` | Shares Target `eth0` | `CapDrop: ALL`, `+NET_RAW`, `+NET_ADMIN`, separate PID/FS namespace, `256 MB` RAM, `-k none` | **None** (Backend reads `eve.json`) |
| **Trusted Judge Container** | `zerofront/judge:1.0` | Room Bridge | `172.28.<slot>.4` | `CapDrop: ALL`, `ReadonlyRootfs: true`, zero listening ports, `64 MB` RAM, `PidsLimit: 32` | **None** (Backend-controlled SLA probes) |

*Total estimated RAM per active battle room: ~0.9–1.3 GB RAM — comfortably runnable on an 8–16 GB development laptop.*

### 9.2 Suricata Packet Capture Verification Design (Refinement #2)

Why a naive Suricata container fails and how ZEROFRONT prevents it:

1. **Why a Separate Bridge Container Fails:** Docker's default bridge behaves like a virtual Layer-2 switch. Unicast traffic between `172.28.X.2` (Red) and `172.28.X.3` (Target) is forwarded directly between their virtual Ethernet ports—a separate Suricata container at `172.28.X.5` would see **zero** attack packets.
2. **ZEROFRONT Solution (`NetworkMode: container:<targetId>`):** Suricata runs in its own container (preserving separate PID and filesystem namespaces so Blue Team inside Target cannot list, kill, or edit Suricata or `/var/log/suricata/eve.json`), while sharing **only the Target's network namespace**. Suricata listens directly on `eth0` via `AF_PACKET`.
3. **Virtual Checksum Offload Fix:** Docker `veth` pairs use kernel checksum offloading, causing Suricata to silently drop packets unless checksum validation is disabled. ZEROFRONT configures `checksum-checks: no` in `suricata.yaml` and passes `-k none` on startup.
4. **Mandatory Phase 2 Verification Gate:** Before building the React SOC dashboard UI, Milestone 2 requires executing a repeatable test script:
   - Spin up Room Network + Target + Suricata Sidecar + Red Attacker.
   - From Red Attacker, execute:
     - `nmap -sT -p 1-1000 172.28.X.3` (Port Scan)
     - `curl "http://172.28.X.3/search?q=' OR 1=1--"` (SQL Injection signature)
     - 5 rapid failed SSH/HTTP login attempts (Brute Force threshold)
   - Verify `eve.json` logs **all three** `event_type: "alert"` records with accurate `src_ip` (`172.28.X.2`), `dest_ip` (`172.28.X.3`), `dest_port`, and rule `signature` on both macOS Docker Desktop and Linux.

### 9.3 Scenario 1 First: "Operation GlassGate" (Complete End-to-End Lab)

Before building any second scenario, Scenario 1 provides a complete, deterministic Red-vs-Blue loop:
- **Target Services:** Vulnerable Node.js/Express Web Portal (port `3000`/`80`) + OpenSSH/Admin Auth service (port `22`).
- **Red Team Objectives (Dynamic Flags):**
  1. *Recon & Discovery (50 pts):* Enumerate open ports and hidden `/api/debug/config` leak (`ZF{...}`).
  2. *Web Exploitation (100 pts):* Exploit SQL Injection / Command Injection in `/api/products/search` or `/admin/ping` to read `/var/app/flag_web.txt` (`ZF{...}`).
  3. *Privilege / System Access (150 pts):* Escalate or pivot via leaked admin credentials to retrieve `/root/flag_root.txt` (`ZF{...}`).
- **Blue Team Defense & Scoring:**
  1. *SLA Availability (up to 10 pts every 20s):* Trusted Judge probes `GET http://172.28.X.3/` and `GET /api/products?q=laptop` expecting HTTP 200 and valid JSON.
  2. *Alert Triage (25 pts per verified classification):* Correctly classify Suricata SQLi / Scan / Brute-Force alerts in the SOC UI (`true_positive`).
  3. *Verified Mitigation (75–100 pts each):*
     - Block Red Attacker IP (`172.28.X.2`) via `iptables` **while keeping Judge IP (`172.28.X.4`) reachable**, OR
     - Patch the vulnerable web route / disable the debug leak and restart the service cleanly (verified automatically by the backend running a safe synthetic exploit check from the Judge/backend!).

---

## 10. Security Boundaries & Threat Mitigation Matrix

| Threat / Risk | Mitigation Implemented in Architecture |
| :--- | :--- |
| **Student escapes terminal to host OS** | Backend uses `dockerode` `container.exec` only—never host `bash`/`node-pty`. Container IDs are resolved server-side from MongoDB `BattleRoom`, never trusted from client input. |
| **Red attacks host LAN or internet** | Per-room Docker network created with `Internal: true` (no default gateway). All offensive tools pre-baked offline into `zerofront/attacker:1.0`. |
| **Fork bomb / Disk / RAM DoS** | Strict Docker `HostConfig`: `Memory`, `NanoCpus`, `PidsLimit: 128`, `LogConfig` max size (`10m`), plus automatic Room TTL Reaper destroying expired rooms. |
| **Container privilege escalation** | `CapDrop: ['ALL']`, `SecurityOpt: ['no-new-privileges:true']`, unprivileged `reduser` inside Attacker container, zero host bind mounts inside student containers. |
| **Blue tampers with flags or Suricata** | Flag hashes live only in MongoDB. Suricata runs in a separate container (isolated filesystem & PID namespace). SLA Judge runs in a separate backend-only container. |
| **Blue cheats by shutting down server** | SLA Judge runs periodic functional HTTP checks every 20s; if the target is down or Judge IP is blocked, Blue loses SLA points continuously. |
| **XSS steals JWT token** | JWT stored exclusively in `httpOnly`, `SameSite=Lax` (`Secure` in prod) cookies—inaccessible to `document.cookie`. |
| **CSRF on state-changing routes** | Double-Submit `X-CSRF-Token` header verified against session secret + strict `Origin` header allowlist on all non-GET routes. |
| **Cross-Site WebSocket Hijacking (CSWSH)** | Socket.IO handshake verifies `Origin === FRONTEND_URL`, parses `httpOnly` cookie, and checks active non-revoked `Session` in MongoDB. |
| **Cross-team spying or room hopping** | Every REST route and Socket.IO event queries `BattleRoom.participants` to enforce exact `roomId` and `side` (`red` vs `blue`) isolation. |
| **Docker Socket compromise in production** | Production `docker-compose.prod.yml` routes `dockerode` through a restricted `docker-socket-proxy` permitting only Networks/Containers/Exec (blocking Swarm/Secrets/Volumes/System). |

---

## 11. Portability: Laptop Development to Linux Server / Cloud VM

ZEROFRONT is designed for zero-rewrite migration from a student laptop to a centralized Linux Cloud VM (e.g., Ubuntu 22.04/24.04 with 16–32 GB RAM):

### Typed Environment Configuration (`.env.example` Blueprint)

```env
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:5173
COOKIE_SECURE=false

MONGO_URI=mongodb://localhost:27017/zerofront
JWT_SECRET=replace_with_64_char_random_secret
CSRF_SECRET=replace_with_64_char_random_secret

DOCKER_SOCKET_PATH=/var/run/docker.sock
MAX_CONCURRENT_ROOMS=2
ROOM_DEFAULT_DURATION_MIN=20
ROOM_GRACE_TTL_MIN=5

IMAGE_ATTACKER=zerofront/attacker:1.0
IMAGE_SURICATA=zerofront/suricata:1.0
IMAGE_JUDGE=zerofront/judge:1.0
IMAGE_TARGET_GLASSGATE=zerofront/target-glassgate:1.0
```

### Migration Steps (Laptop → Linux Cloud VM)
1. Provision an Ubuntu VM (16–32 GB RAM recommended for 4–8 concurrent rooms) with Docker Engine installed.
2. Update `.env`: set `NODE_ENV=production`, `COOKIE_SECURE=true`, `FRONTEND_URL=https://zerofront.yourdomain.edu`, `MAX_CONCURRENT_ROOMS=6`.
3. Run `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d` (includes Caddy/Nginx automatic HTTPS + `docker-socket-proxy`).
4. Build/pull the pre-baked range images (`attacker`, `suricata`, `judge`, `target-glassgate`) on the VM.

---

## 12. Team Task Assignments (2–4 Students)

Work is split cleanly by module boundaries to minimize Git merge conflicts:

### Option A: 4-Student Team Split
- **Member 1 — Platform Lead & Security Core:** `shared/` types, Express setup, MongoDB models, Auth/Sessions/CSRF/RBAC, Socket.IO auth middleware, Admin controls, TTL Reaper.
- **Member 2 — Cyber Range & Docker Engineer:** `ranges/` Dockerfiles (`attacker`, `suricata`, `judge`, `target-glassgate`), `dockerode` Range Orchestrator, `terminal.handler.ts`, Suricata `eve.json` verification & tailer.
- **Member 3 — Backend Logic (Scoring, Rooms & Reports):** Battle Room lobby/lifecycle APIs, Trusted SLA Judge loop, Dynamic Flag validator, Mitigation verifier, `scoreEvents`, Battle Debrief Timeline & Export endpoints, Solo Attack-Bot script (M4).
- **Member 4 — Frontend Lead (React + SOC UI):** Vite/React/Tailwind app, `xterm.js` Terminal component, Red Workspace, Blue SOC Dashboard (live alerts, triage modal, SLA gauge), Team Chat UI, History & Print-to-PDF Debrief page.

### Option B: 3-Student Team Split
- **Member 1:** Platform Core + Auth/CSRF/RBAC + Battle Room APIs + Scoring/SLA Judge.
- **Member 2:** Docker Range Orchestrator + All `ranges/` images + Suricata/Log Telemetry + Terminal WebSocket bridge.
- **Member 3:** Full React Frontend (Auth, Lobby, Red/Blue Workspaces, SOC Dashboard, Chat, Debrief Reports).

### Option C: 2-Student Team Split
- **Member 1 (Backend & Cyber Range):** Express + MongoDB + Auth/CSRF + Docker Orchestrator + Suricata/Judge + Scoring Engine.
- **Member 2 (Frontend & Scenario Lab):** React/Vite SPA + `xterm.js` + SOC UI + Debrief Reports + Vulnerable Target App (`target-glassgate`) & Remediation Guide.

---

## 13. 4-Milestone Implementation Plan & Testing Criteria

Target pacing for a **1–3 month (8–12 week)** student project:

### Milestone 1: Foundation, Auth, RBAC, CSRF & Lobby (Weeks 1–2)
- **Deliverables:**
  - Monorepo scaffold (`client/`, `server/`, `shared/`), TypeScript configs, `zod` env validation, `docker-compose.yml` for MongoDB.
  - Mongoose models (`users`, `sessions`, `teams`, `scenarios`, `battleRooms`).
  - Auth endpoints (`/register`, `/login`, `/logout`, `/me`, `/csrf`) with `httpOnly` cookies, MongoDB session revocation, Double-Submit CSRF, and Origin checks.
  - Teams CRUD + Scenario registry + Room lobby creation/joining UI.
- **Milestone 1 Testing Criteria (Pass/Fail Gates):**
  - [ ] Registering a student cannot escalate `role` to `'admin'` via modified JSON payload.
  - [ ] `POST /api/teams` without `X-CSRF-Token` or with mismatched `Origin` returns `403 Forbidden`.
  - [ ] Logging out (`POST /api/auth/logout`) immediately rejects subsequent requests reusing the old cookie.
  - [ ] Unauthenticated Socket.IO connection or mismatched `Origin` is rejected during handshake.
  - [ ] Two students can create a team, join a room lobby (`red` and `blue`), and toggle ready status.

### Milestone 2: Cyber Range Engine, Strict Terminal Isolation & Suricata Verification (Weeks 3–5)
- **Deliverables:**
  - Custom Docker images: `zerofront/attacker:1.0`, `zerofront/target-glassgate:1.0`, `zerofront/suricata:1.0`, `zerofront/judge:1.0`.
  - `range-orchestrator` creating per-room `--internal` networks, containers with resource/PID caps, dynamic flag injection, and TTL cleanup.
  - `terminal.handler.ts` + React `XTermPane` (`xterm.js`).
  - Telemetry tailer reading Suricata `eve.json` + target app/auth logs.
- **Milestone 2 Testing Criteria (Pass/Fail Gates):**
  - [ ] **Isolation Test:** Inside Red terminal, `curl https://google.com` and `ping <host_lan_ip>` fail (`--internal` blocks egress).
  - [ ] **Host Security Test:** Inspecting `ps` inside containers confirms no host filesystem/Docker socket access; tampering with `roomId` in Socket.IO `terminal:attach` cannot attach a Red user to Blue's target container (`403`).
  - [ ] **Resource Cap Test:** Running a stress/fork test inside Red container is stopped by `PidsLimit: 128` without freezing the host laptop.
  - [ ] **Suricata Verification Gate:** Running `nmap -sT` and a SQLi `curl` from Red to Target produces real `alert` entries in `eve.json` with exact `src_ip` and `dest_ip`, even on a laptop.
  - [ ] Stopping a room destroys 100% of that room's containers and bridge network (`docker ps -a` and `docker network ls` show zero leftovers).

### Milestone 3: Complete Scenario 1 Loop — SOC UI, Trusted Scoring & Comms (Weeks 6–8)
- **Deliverables:**
  - Live Blue SOC Dashboard (streaming Suricata + Target logs, severity badges, alert triage modal).
  - Trusted Backend Scoring Engine: Dynamic flag validator (Red), 20s Judge SLA probe loop (Blue), Alert triage validator, and Automated mitigation verification.
  - Private Red-only and Blue-only Socket.IO chat + live scoreboard + countdown timer + automatic winner evaluation.
  - Chronological Post-Battle Debrief Page + Scenario 1 Remediation Guide.
- **Milestone 3 Testing Criteria (Pass/Fail Gates):**
  - [ ] **End-to-End Red Win Path:** Red scans Target, exploits SQLi/admin flaw, submits all 3 dynamic flags, and sees score update live; submitting a fake/reused flag fails.
  - [ ] **End-to-End Blue Defense Path:** Blue sees Suricata SQLi/Scan alerts live, triages them, blocks `172.28.X.2` via `iptables` (or patches the app), passes backend mitigation check, while Judge (`172.28.X.4`) keeps SLA green.
  - [ ] **Anti-Cheat SLA Test:** If Blue runs `iptables -P INPUT DROP` or stops the target web server, Judge SLA checks fail within 20s and Blue's SLA score stops/penalizes.
  - [ ] **Channel Isolation Test:** Messages sent in Red chat never arrive on Blue's Socket.IO client (verified via browser DevTools / WebSocket test).
  - [ ] **Battle End Test:** Countdown reaching `00:00` closes terminals, stops containers, generates `battleReport`, and displays the winner & timeline.

### Milestone 4: Solo Attack-Bot Mode, Polish, Reports & Cloud VM Migration (Weeks 9–12)
- **Deliverables:**
  - Solo Blue Team Practice Mode using `attack-bot.sh` (automated 4-stage attack runner).
  - Print-to-PDF styling + JSON/Markdown report export (`/api/reports/:roomId/export`).
  - Admin Governance Console (user ban/unban, room monitor, force-terminate room).
  - Second Scenario (*Scenario 2*, e.g., Misconfigured API / JWT & File Upload) **only after Milestone 3 passes 100%**.
  - Production `docker-compose.prod.yml` tested on a Linux VM with multiple concurrent student laptops.
- **Milestone 4 Testing Criteria (Pass/Fail Gates):**
  - [ ] Solo student launches Scenario 1 in `solo_blue_bot` mode, receives realistic staggered Suricata alerts, defends, and completes a full scored debrief alone.
  - [ ] Admin force-terminates an active room; containers clean up and connected users receive immediate termination notice.
  - [ ] Exporting JSON/Markdown and Print-to-PDF produces a clean, complete post-battle report.
  - [ ] Full deployment boots on a Linux Cloud VM from `.env` + `docker compose` with 2+ concurrent isolated battle rooms running simultaneously.

---

## Next Step

This repository currently contains only the approved architectural blueprint and implementation plan (`README.md`). Application coding begins at **Milestone 1** once the team reviews and confirms this plan.
