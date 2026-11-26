import React from "react";
import { ShieldCheck, Lock, Landmark, CheckCircle2, ArrowLeft } from "lucide-react";

export default function AuthLayout({ children, onBackToHome }) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside" style={{ background: "linear-gradient(165deg, #061636 0%, #0d2b6b 55%, #1d4ed8 100%)" }}>
        <div>
          <div className="brand-mark" style={{ cursor: onBackToHome ? "pointer" : "default" }} onClick={onBackToHome}>
            <div className="brand-icon">
              <Landmark size={20} />
            </div>
            <span>Meridian Digital Bank</span>
          </div>

          <div style={{ marginTop: 48 }}>
            <span className="badge" style={{ background: "rgba(59,130,246,0.18)", color: "#93c5fd" }}>
              FDIC-Insured • SOC2 Type II
            </span>
            <h1 style={{ fontSize: "1.85rem", fontWeight: 700, marginTop: 16, lineHeight: 1.2 }}>
              Institutional-grade banking, built for modern clarity.
            </h1>
            <p style={{ color: "#94a3b8", marginTop: 14, fontSize: "0.95rem" }}>
              Open a verified checking and high-yield savings account in minutes with our 4-step identity &amp; KYC verification onboarding.
            </p>
          </div>

          <div style={{ marginTop: 36, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <CheckCircle2 size={18} color="#34d399" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>4-Step Verified Onboarding</div>
                <div style={{ color: "#94a3b8", fontSize: "0.82rem" }}>
                  Identity basics, dual Email/SMS OTP, KYC document screening, and PIN security.
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <ShieldCheck size={18} color="#60a5fa" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>Tiered Compliance &amp; Limits</div>
                <div style={{ color: "#94a3b8", fontSize: "0.82rem" }}>
                  Automatic Tier 1, Tier 2, or Tier 3 Premier assignment based on your KYC level.
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <Lock size={18} color="#fbbf24" style={{ marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>PIN-Protected Transfers</div>
                <div style={{ color: "#94a3b8", fontSize: "0.82rem" }}>
                  256-bit encryption, virtual debit cards, and real-time audit logging.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: "0.78rem", color: "#64748b", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 18 }}>
          © {new Date().getFullYear()} Meridian Digital Bank N.A. • Member FDIC
        </div>
      </aside>

      <main className="auth-main" style={{ flexDirection: "column", gap: 12 }}>
        {onBackToHome && (
          <div style={{ width: "100%", maxWidth: 620 }}>
            <button
              type="button"
              onClick={onBackToHome}
              className="btn btn-secondary"
              style={{ padding: "6px 12px", fontSize: "0.82rem" }}
            >
              <ArrowLeft size={14} /> Back to Home
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
