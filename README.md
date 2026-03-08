# Aurixa — AI-Powered Supply Chain ERP System

<div align="center">

![Aurixa ERP](https://img.shields.io/badge/Aurixa-ERP%20Platform-34d399?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSI+PHBvbHlnb24gcG9pbnRzPSIxMiwyIDIyLDguNSAyMiwxNS41IDEyLDIyIDIsMTUuNSAyLDguNSIgc3Ryb2tlPSIjMzRkMzk5IiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=)
![Convex](https://img.shields.io/badge/Convex-Real--Time%20DB-818cf8?style=for-the-badge)
![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini-fbbf24?style=for-the-badge)

**A production-grade, AI-driven supply chain ERP with real-time Convex database, multi-tier dashboards, autonomous AI agent pipeline, and a comprehensive client quality feedback system.**

</div>

---

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Convex Database Setup](#convex-database-setup)
- [Seeding the Database](#seeding-the-database)
- [Order Lifecycle & Real-Time Tracking](#order-lifecycle--real-time-tracking)
- [Client Feedback System](#client-feedback-system)
- [Dashboard Guide](#dashboard-guide)
- [AI Agent Pipeline](#ai-agent-pipeline)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Contributing](#contributing)

---

## Overview

**Aurixa** (codename: *Demandra*) is an end-to-end supply chain management platform purpose-built for industrial and manufacturing environments. It combines:

- **Real-time Convex database** for live order tracking across all stakeholders
- **Autonomous AI agents** (powered by Google Gemini) for demand analysis, procurement planning, workforce scheduling, and quality assurance review
- **3-tier dashboard system** — separate UIs for internal operators, clients, and vendors
- **Block ledger** for immutable AI and human decision tracking
- **Comprehensive quality feedback system** for clients to flag faulty products and quality issues

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        AURIXA ERP SYSTEM                        │
├────────────────┬────────────────────┬───────────────────────────┤
│  Client Portal │   ERP Command Ctr  │    Vendor Dashboard       │
│  (Port 3001)   │   (Port 3000)      │    (Port 3002)            │
│                │                    │                           │
│  • Submit req  │  • Live monitoring │  • View assigned orders   │
│  • Track order │  • AI insights     │  • Dispatch tracking      │
│  • QA Feedback │  • Approve/Reject  │  • Real-time updates      │
└───────┬────────┴─────────┬──────────┴────────────┬──────────────┘
        │                  │                         │
        └──────────────────▼─────────────────────────┘
                     ┌─────┴──────┐
                     │  CONVEX DB │  ← Real-time subscriptions
                     └─────┬──────┘
                           │
              ┌────────────▼────────────┐
              │   AI AGENT PIPELINE     │
              │  (Node.js / ts-node)    │
              │                         │
              │  1. Demand Agent        │
              │  2. Risk Assessor       │
              │  3. Procurement Agent   │
              │  4. Workforce Agent     │
              │  5. QA Agent            │
              └─────────────────────────┘
```

### Data Flow

```
Client submits order
     ↓
Convex DB (clientRequests table) ← All dashboards subscribe in real-time
     ↓
AI Pipeline polls new 'pending' orders
     ↓
Demand Agent → analyses spike detection, forecasts demand
     ↓ (if spike detected)
Procurement Agent → selects vendors, estimates costs
Workforce Agent → assigns headcount and shift schedules
     ↓
Status → 'awaiting_approval' (ERP operator reviews)
     ↓ (human approves or rejects)
Status → 'approved' | 'rejected'
     ↓ (if approved, client receives order)
Client submits Quality Feedback
     ↓
QA Agent → autonomous analysis → qualityReport stored in Convex
```

---

## Features

### 🧠 AI Agent Pipeline
- **Demand Analysis** — spike detection, forecasting, Bill of Materials generation
- **Risk Assessment** — 0–100 risk scoring, classified as low / medium / high
- **Procurement Planning** — multi-vendor allocation, cost estimation
- **Workforce Scheduling** — headcount, shifts, overtime flagging
- **QA Agent** — autonomous quality issue analysis and resolution recommendation

### 📊 ERP Command Center (Operator Dashboard)
- Real-time table of all orders from Convex with live row updates
- One-click Approve / Reject with block ledger entry
- Risk filters, status filters across full order history
- Logistics view (dispatched orders, vendors, QA alerts)
- Workforce view (total workers, overtime, spike orders)
- **Seed Demo Data** button — injects 50+ realistic orders into Convex in one click
- Live connection banner (green = connected, amber = empty DB)

### 🧾 Client Portal (User Dashboard)
- Submit demand requests directly to Convex
- Real-time pipeline tracking (pending → analysed → procuring → approved)
- Risk panel with animated bar
- Drill-down results: Demand Analysis, Bill of Materials, Procurement & Workforce Plans
- **Order Verification Banner** — confirms order ID is live in Convex DB after submit
- **Comprehensive Quality Feedback System** (see below)

### 🚚 Vendor Dashboard
- Live view of approved / dispatched orders
- Real-time status updates via Convex subscription

### 🔗 Block Ledger
- Every AI and human decision is written to `blockLedgers` table
- Immutable audit trail — pattern-indexed for fast lookup
- Human override tracking (who approved, when, with what note)

### 📦 Convex Real-Time DB
- All tables subscribe to live updates — no polling, no refresh
- Schema validated with Convex type system
- Single source of truth across all three dashboards

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Database** | [Convex](https://convex.dev) — real-time reactive DB |
| **AI Engine** | Google Gemini via `@google/genai` |
| **Backend/Agents** | Node.js / TypeScript (`ts-node`) |
| **Frontends** | Vanilla HTML + CSS + ESM JavaScript |
| **Fonts** | Google Fonts — Inter + JetBrains Mono |
| **Convex Client** | `convex@1.10.0` (ESM browser import) |
| **Serving** | `npx serve` per dashboard |

---

## Project Structure

```
aurixa-main/
│
├── convex/                    # Convex backend (schema + mutations + queries)
│   ├── schema.ts              # Table definitions (7 tables)
│   ├── requests.ts            # All queries and mutations
│   └── tsconfig.json
│
├── erp-dashboard/             # Internal operator dashboard (Port 3000)
│   ├── index.html
│   ├── app.js                 # Live Convex subscription, seed, approve/reject
│   ├── seed-data.js           # Offline seed data generator (1000 entries)
│   └── style.css
│
├── user-dashboard/            # Client portal (Port 3001)
│   ├── index.html
│   ├── app.js                 # Order submission + real-time tracking + QA feedback
│   └── style.css
│
├── vendor-dashboard/          # Vendor portal (Port 3002)
│   ├── index.html
│   ├── app.js
│   └── style.css
│
├── agents/                    # AI agent pipeline scripts
├── erp-engine/                # Core ERP engine
├── python_pipeline/           # Python-based data pipeline (optional)
├── services/                  # Shared service utilities
├── src/                       # Shared source modules
│
├── server.ts                  # Main AI agent server (runs all agents)
├── package.json
├── tsconfig.json
├── .env                       # API keys (not committed)
├── .env.example               # Template for environment variables
└── README.md
```

### Convex Tables

| Table | Purpose |
|-------|---------|
| `clientRequests` | All demand/order requests — main table |
| `clients` | Client accounts |
| `products` | Product catalogue |
| `procurementPlans` | Procurement plans per request |
| `workforcePlans` | Workforce allocation per request |
| `demandAnalysis` | AI demand analysis results |
| `vendors` | Vendor intelligence (ratings, trust scores) |
| `blockLedgers` | Immutable AI/human decision audit trail |

---

## Quick Start

### Prerequisites

- **Node.js** v18+
- **Convex account** — [convex.dev](https://convex.dev)
- **Google Gemini API key**

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```env
CONVEX_URL=https://your-deployment.convex.cloud
GEMINI_API_KEY=your-gemini-api-key
```

### 3. Deploy Convex Backend

```bash
npx convex deploy
```

### 4. Run Dashboards

Open three terminals:

```bash
# ERP Command Center (Operators)
npm run dashboard

# Client Portal
npm run user-dashboard

# Vendor Portal
npm run vendor-dashboard
```

| Dashboard | URL |
|-----------|-----|
| ERP Command Center | http://localhost:3000 |
| Client Portal | http://localhost:3001 |
| Vendor Portal | http://localhost:3002 |

### 5. Run AI Agent Pipeline

```bash
npm run dev
```

---

## Convex Database Setup

Convex is fully configured in the `convex/` directory. After running `npx convex deploy`, all tables are automatically created from `schema.ts`.

### Verifying an Order in Convex

Every order has a unique Convex ID. To verify an order exists in the DB:

```javascript
// In browser (ESM)
import { ConvexClient } from "https://esm.sh/convex@1.10.0/browser";
const client = new ConvexClient("https://your-deployment.convex.cloud");

// Get a single order by ID
const order = await client.query("requests:getOrderById", { id: "your-order-id" });
console.log(order); // Full order object with real-time status
```

- **After order submission**, the Client Portal auto-verifies the order ID in Convex and shows a confirmation banner
- **After QA feedback**, the system re-queries Convex to confirm `qualityStatus` was updated
- The ERP dashboard subscribes to `getAllRequests` — any status change (pending → approved) is reflected within milliseconds

---

## Seeding the Database

The ERP Command Center includes a **"Seed Demo Data"** button that inserts **50+ realistic orders** into Convex in one click.

### Guaranteed Distribution

Each seed run inserts exactly:

| Status | Count |
|--------|-------|
| `pending` | 5 |
| `awaiting_approval` | 8 |
| `approved` | 12 |
| `completed` | 6 |
| `rejected` | 3 |
| `analysed` | 6 |
| `procuring` | 5 |
| `workforce` | 5 |
| **Total** | **50+** |

All approved orders have realistic `humanApproval`, `approvalNote`, `aiInsights`, and optionally `qualityFeedback` fields populated.

### Via Code

```javascript
const batch = generateBatchForSeed(50); // or more
const result = await client.mutation("requests:batchSeedRequests", { requests: batch });
console.log(`Inserted ${result.inserted} orders at ${new Date(result.timestamp).toISOString()}`);
```

---

## Order Lifecycle & Real-Time Tracking

```
pending → analysed → procuring → workforce → awaiting_approval → approved
                                                               ↘ rejected
```

For non-spike orders (quantity ≤ threshold):
```
pending → analysed → awaiting_approval → approved
```

### Status Meanings

| Status | Description |
|--------|-------------|
| `pending` | Order submitted, awaiting AI analysis |
| `analysed` | Demand analysis complete, spike detected |
| `procuring` | Procurement agent selecting vendors |
| `workforce` | Workforce agent assigning staff |
| `awaiting_approval` | Awaiting human operator approval in ERP |
| `approved` | Operator approved — vendor dispatched |
| `rejected` | Operator rejected the order |
| `completed` | Delivery confirmed |

### Real-Time Updates

All dashboards use `client.onUpdate()` — Convex pushes changes instantly:

```javascript
client.onUpdate("requests:getAllRequests", {}, (data) => {
    // Fires on ANY change to clientRequests table
    allRequests = data;
    render(); // UI updates in real-time
});
```

---

## Client Feedback System

Once an order is approved and dispatched, clients can report quality or product issues directly from the Client Portal.

### Feedback Fields

| Field | Type | Description |
|-------|------|-------------|
| **Quality Rating** | 1–5 stars | Overall product quality rating |
| **Faulty Product** | Toggle | Flag the product as faulty/defective |
| **Issue Category** | Dropdown | Quality / Delivery / Quantity / Packaging / Other |
| **Severity** | Pills | Low / Medium / High |
| **Description** | Textarea | Detailed issue description with batch/defect info |

### How It Works

1. Client fills in the feedback form and clicks **"Submit Feedback to QA Agent"**
2. `reportQualityIssue` Convex mutation updates the order with:
   - `qualityFeedback` — enriched text (includes rating + faulty flag)
   - `qualityFeedbackSeverity` — low | medium | high
   - `qualityFeedbackCategory` — quality | delivery | quantity | packaging | other
   - `qualityStatus` → `"reported"`
3. The AI QA Agent autonomous review (`server.ts`) picks up `reported` orders and generates a structured `qualityReport`
4. `qualityStatus` → `"analyzed"` and `qualityReport` is saved to Convex
5. Client sees the QA Agent report in real-time

### ERP Quality Monitoring

The ERP dashboard shows QA badges on orders with feedback, and the detail panel shows:
- Raw client feedback (quoted)
- Severity and category metadata
- AI QA Agent report (or "AI Autonomous Review in progress...")

---

## Dashboard Guide

### ERP Command Center (`erp-dashboard/`)

| Element | Function |
|---------|----------|
| Stats bar | Total / Pending / Spikes / Completed live counts |
| Orders table | Click any row to see full detail in the side panel |
| Approval buttons | Approve or Reject `awaiting_approval` orders directly |
| Seed Demo Data | Insert 50+ realistic orders into Convex |
| Clear DB | Remove all records (with confirmation dialog) |
| Orders view | Filterable table by status and risk level |
| Logistics view | Dispatched orders with vendor and QA alert counts |
| Workforce view | Spike orders with worker allocation and overtime tracking |

### Client Portal (`user-dashboard/`)

| Element | Function |
|---------|----------|
| Request form | Submit new demand requests to Convex |
| Order tracker | Real-time pipeline, risk panel, AI results |
| Convex verify banner | Confirms order ID is live in DB after submit |
| QA Feedback panel | Full quality feedback form (appears after approval) |
| QA Report box | Shows AI QA Agent analysis (appears after submission) |

### Vendor Dashboard (`vendor-dashboard/`)

| Element | Function |
|---------|----------|
| Orders feed | Live view of approved orders assigned to vendors |
| Status live | Real-time status updates via Convex subscription |

---

## AI Agent Pipeline

The agent pipeline runs via `npm run dev` (`server.ts`) and continuously polls Convex for orders to process.

### Agents

| Agent | Trigger | Output |
|-------|---------|--------|
| **Demand Agent** | `pending` orders | Forecast, spike detection, BOM, `demandAnalysis` row |
| **Risk Assessor** | Post-analysis | Risk score (0–100), risk level, updates `clientRequests` |
| **Procurement Agent** | Spike detected | Vendor selection, cost estimation, `procurementPlans` rows |
| **Workforce Agent** | Spike detected | Headcount, shift schedule, `workforcePlans` rows |
| **QA Agent** | `qualityStatus = 'reported'` | Structured quality report, updates `qualityReport` in Convex |

### Block Ledger

Every AI and human decision is appended to `blockLedgers`:
```typescript
{
    inputPattern: "encoded demand context",
    outputDecision: "JSON decision object",
    context: "optional notes",
    isHuman: false,  // true for operator actions
    timestamp: Date.now()
}
```

---

## Environment Variables

```env
# .env
CONVEX_URL=https://YOUR_DEPLOYMENT.convex.cloud
GEMINI_API_KEY=your_google_gemini_api_key
```

See `.env.example` for the full template.

---

## API Reference

### Convex Queries

| Query | Args | Returns |
|-------|------|---------|
| `requests:getRequests` | — | Last 20 orders |
| `requests:getAllRequests` | — | All orders |
| `requests:getOrderById` | `{ id }` | Single order object |
| `requests:getPendingRequests` | `{ status }` | Orders by status |
| `requests:getAwaitingApproval` | — | Orders awaiting approval |
| `requests:getClientFeedbacks` | — | Orders with quality feedback |
| `requests:getDemandAnalysis` | `{ requestId }` | Demand analysis for an order |
| `requests:getProcurementPlans` | `{ requestId }` | Procurement plans for an order |
| `requests:getWorkforcePlans` | `{ requestId }` | Workforce plans for an order |
| `requests:getPendingQA` | — | Orders with `qualityStatus = reported` |
| `requests:getVendors` | — | All vendor records |

### Convex Mutations

| Mutation | Purpose |
|----------|---------|
| `requests:insertRequest` | Submit new client order |
| `requests:updateStatus` | Update order pipeline status |
| `requests:updateRisk` | Set risk score and level |
| `requests:updateSpikeDetected` | Set spike detection flag |
| `requests:updateInsights` | Store AI insights JSON |
| `requests:approveRequest` | Human approve or reject an order |
| `requests:reportQualityIssue` | Client submits quality feedback |
| `requests:updateQualityReport` | QA Agent stores analysis result |
| `requests:batchSeedRequests` | Seed multiple orders at once |
| `requests:insertDemandAnalysis` | Store demand analysis result |
| `requests:insertProcurementPlan` | Store procurement plan |
| `requests:insertWorkforcePlan` | Store workforce plan |
| `requests:insertBlockLedger` | Record a decision in the ledger |
| `requests:cleanOldRecords` | Remove invalid/legacy records |

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit changes: `git commit -m "feat: add your feature"`
4. Push to branch: `git push origin feature/your-feature`
5. Open a Pull Request

### Code Style

- TypeScript for Convex backend (`convex/`)
- Vanilla ES Modules for browser dashboards
- No framework dependencies for dashboards — plain HTML/CSS/JS
- Follow existing naming conventions (`camelCase` for JS, `kebab-case` for CSS)

---

<div align="center">

Built with ❤️ for industrial-grade supply chain management.

**Aurixa ERP** — *Intelligence at Every Stage of Your Supply Chain*

</div>