# AI Agent Platform (Multi-Tenant Omni-Channel Solution)

A comprehensive, enterprise-grade platform for deploying and managing AI-powered conversational agents across various channels. The platform supports specialized agents for Intake, Help Desk, and Training.

## 🚀 Overview

The AI Agent Platform allows organizations to provision, configure, and monitor specialized AI agents. Unlike a generic chatbot, these agents are designed for specific business workflows, leveraging RAG (Retrieval-Augmented Generation), OCR, and multi-channel communication (SMS, Voice, Email, Chat).

### Core Agent Types
- **AI Intake Agent:** Structured data collection and appointment scheduling with document OCR.
- **AI Help Desk Agent:** RAG-powered support using PDF knowledge bases with human escalation.
- **AI Training Agent:** Web-based learning modules with interactive simulations and assessments.

## 🏗️ Architecture

```mermaid
graph TD
    User([End User]) <--> Channels[SMS/Voice/Email/Chat]
    Channels <--> Runtime[AI Runtime - FastAPI/LangGraph]
    Runtime <--> LLM[LLM - AWS Bedrock/Claude]
    Runtime <--> DB[(PostgreSQL + PGVector)]
    Runtime <--> Ext[External APIs]
    
    Admin[Org/Super Admin] <--> Frontend[Frontend - React]
    Frontend <--> Backend[Admin Backend - NestJS]
    Backend <--> DB
    Backend <--> Providers[Twilio/SendGrid/OpenAI]
```

## 🛠️ Tech Stack

- **Frontend:** React 18, TypeScript, Vite
- **Admin Backend:** Node.js, NestJS, Drizzle ORM
- **AI Runtime:** Python 3.11, FastAPI, LangGraph, LangChain
- **Database:** PostgreSQL + PGVector
- **AI Services:** AWS Bedrock (Claude 3.5 Sonnet), Azure OpenAI (Embeddings), AWS Textract (OCR)
- **Communication:** Twilio (SMS/Voice), SendGrid (Email)

## 📁 Project Structure

| Directory | Role | Primary Tech |
| :--- | :--- | :--- |
| `admin-backend/` | Platform control plane, billing, and auth. | NestJS |
| `ai-runtime/` | Conversational engine and agent logic. | FastAPI & LangGraph |
| `frontend/` | Multi-role admin dashboards and chat UI. | React & TypeScript |
| `docs/` | Comprehensive SRS and Developer guides. | Markdown |

## 🚦 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+
- Python 3.11+

### Running with Docker
```bash
# Clone the repository

cd ai-agent-platform

# Configure environment variables
# Copy .env.example files to .env in each directory

# Start the cluster
docker-compose up -d
```

### Direct Access
- **Frontend Dashboard:** `http://localhost:3000`
- **Admin API Docs:** `http://localhost:4000/api/docs`
- **AI Runtime Health:** `http://localhost:8000/health`

## 📖 Documentation

- [Software Requirements Specification (SRS)](docs/AI_Agent_Platform_SRS.md)
- [Developer Guide](docs/developer_guide.md)
- [Environment Configuration Guide](docs/ENVIRONMENT.md)

## 🛡️ Security

- **Multi-Tenant Isolation:** Data is segmented by Organization ID at the database and vector store levels.
- **RBAC:** Fine-grained access control for Super Admins and Org Admins.
- **Audit Logging:** Comprehensive tracking of all administrative actions.
- **Encryption:** Sensitive integration credentials are encrypted at rest.

## 📄 License

This project is proprietary and confidential. © 2024-2025 Argusoft.
