# Environment Configuration Guide

This document outlines the environment variables required for the AI Agent Platform.

## 1. Admin Backend (`admin-backend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| **DATABASE_URL** | PostgreSQL connection string for the system database. | `postgresql://user:pass@localhost:5432/db` |
| **JWT_SECRET** | Secret key for signing JWT tokens. Min 32 chars. | `super-secret-key-change-in-prod` |
| **JWT_EXPIRATION** | Access token expiration time. | `24h` |
| **JWT_REFRESH_EXPIRATION** | Refresh token expiration time. | `7d` |
| **ENCRYPTION_KEY** | 32-byte key for encrypting integration credentials. | `32-byte-hex-string-or-password` |
| **AI_RUNTIME_URL** | URL of the AI Runtime microservice. | `http://localhost:8000` |
| **REDIS_URL** | Redis connection string for caching/throttling. | `redis://localhost:6379` |
| **PORT** | Port the NestJS server listens on. | `4000` |
| **NODE_ENV** | Execution environment. | `development`, `production` |
| **THROTTLE_TTL** | Time-to-live for rate limiting. | `60` |
| **THROTTLE_LIMIT** | Max requests per TTL. | `100` |

---

## 2. AI Runtime (`ai-runtime/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| **ADMIN_BACKEND_URL** | URL of the Admin Backend for internal validation. | `http://localhost:4000` |
| **OPENAI_API_KEY** | API key for OpenAI (Embeddings, models). | `sk-...` |
| **ANTHROPIC_API_KEY** | API key for Anthropic (Claude models via Bedrock/API). | `sk-ant-...` |
| **AWS_ACCESS_KEY_ID** | AWS Access Key (Textract, Bedrock). | `AKIA...` |
| **AWS_SECRET_ACCESS_KEY** | AWS Secret Key. | `...` |
| **AWS_REGION** | AWS Region for AI services. | `us-east-1` |
| **EMBEDDING_MODEL** | Model used for vector embeddings. | `text-embedding-3-small` |
| **LLM_MODEL** | Primary LLM used for conversation logic. | `claude-3-5-sonnet-20240620` |
| **PGVECTOR_URL** | Connection string for vector storage. | `postgresql://...` |
| **REDIS_URL** | Redis connection for state/checkpoints. | `redis://localhost:6379` |
| **INTERNAL_API_KEY** | Shared secret between Backend and Runtime. | `random-secure-string` |

---

## 3. Frontend (`frontend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| **VITE_API_URL** | Base URL for Admin Backend API calls. | `http://localhost:4000` |
| **VITE_WS_URL** | WebSocket URL for AI Runtime streaming. | `ws://localhost:8000` |
| **VITE_AI_RUNTIME_URL** | REST URL for AI Runtime (Health, direct). | `http://localhost:8000` |

---

## 4. External Services

### Twilio
Requires `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER`. These are typically configured via the Admin Dashboard per Organization and stored encrypted in the database.

### SendGrid
Requires `SENDGRID_API_KEY`. Also configured via the Admin Dashboard.
