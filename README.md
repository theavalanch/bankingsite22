# Meridian Bank

A full-stack online banking web application built with **Python (FastAPI + SQLAlchemy + SQLite)** and **HTML / CSS / React (Vite)**.

## Key Features
- **4-Step Verification Sign-Up Flow**:
  1. **Account & Identity Basics**: Full name, email, phone, DOB (18+ validation), country, password.
  2. **Dual OTP Verification**: 6-digit Email & SMS OTP verification (with instant verification gateway code display).
  3. **KYC Identity & Document Verification**: Government ID, Tax ID (last 4), residential address, document uploads (ID + Proof of Address), and biometric/liveness consent — or optional deferral to Tier 1.
  4. **Security & Tier Assignment**: 4-digit Transaction PIN, security question, 2FA toggle, and automatic **Tier 1 (Starter)** or **Tier 2 (Verified)** provisioning.
- **Account Tiers & KYC Enforcement**:
  - **Tier 1 — Starter**: $1,000 daily / $5,000 monthly transfer limit, $10,000 max balance.
  - **Tier 2 — Verified**: $15,000 daily / $50,000 monthly limit, 4.25% APY Savings, VISA Debit Card, External Wires.
  - **Tier 3 — Premier**: $100,000 daily / $500,000 monthly limit, unlimited balance, 4.85% APY Savings (unlocked via Enhanced Due Diligence).
- **Functional Banking Portal**:
  - Real-time balances, Checking & Savings accounts, P2P / Internal / External Wire transfers with 4-digit PIN verification, deposits, card freeze/limit controls, and security audit logs.
- **Forgot Password**: Single-use reset links expire after 30 minutes and are sent to the account email address.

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

Open `http://localhost:5173` in your browser. You can register a new account through the 4-step verification wizard or use the pre-seeded Client Account (`alex.mercer@meridianbank.io` / `Meridian2026!`, PIN `4821`).

## Password Reset Email

Configure SMTP before users can request password resets. Set these environment variables in Render's service settings (the corresponding variables are declared in `render.yaml`):

- `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL`
- `SMTP_PORT` (defaults to `587`) and `SMTP_USE_SSL` (defaults to `false`; use `true` for implicit TLS, commonly port `465`)
- Optionally set `FRONTEND_URL` if the deployed frontend is hosted on a different origin. Otherwise the app uses the current service origin.

Reset requests return a generic message whether or not an account exists. Reset tokens are stored as hashes, expire after 30 minutes, and can be used once.
