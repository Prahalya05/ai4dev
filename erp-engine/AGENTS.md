# AURIXA — Autonomous ERP System

Production-ready autonomous ERP system for demand spike detection and planning.

## Tech Stack

- **Frontend**: HTML, CSS, Vanilla JavaScript
- **Backend**: Node.js, TypeScript
- **Database**: Convex Cloud (Realtime)
- **AI**: Gemini API (3 autonomous agents)

## Project Structure

```
erp-engine/
├── src/
│   ├── config/          # Environment configuration
│   ├── types/           # TypeScript interfaces
│   ├── utils/          # Utility functions
│   ├── lib/            # Third-party integrations
│   ├── frontend/
│   │   ├── erp-dashboard/    # Main ERP Command Center
│   │   ├── user-dashboard/  # Client Portal
│   │   └── shared/          # Shared styles
│   └── server.ts       # Main server entry
├── python_pipeline/    # AI agent pipelines
├── convex/            # Database schema
└── package.json
```

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.8+
- Convex account
- Gemini API key

### Installation

```bash
cd erp-engine
npm install
```

### Environment Variables

Create `.env` file:

```env
CONVEX_URL=https://your-convex-deployment.convex.cloud
GEMINI_API_KEY=your-gemini-api-key
```

### Running the Application

```bash
# Terminal 1 — ERP Engine (Backend)
npm run dev

# Terminal 2 — ERP Dashboard (Command Center)
npm run dashboard

# Terminal 3 — Client Dashboard (User Portal)
npm run user-dashboard
```

### Access Points

- **ERP Dashboard**: http://localhost:3000
- **User Dashboard**: http://localhost:3001

## Architecture

### Status Lifecycle

```
pending → analysed → procuring → workforce → awaiting_approval → approved → completed
```

### AI Agents

1. **Demand Spike Analysis Agent** — Detects demand spikes
2. **Procurement Optimization Agent** — Optimizes vendor selection
3. **Workforce Planning Agent** — Allocates workforce

## Design

Premium iPhone.com-inspired design with:
- Dark theme with subtle gradients
- Outfit + Space Mono typography
- Smooth animations and micro-interactions
- Responsive layouts
