# AI Agent Platform Developer Guide

This document provides technical details for developers working on the AI Agent Platform.

## 1. Architecture Overview

The platform uses a layered architecture to ensure isolation, scalability, and flexibility across multiple tenants and agent types.

### 1.1 Components
- **Frontend (React 18 + Vite):** A modern, responsive dashboard for Super Admins and Org Admins, plus embeddable widgets for end-users.
- **Admin Backend (NestJS):** The core REST API responsible for organization management, agent configuration, authentication, and integration orchestration.
- **AI Runtime (FastAPI + LangGraph):** The conversational engine that executes agent logic, manages stateful conversation graphs, and handles RAG/NLU.
- **Database (PostgreSQL + PGVector):** Shared database with multi-tenant isolation via `organization_id`. Stores metadata, audit logs, and vector embeddings.

### 1.2 Tech Stack
| Tier | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, TanStack Query, Socket.IO Client |
| **Backend** | Node.js, NestJS, Drizzle ORM |
| **AI Engine** | Python, FastAPI, LangGraph, LangChain |
| **AI Providers** | AWS Bedrock (Claude), Azure OpenAI (Embeddings) |
| **Communication** | Twilio, SendGrid |

---

## 2. Environment Setup

### 2.1 Prerequisites
- Node.js 20+
- Python 3.11+
- PostgreSQL 15+ with `pgvector` extension
- Docker & Docker Compose (optional but recommended)

### 2.2 Global Configuration
The project uses several `.env` files. Copy the example files in the root and subdirectories:
```bash
cp .env.example .env
cp admin-backend/.env.example admin-backend/.env
cp ai-runtime/.env.example ai-runtime/.env
cp frontend/.env.example frontend/.env
```

---

## 3. Module Breakdown

### 3.1 Admin Backend (`/admin-backend`)
Provides the control plane for the platform.
- `src/modules/agents`: CRUD for agent instances and configurations.
- `src/modules/organizations`: Multi-tenant organization management.
- `src/modules/auth`: JWT-based auth with Role-Based Access Control (RBAC).
- `src/modules/audit`: Centralized logging for compliance (SA-003, NFR-005).

### 3.2 AI Runtime (`/ai-runtime`)
Implements the "Brain" of the agents.
- `agents/`: Contains self-contained logic for each agent type (Intake, Help Desk, Training).
- `core/`: Shared logic for communication tools, OCR, and vector search.
- `main.py`: FastAPI entry point with WebSocket support for streaming responses.

### 3.3 Frontend (`/frontend`)
The user interface layer.
- `src/components/admin`: Dashboard and configuration UI for Admins.
- `src/components/chat`: The conversational UI for end-users.
- `src/services`: API client definitions using Axios and TanStack Query.

---

## 4. Development Workflow

### 4.1 Running Locally

#### Backend
```bash
cd admin-backend
npm install
npm run db:setup     # Generates schema and runs migrations
npm run start:dev
```

#### AI Runtime
```bash
cd ai-runtime
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

### 4.2 Adding a New Agent Type
1. Create a new module in `ai-runtime/agents/`.
2. Inherit from `BaseAgent` and define the LangGraph state and nodes.
3. Register the agent in `ai-runtime/agents/__init__.py`.
4. Update the Admin Backend enum/types to support the new agent code.

---

## 5. Security & Compliance
- **Data Isolation:** Every database query MUST include an `organization_id` filter.
- **Encryption:** Use the internal encryption service for sensitive keys (Twilio/SendGrid credentials).
- **Audit Logs:** All state-changing operations in the Admin panel must be logged via the Audit Service.
