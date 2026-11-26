# Meridian Digital Bank

A full-stack online banking web application built with **Python (FastAPI + SQLAlchemy + SQLite)** and **HTML / CSS / React (Vite)**.

## Key Features
- **4-Step Verification Sign-Up Flow**:
  1. **Account & Identity Basics**: Full name, email, phone, DOB (18+ validation), country, password.
  2. **Dual OTP Verification**: 6-digit Email & SMS OTP verification (with sandbox demo code display).
  3. **KYC Identity & Document Verification**: Government ID, Tax ID (last 4), residential address, document uploads (ID + Proof of Address), and biometric/liveness consent — or optional deferral to Tier 1.
  4. **Security & Tier Assignment**: 4-digit Transaction PIN, security question, 2FA toggle, and automatic **Tier 1 (Starter)** or **Tier 2 (Verified)** provisioning.
- **Account Tiers & KYC Enforcement**:
  - **Tier 1 — Starter**: $1,000 daily / $5,000 monthly transfer limit, $10,000 max balance.
  - **Tier 2 — Verified**: $15,000 daily / $50,000 monthly limit, 4.25% APY Savings, Virtual VISA Debit Card, External Wires.
  - **Tier 3 — Premier**: $100,000 daily / $500,000 monthly limit, unlimited balance, 4.85% APY Savings (unlocked via Enhanced Due Diligence).
- **Functional Banking Portal**:
  - Real-time balances, Checking & Savings accounts, P2P / Internal / External Wire transfers with 4-digit PIN verification, deposits, virtual card freeze/limit controls, and security audit logs.

## Running Locally

### 1. Start the Python Backend
```powershell
cd backend
python -m uvicorn main:app --reload --port 8000
```

### 2. Start the React Frontend
```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. You can register a new account through the 4-step verification wizard or use the built-in Demo Client (`alex.mercer@meridianbank.io` / `Meridian2026!`, PIN `4821`).
