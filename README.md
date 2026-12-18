
# KPI Drop Investigator

An AI-powered KPI investigation assistant that helps users investigate business metric drops, identify likely root causes, and recommend next actions using AI agents and real business data.

## Live Demo

- **Frontend:** https://kpi-agent-sand.vercel.app/
- **Backend:** https://kpi-agent-backend.onrender.com
- **API Documentation:** https://kpi-agent-backend.onrender.com/docs

## Features

- **AI-Powered Investigation:** Ask business questions in natural language.
- **Revenue Analysis:** Compare revenue across different time periods.
- **Root Cause Analysis:** Identify possible reasons behind KPI changes.
- **Business Insights:** Analyse performance by region, product, and channel.
- **Inventory Analysis:** Check product stock levels.
- **Promotion Analysis:** Retrieve promotional information.
- **Human-in-the-Loop Approval:** Review proposed actions before ticket creation.
- **Streaming Responses:** View investigation steps and tool outputs in real time.
- **Observability:** Monitor agent and tool activity using Langfuse.

## Architecture

```text
React + Vite Frontend
        |
        v
FastAPI Backend
        |
        v
Gemini AI Agent
        |
        v
MCP Tool Server
        |
        v
SQLite Database
```

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Python, FastAPI |
| AI Model | Google Gemini |
| Agent Framework | Custom Agent Orchestration |
| Tool Integration | Model Context Protocol (MCP) |
| Database | SQLite |
| Monitoring | Langfuse |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

## Project Structure

```text
KPI-AGENT/
│
├── backend/
│   ├── main.py
│   ├── agent.py
│   ├── mcp_server.py
│   ├── seed.py
│   ├── requirements.txt
│   └── data.db
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.tsx
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

## Available AI Tools

| Tool | Description |
|---|---|
| `compare_periods` | Compares revenue across two time periods. |
| `breakdown_by` | Analyses revenue changes by region, product, or channel. |
| `check_inventory` | Checks product inventory levels. |
| `get_promotions` | Retrieves promotional information. |
| `create_action_ticket` | Creates an action ticket after human approval. |

## API Endpoints

### POST /run

Accepts a business question and starts an AI investigation.

Example request:

```json
{
  "question": "Why did revenue drop last week?"
}
```

The endpoint streams investigation progress and results to the frontend.

### POST /approve

Handles the creation of a proposed action ticket after user approval.

Example request:

```json
{
  "title": "Revenue Drop Investigation",
  "owner": "Sales Operations",
  "details": "Investigate the decline in regional revenue."
}
```

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/sharmanipun018/KPI-AGENT.git
cd KPI-AGENT
```

### 2. Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the environment:

**Windows:**

```bash
venv\Scripts\activate
```

**Mac/Linux:**

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the backend folder:

```env
GEMINI_API_KEY=your_gemini_api_key
MODEL=gemini-3.5-flash-lite
LANGFUSE_PUBLIC_KEY=your_langfuse_public_key
LANGFUSE_SECRET_KEY=your_langfuse_secret_key
LANGFUSE_HOST=https://cloud.langfuse.com
```

Start the backend:

```bash
uvicorn main:app --reload --port 8000
```

Backend documentation:

http://localhost:8000/docs

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file:

```env
VITE_API_URL=http://localhost:8000
```

Start the frontend:

```bash
npm run dev
```

## Deployment

### Backend — Render

- Runtime: Python 3
- Root Directory: `backend`
- Build Command: `pip install -r requirements.txt`
- Start Command:

```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

### Frontend — Vercel

- Framework: Vite
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`

Environment variable:

```env
VITE_API_URL=https://kpi-agent-backend.onrender.com
```

## Key Design Decision

The application separates AI-driven investigation from action execution.

The AI agent can analyse business metrics, identify potential root causes, and recommend actions. However, ticket creation requires explicit human approval.

This human-in-the-loop approach ensures that users retain control over actions suggested by the AI.

## Future Improvements

- Integration with external ticketing platforms.
- Persistent cloud database.
- Additional business intelligence tools.
- Advanced agent evaluation and monitoring.
- Role-based approval workflows.

## Author

**Nipun Sharma**

GitHub: https://github.com/sharmanipun018
