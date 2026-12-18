# 🔥 MehrChain

**Light your own lamp. Brighten the world.**

<!-- PERSIAN_POEM:START -->
تو مگو همه بِجَنگند و زِ صُلح من چه آید؟		تو یکی نه‌‌ای هزاری تو چراغِ خود بَراَفْروز

که یکی چراغِ روشن زِ هزار مُرده بهتر		که بِهْ است یک قَدِ خوش زِ هزارْ قامَتِ کوز
<!-- PERSIAN_POEM:END -->

MehrChain is an open-source, mindful growth companion designed to help people commit to positive habits, nurture mental well-being, and spark supportive human connections through small, daily intentional actions.

- 🌐 **Landing Page:** [farzad-bahadorifar.github.io/mehrchain](https://farzad-bahadorifar.github.io/mehrchain/ "null")
    
- 📱 **Web App (PWA):** [mehrchain.pages.dev](https://mehrchain.pages.dev/ "null")
    
- 📦 **Android APK:** [Release history](https://github.com/farzad-bahadorifar/mehrchain/releases/latest). Promotion of 1.0.0 paused after a November 30, 2026 sign-in failure report. Use the [Web PWA](https://mehrchain.pages.dev/) pending device verification.
    

> **Development status:** See the [active roadmap](docs/development_roadmap.md "null"), [task evidence](docs/roadmap/completed.md "null"), and source version metadata. Local checks, deployment, and real-device acceptance are tracked separately.

[Version metadata](app-version.json)

## 🤝 Seeking Co-Founder, Contributors & Infrastructure Partners

MehrChain is built with love from Iran through an AI-augmented engineering workflow. While the full-stack architecture, PWA, Android build, and engineering roadmap are actively progressing, international payment restrictions currently block access to paid global infrastructure (such as custom domains, production Resend SMTP configuration in `D-002`, and dedicated cloud hosting).

We are actively looking for:

1. **A Global Co-Founder / Operations Partner (Based Outside Iran):** Someone who deeply resonates with mindful technology and mental well-being to co-own global operations, infrastructure provisioning, community growth, and future charity integrations.
    
2. **Infrastructure Sponsors:** Support with domain registration, transactional email (Resend), or cloud credits to help transition MehrChain from free-tier hosting (`github.io` & `pages.dev`) to a full global launch.
    
3. **Open-Source Contributors:** Frontend (Angular 21), Backend (NestJS 11), and UI/UX contributors to pick up scoped, atomic tasks from our [active roadmap](docs/development_roadmap.md "null") after checking the blockers on each card.
    

💬 **Interested in partnering or helping out?** Reach out via [GitHub Issues](https://github.com/farzad-bahadorifar/mehrchain/issues "null") or connect with the founder on X/Threads.

## 🌟 Our Philosophy

MehrChain bridges **mindful well-being** with **habit formation mechanics** and **quiet human connection**:

- **Be the Spark:** Inspired by Rumi's timeless wisdom, true transformation starts from within. Light your own lamp first before brightening the world.
    
- **Quiet Accountability:** No toxic leaderboards, punitive streak resets, or social media show-off feeds. Your chain partner sees your consistency and quietly cheers you on.
    
- **Completion-First Support:** Show up for yourself first—complete your own daily commitment to unlock sending supportive hearts to your chain (`D-008`).
    
- **Planned Journey Memories:** The approved designs cover solo and shared experiences, including past Endless attempts (`D-009`).
    
- **Mindful Companion:** **Mero** is your gentle companion that celebrates every spark, waits patiently when you are away, and unlocks custom aura colors after 21 consecutive days (`D-001`).
    
- **Kindness First:** The word _"Mehr"_ means kindness and love in Persian. MehrChain is built on empathy, self-compassion, and giving back.
    

## Before Contributing

Read [the active roadmap](docs/development_roadmap.md "null"), [decision memory](docs/roadmap/context.md "null"), and [CONTRIBUTING.md](CONTRIBUTING.md "null") before development. Use English for all project-authored development material, issue/PR text, and UI copy; keep the original Persian poem at the top of this file unchanged.

## 🌟 Key Capabilities

- **⚡ One-Tap Spark:** Energized habit completion with glow pulse animation, instant local feedback, and chain notifications.
    
- **♾️ Endless Commitments & Finite Experiences:** Commit to lifetime habits (`totalDays = -1`) or structured experiences, with dedicated solo and shared memory archives.
    
- **🔗 The Silent Chain:** Link habits with friends via invite links or QR codes featuring intelligent states (_Completed, Waiting, Resting, Fading, Journey Complete_), mutual heart reactions, and anti-spam gentle nudges.
    
- **🏆 V2 Profile, Badges & Custom Glow:** Scoped V2 interface tokens (`T26`–`T28`) with dedicated Account, Badges, Colors, and Appearance routes, plus a 21-day streak custom aura color unlock.
    
- **📱 Offline-First Engine:** Optimistic updates in `localStorage` with background synchronization to the NestJS API when network connectivity resumes.
    
- **🔐 Seamless Authentication:** 1-click Google OAuth / ID token login, stateless JWTs, and 6-digit email OTP verification.
    
- **🌐 Cloudflare API Proxy:** Built-in edge proxying (`/api/*`) on Cloudflare Pages Functions.
    

## 🛠 Tech Stack

```
mehrchain/                               # Nx 22.5 Monorepo
├── apps/
│   ├── mehrchain-frontend/              # Angular 21 (Zoneless, Signals, Tailwind 4, Capacitor 8)
│   └── mehrchain-backend/               # NestJS 11 (Prisma, PostgreSQL, JWT, Passport, Swagger)
├── libs/
│   └── shared-data/                     # Shared TypeScript contracts & interfaces
└── .agents/skills/                      # Modular AI development skills & runbooks
```

### **Frontend**

- **Framework:** Angular 21 (Zoneless change detection, Signals, Control Flow `@if/@for`)
    
- **State Management:** NgRx Signal Store (`@ngrx/signals`) with Facade pattern
    
- **Styling:** Tailwind CSS 4 with V2 HSL design tokens & system/dark/light themes
    
- **Icons:** Lucide Angular (Tree-shaken, 100% vector SVG)
    
- **Mobile & PWA:** Capacitor 8 + Ionic Angular (`mode: 'ios'`) + Angular Service Worker (`ngsw`)
    
- **Testing:** Vitest for frontend unit and component checks.
    

### **Backend**

- **Framework:** NestJS 11 (Modular architecture, DTOs, global `ValidationPipe`)
    
- **Database & ORM:** PostgreSQL (Neon Serverless) with Prisma ORM
    
- **Authentication:** Google OAuth token verification, Passport JWT (30-day expiry), bcryptjs, and Resend for OTP. Production mail delivery has a [separate verification gate](docs/roadmap/context.md#d-002).
    
- **Error Handling:** Global `AllExceptionsFilter` with normalized API error payloads
    
- **Documentation:** OpenAPI / Swagger (`/api/docs`)
    
- **Testing:** Jest for backend checks.
    

### Production hosting

Cloudflare Pages serves [MehrChain](https://mehrchain.pages.dev) and proxies
`/api/*` to the backend on **Deplexo**, which uses Neon PostgreSQL. The web app,
PWA, and Android APK use the same public API address.

See the [production deployment guide](docs/production_deployment.md) for the
Docker build, runtime settings, and deployment checks.

## 🗺️ Roadmap & Active Workstreams

Instead of vague milestones, MehrChain tracks every change as an atomic, verifiable task card in the [**Active Roadmap**](docs/development_roadmap.md).

| Card | Status | What is needed |
| --- | --- | --- |
| [T29 · Username verification](docs/roadmap/tasks/T29.md) | Blocked · P1 | Authorized disposable production account for save and removal checks after the Deplexo cutover. |
| [T30 · Profile V2](docs/roadmap/tasks/T30.md) | Blocked · P1 | Named Android phone, candidate build and test account for Chrome and installed PWA checks. |
| [T56 · Welcome cold start](docs/roadmap/tasks/T56.md) | Blocked · P1 | Android phone and verified T55 build for five fresh launches and five restarts. |

See the [completed ledger](docs/roadmap/completed.md) for T33–T53 and the [dropped ledger](docs/roadmap/dropped.md) for T31. T35–T40 cover contracts and wireframes. The full Memories experience remains planned.

## 📚 Technical Documentation

- 📐 [**Development Roadmap**](docs/development_roadmap.md) — Current task registry, review gates, release dependencies, and linked historical evidence.
    
- 🧭 [**Decisions & Known Constraints**](docs/roadmap/context.md "null") — Dated reasons (`D-001` to `D-012`), known blockers, work not to repeat, and explicit reopening conditions.
    
- 🔭 [**Product Direction**](docs/roadmap/direction.md "null") — Why the product evolved this way, near-term outcomes, and future unknowns.
    
- ✅ [**Completed Ledger**](docs/roadmap/completed.md "null") — Exact completed outcomes and verification evidence outside the active queue.
    
- 🎨 [**Wireframe Delivery Contract**](docs/ui_ux_discovery_plan.md "null") — Clickable previews and design system rules.
    
- 🔗 [**Chain Feature Specification**](docs/chain_feature_spec.md "null") — Architecture, state machine, and data models for Chain.
    
- 🤖 [**AI Context & Rules**](GEMINI.md "null") — Monorepo rules and task lifecycle protocols.
    

## 🚀 Quick Start

### Prerequisites

- **Node.js:** 22 LTS or higher
    
- **npm:** 10.x or higher
    
- **Database:** PostgreSQL (local instance or free [Neon](https://neon.tech/ "null") cloud database)
    

### 1. Clone & Install

```
git clone https://github.com/farzad-bahadorifar/mehrchain.git
cd mehrchain
npm install
```

### 2. Environment Configuration

Copy `.env.example` to `.env` and configure your variables:

```
DATABASE_URL="postgresql://user:password@host:5432/mehrchain?schema=public"
JWT_SECRET="your-development-jwt-secret"
PORT=3000
```

### 3. Initialize Database

```
npx prisma generate --schema=apps/mehrchain-backend/prisma/schema.prisma
npx prisma migrate dev --schema=apps/mehrchain-backend/prisma/schema.prisma
```

### 4. Run Development Servers

```
npm run dev
```

- 🌐 **Frontend:** `http://localhost:4300`
    
- 🔌 **Backend API:** `http://localhost:3000/api`
    
- 📖 **Swagger Docs:** `http://localhost:3000/api/docs`
    

Press `Ctrl+C` to stop both services before building on Windows: a running backend locks Prisma's `query_engine-windows.dll.node`, causing `prisma generate` to fail with `EPERM` when replacing it.

### 5. Build & Test

```
# Run frontend (Vitest) and backend (Jest) tests
npx nx run-many -t test

# Build production outputs
npm run build
```

### 6. Build Mobile / Android

```
npm run mobile:build
npx cap open android
```

## 📄 License

This project is licensed under the [MIT License](LICENSE "null").
