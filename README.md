# 🔥 MehrChain

**Light your own lamp. Brighten the world.**

<!-- PERSIAN_POEM:START -->
تو مگو همه بِجَنگند و زِ صُلح من چه آید؟		تو یکی نه‌‌ای هزاری تو چراغِ خود بَراَفْروز

که یکی چراغِ روشن زِ هزار مُرده بهتر		که بِهْ است یک قَدِ خوش زِ هزارْ قامَتِ کوز
<!-- PERSIAN_POEM:END -->

MehrChain is an open-source daily habit tracker. Check in on your own or link a habit with a friend. You can each choose a different habit and acknowledge each other’s progress with a heart.

- 🌐 **Landing Page:** [farzad-bahadorifar.github.io/mehrchain](https://farzad-bahadorifar.github.io/mehrchain/)
    
- 📱 **Web App (PWA):** [mehrchain.pages.dev](https://mehrchain.pages.dev/)
    
- **Android:** Use the [web app](https://mehrchain.pages.dev/) in Chrome or install it as a PWA. Promotion of the [signed 1.0.0 APK](https://github.com/farzad-bahadorifar/mehrchain/releases/tag/v1.0.0) is paused after a sign-in failure reported on November 30, 2026. The cause remains unconfirmed.
    

## Project status | 31 December 2026

Development is paused for replanning after the seventh stabilization review.
The reviewed application revision is [ab5f79d](https://github.com/farzad-bahadorifar/mehrchain/commit/ab5f79d).
The published Android 1.0.0 APK predates the session fixes. Device sign-in,
backup recovery and host rollback still need verification.

See the [roadmap checkpoint](docs/development_roadmap.md#session-7-checkpoint)
for completed work and outstanding evidence. No launch date has been set.

[Version metadata](app-version.json)

## 🤝 Seeking Co-Founder, Contributors & Infrastructure Partners

MehrChain is built with love from Iran through an AI-augmented engineering workflow. While the full-stack architecture, PWA, Android build, and engineering roadmap are actively progressing, international payment restrictions currently block access to paid global infrastructure (such as custom domains, production Resend SMTP configuration in `D-002`, and dedicated cloud hosting).

We are actively looking for:

1. **A Global Co-Founder / Operations Partner (Based Outside Iran):** Someone who deeply resonates with mindful technology and mental well-being to co-own global operations, infrastructure provisioning, community growth, and future charity integrations.
    
2. **Infrastructure Sponsors:** Support with domain registration, transactional email (Resend), or cloud credits to help transition MehrChain from free-tier hosting (`github.io` & `pages.dev`) to a full global launch.
    
3. **Open-Source Contributors:** Frontend (Angular 21), Backend (NestJS 11), and UI/UX contributors to pick up scoped, atomic tasks from our [active roadmap](docs/development_roadmap.md) after checking the blockers on each card.
    

💬 **Interested in partnering or helping out?** Reach out via [GitHub Issues](https://github.com/farzad-bahadorifar/mehrchain/issues) or connect with the founder on X/Threads.

## 🌟 Our Philosophy

MehrChain bridges **mindful well-being** with **habit formation mechanics** and **quiet human connection**:

- **Be the Spark:** Inspired by Rumi's timeless wisdom, true transformation starts from within. Light your own lamp first before brightening the world.
    
- **Quiet accountability:** Invite a partner without a public feed. A missed day can reset your streak.
    
- **Completion-first support:** A partner’s completed step appears in Show Up. You can acknowledge it with a heart, including the following morning (`D-008`).
    
- **Planned Journey Memories:** The approved designs cover solo and shared experiences, including past Endless attempts (`D-009`).
    
- **Mero:** Check in for the same habit on 21 consecutive days to unlock your first custom glow color (`D-001`).
    
- **Kindness First:** The word _"Mehr"_ means kindness and love in Persian. MehrChain is built on empathy, self-compassion, and giving back.
    

## Before Contributing

Read [the active roadmap](docs/development_roadmap.md), [decision memory](docs/roadmap/context.md), and [CONTRIBUTING.md](CONTRIBUTING.md) before development. Use English for all project-authored development material, issue/PR text, and UI copy; keep the original Persian poem at the top of this file unchanged.

## 🌟 Key Capabilities

- **Daily check-ins:** Mark a habit complete on the day you do it. Yesterday logging and undo are not available.
    
- **Goals and Endless habits:** An unfinished habit moves to the archive after two full missed days. Restore it in Journey to keep your history and start a fresh streak.
    
- **One-to-one Chains:** Share an invitation from Connect and send hearts in Show Up. Archiving a linked habit ends the connection. Reconnecting requires a new invitation.
    
- **Profile:** Manage your account, badges, colors and appearance.
    
- **Offline limits:** The PWA can display cached information. Account check-ins need server confirmation. Reconnect and refresh to check whether a step was saved before retrying. Sending hearts also requires a connection.
    
- **Reminders:** The web app can request notification permission but does not schedule daily reminders. The Android app uses local notifications. Delivery on a specific device requires verification.

- **Sign-in:** Public email verification and password reset delivery remain blocked pending a verified sender and configuration ([D-002](docs/roadmap/context.md#d-002)).
    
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

The documented configuration serves [MehrChain](https://mehrchain.pages.dev) via Cloudflare Pages and proxies
`/api/*` to the backend on **Deplexo**, which uses Neon PostgreSQL. The web app,
PWA, and Android APK use the same public API address. The live Deplexo route and health remain unverified.

See the [production deployment guide](docs/production_deployment.md) for the
Docker build, runtime settings, and deployment checks.

## 🗺️ Roadmap & Active Workstreams

Use the [active roadmap](docs/development_roadmap.md) for current priorities, dependencies and blockers. The [task registry](docs/roadmap/tasks.json) drives the generated cards. Design approval, implementation and release verification are separate outcomes.

See the [completed ledger](docs/roadmap/completed.md) for task evidence including T33–T53 and the [dropped ledger](docs/roadmap/dropped.md) for T31. T35–T40 cover contracts and wireframes. The full Memories experience remains planned.

## 📚 Technical Documentation

- 📐 [**Development Roadmap**](docs/development_roadmap.md) — Current task registry, review gates, release dependencies, and linked historical evidence.
    
- 🧭 [**Decisions & Known Constraints**](docs/roadmap/context.md) — Dated reasons (`D-001` to `D-012`), known blockers, work not to repeat, and explicit reopening conditions.
    
- 🔭 [**Product Direction**](docs/roadmap/direction.md) — Why the product evolved this way, near-term outcomes, and future unknowns.
    
- ✅ [**Completed Ledger**](docs/roadmap/completed.md) — Exact completed outcomes and verification evidence outside the active queue.
    
- 🎨 [**Wireframe Delivery Contract**](docs/ui_ux_discovery_plan.md) — Clickable previews and design system rules.
    
- 🔗 [**Chain Feature Specification**](docs/chain_feature_spec.md) — Architecture, state machine, and data models for Chain.
    
- [**Contributor instructions**](AGENTS.md) and [task workflow](docs/roadmap/workflow.md) — task lifecycle, evidence and review gates.
    

## 🚀 Quick Start

### Prerequisites

- **Node.js:** 22 LTS or higher
    
- **npm:** 10.x or higher
    
- **Database:** PostgreSQL (local instance or free [Neon](https://neon.tech/) cloud database)
    

### 1. Clone & Install

```
git clone https://github.com/farzad-bahadorifar/mehrchain.git
cd mehrchain
npm ci --legacy-peer-deps
```

### 2. Environment Configuration

Copy `.env.example` to `.env` and configure your variables:

```
DATABASE_URL="postgresql://user:password@host:5432/mehrchain?schema=public"
JWT_SECRET="your-development-jwt-secret"
PORT=3000
```

### 3. Initialize an empty, disposable development database

```
npx prisma generate --schema=apps/mehrchain-backend/prisma/schema.prisma
node scripts/release-migrate.cjs deploy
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

These commands sync the web build and open Android Studio. For signed builds, see the [release workflow](.github/workflows/build-apk.yml). Version 1.0.0 installs alongside RC3 under `com.mehrchain.mobile`. Sign in again for synced data. Keep RC3 installed to preserve local-only habits.
```
npm run mobile:build
npx cap open android
```

## 📄 License

This project is licensed under the [MIT License](LICENSE).
