import React from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  CreditCard,
  Globe,
  KeyRound,
  Landmark,
  Lock,
  MailCheck,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Zap,
} from "lucide-react";

const FEATURES = [
  {
    icon: CreditCard,
    title: "Instant Virtual VISA Cards",
    desc: "Issue virtual debit cards the moment your KYC is verified. Freeze or unfreeze in one tap and set custom monthly spending limits.",
  },
  {
    icon: TrendingUp,
    title: "High-Yield Virtual Savings",
    desc: "Earn up to 4.85% APY on your savings balance with instant internal transfers between your Checking and Savings accounts.",
  },
  {
    icon: Globe,
    title: "P2P & Global Wire Transfers",
    desc: "Send instant peer-to-peer transfers by email or account number, plus domestic ACH and external wire transfers.",
  },
  {
    icon: ShieldCheck,
    title: "4-Step Verified Onboarding",
    desc: "Every client completes identity basics, dual Email & SMS OTP, KYC document screening, and PIN security setup.",
  },
  {
    icon: Award,
    title: "Dynamic Account Tiers",
    desc: "Start at Tier 1 Starter or unlock Tier 2 Verified ($15,000/day) and Tier 3 Premier ($100,000/day) as your verification grows.",
  },
  {
    icon: Lock,
    title: "PIN & Audit Protection",
    desc: "Every outgoing transfer is authorized by your 4-digit Transaction PIN, 2FA protection, and a real-time security audit log.",
  },
];

const ONBOARDING_STEPS = [
  {
    step: "01",
    icon: UserCheck,
    title: "Identity & Profile",
    desc: "Provide your legal name, email, mobile number, date of birth (18+), and strong account credentials.",
  },
  {
    step: "02",
    icon: MailCheck,
    title: "Dual OTP Verification",
    desc: "Confirm ownership of both your email address and mobile number with 6-digit one-time passcodes.",
  },
  {
    step: "03",
    icon: ShieldCheck,
    title: "KYC Document Check",
    desc: "Upload your Government ID and Proof of Address with biometric consent for automated KYC screening.",
  },
  {
    step: "04",
    icon: KeyRound,
    title: "PIN & Tier Activation",
    desc: "Set your 4-digit Transaction PIN, security question, and receive your assigned Tier & virtual accounts.",
  },
];

const TIER_CARDS = [
  {
    name: "Tier 1 — Starter",
    tag: "Basic Verification",
    daily: "$1,000 / day",
    monthly: "$5,000 / mo",
    apy: "1.50% APY",
    featured: false,
    items: [
      "Virtual Checking Account",
      "Email & SMS OTP Verified",
      "Instant P2P Transfers",
      "Upgrade to Tier 2 Anytime",
    ],
  },
  {
    name: "Tier 2 — Verified",
    tag: "Most Popular",
    daily: "$15,000 / day",
    monthly: "$50,000 / mo",
    apy: "4.25% APY",
    featured: true,
    items: [
      "Checking + High-Yield Savings",
      "Instant Virtual VISA Debit Card",
      "External ACH & Wire Transfers",
      "Full Government ID & Address KYC",
    ],
  },
  {
    name: "Tier 3 — Premier",
    tag: "Private Banking",
    daily: "$100,000 / day",
    monthly: "$500,000 / mo",
    apy: "4.85% APY",
    featured: false,
    items: [
      "Unlimited Account Balance Cap",
      "Priority International Wires",
      "Enhanced Due Diligence (EDD)",
      "Zero FX & Wire Fees",
    ],
  },
];

export default function LandingPage({ onOpenSignup, onOpenLogin }) {
  return (
    <div className="landing-page">
      {/* Top Navbar */}
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <div className="brand-mark" style={{ color: "#0f172a" }}>
            <div className="brand-icon">
              <Landmark size={20} />
            </div>
            <span>Meridian Digital Bank</span>
          </div>

          <nav className="landing-links">
            <a href="#features">Features</a>
            <a href="#verification">4-Step Verification</a>
            <a href="#tiers">Account Tiers</a>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onOpenLogin} style={{ padding: "8px 14px", fontSize: "0.86rem" }}>
              Sign In
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenSignup} style={{ padding: "8px 16px", fontSize: "0.86rem" }}>
              Open Account
            </button>
          </div>
        </div>
      </header>

      {/* Blue Hero Section */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div>
            <span className="hero-pill">
              <Zap size={14} /> Virtual Banking • 4-Step Verified Onboarding
            </span>
            <h1 className="hero-title">
              Virtual Banking Engineered for Verified Speed &amp; Trust.
            </h1>
            <p className="hero-subtitle">
              Open a full-featured virtual checking and high-yield savings account in minutes. Complete our 4-step KYC verification to unlock instant virtual VISA cards, PIN-secured transfers, and tiered banking limits up to $100,000/day.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn hero-btn-primary" onClick={onOpenSignup}>
                Open Virtual Account <ArrowRight size={17} />
              </button>
              <button type="button" className="btn hero-btn-ghost" onClick={onOpenLogin}>
                Client Sign In
              </button>
            </div>
            <div className="hero-trust-row">
              <span><CheckCircle2 size={15} color="#38bdf8" /> 256-Bit Encrypted</span>
              <span><CheckCircle2 size={15} color="#38bdf8" /> Instant KYC Tiers</span>
              <span><CheckCircle2 size={15} color="#38bdf8" /> Virtual VISA Cards</span>
            </div>
          </div>

          {/* Visual Virtual Banking Preview */}
          <div className="hero-preview-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: "0.72rem", color: "#93c5fd", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Consolidated Virtual Balance
                </div>
                <div className="mono" style={{ fontSize: "2rem", fontWeight: 700, color: "#fff", marginTop: 4 }}>
                  $47,250.75
                </div>
              </div>
              <span className="badge" style={{ background: "rgba(56, 189, 248, 0.2)", color: "#7dd3fc" }}>
                Tier 2 • KYC Verified
              </span>
            </div>

            <div className="hero-mini-grid">
              <div className="hero-mini-box">
                <div style={{ fontSize: "0.75rem", color: "#bfdbfe" }}>Checking</div>
                <div className="mono" style={{ fontSize: "1.1rem", fontWeight: 700, color: "#fff", marginTop: 2 }}>$14,850.75</div>
                <div style={{ fontSize: "0.7rem", color: "#93c5fd", marginTop: 4 }}>•••• 4512</div>
              </div>
              <div className="hero-mini-box">
                <div style={{ fontSize: "0.75rem", color: "#bfdbfe" }}>High-Yield Savings</div>
                <div className="mono" style={{ fontSize: "1.1rem", fontWeight: 700, color: "#fff", marginTop: 2 }}>$32,400.00</div>
                <div style={{ fontSize: "0.7rem", color: "#34d399", marginTop: 4 }}>4.25% APY Active</div>
              </div>
            </div>

            <div className="hero-virtual-visa">
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "#bfdbfe" }}>
                <span>MERIDIAN VIRTUAL CARD</span>
                <span>VISA</span>
              </div>
              <div className="mono" style={{ fontSize: "1.05rem", letterSpacing: "0.12em", color: "#fff", margin: "12px 0 8px" }}>
                4532 •••• •••• 7890
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "#93c5fd" }}>
                <span>PIN-PROTECTED</span>
                <span>LIMIT $15,000/DAY</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="landing-metrics">
        <div className="landing-container metrics-grid">
          <div className="metric-item">
            <div className="metric-val">4-Step</div>
            <div className="metric-lbl">Identity &amp; KYC Verification</div>
          </div>
          <div className="metric-item">
            <div className="metric-val">4.85%</div>
            <div className="metric-lbl">Premier Savings APY</div>
          </div>
          <div className="metric-item">
            <div className="metric-val">$100K</div>
            <div className="metric-lbl">Daily Tier 3 Wire Limit</div>
          </div>
          <div className="metric-item">
            <div className="metric-val">24/7</div>
            <div className="metric-lbl">Instant P2P &amp; Card Controls</div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="section-head">
            <span className="badge badge-blue">Platform Capabilities</span>
            <h2>Everything You Need in a Modern Virtual Bank</h2>
            <p>Built on a Python FastAPI ledger with real-time tier enforcement, virtual cards, and institutional security.</p>
          </div>

          <div className="grid-3">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <div key={i} className="feature-card">
                  <div className="feature-icon">
                    <Icon size={20} color="#1d4ed8" />
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4-Step Verification Section */}
      <section id="verification" className="landing-section landing-section-blue">
        <div className="landing-container">
          <div className="section-head">
            <span className="badge" style={{ background: "rgba(255,255,255,0.14)", color: "#bfdbfe" }}>
              Seamless Onboarding
            </span>
            <h2 style={{ color: "#fff" }}>4-Step Verification &amp; KYC Process</h2>
            <p style={{ color: "#bfdbfe" }}>
              Complete our guided verification flow during sign-up to activate your virtual bank accounts and unlock your tier.
            </p>
          </div>

          <div className="steps-grid">
            {ONBOARDING_STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.step} className="onboarding-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <span className="mono" style={{ fontSize: "0.85rem", fontWeight: 700, color: "#38bdf8" }}>
                      STEP {s.step}
                    </span>
                    <Icon size={20} color="#93c5fd" />
                  </div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tiers Section */}
      <section id="tiers" className="landing-section">
        <div className="landing-container">
          <div className="section-head">
            <span className="badge badge-blue">Transparent Limits</span>
            <h2>Account Tiers Assigned at Registration</h2>
            <p>Your initial tier is assigned automatically based on your KYC verification, with instant upgrades anytime.</p>
          </div>

          <div className="grid-3">
            {TIER_CARDS.map((t) => (
              <div key={t.name} className={`tier-landing-card ${t.featured ? "featured" : ""}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 700 }}>{t.name}</h3>
                  <span className={`badge ${t.featured ? "badge-blue" : "badge-slate"}`}>{t.tag}</span>
                </div>
                <div className="mono" style={{ fontSize: "1.45rem", fontWeight: 700, color: "#1d4ed8", margin: "10px 0 4px" }}>
                  {t.daily}
                </div>
                <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: 16 }}>
                  {t.monthly} • <strong>{t.apy}</strong>
                </div>

                <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 9, marginBottom: 22, fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                  {t.items.map((item, idx) => (
                    <li key={idx} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <CheckCircle2 size={15} color="#1d4ed8" style={{ flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={`btn ${t.featured ? "btn-primary" : "btn-secondary"}`}
                  style={{ width: "100%" }}
                  onClick={onOpenSignup}
                >
                  Get Started <ArrowRight size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA + Footer */}
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="footer-cta">
            <div>
              <h2 style={{ fontSize: "1.55rem", fontWeight: 700, color: "#fff" }}>
                Ready to open your Meridian Virtual Account?
              </h2>
              <p style={{ color: "#bfdbfe", marginTop: 6, fontSize: "0.92rem" }}>
                Complete the 4-step verification in minutes and start banking with confidence.
              </p>
            </div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button type="button" className="btn hero-btn-primary" onClick={onOpenSignup}>
                Open Virtual Account
              </button>
              <button type="button" className="btn hero-btn-ghost" onClick={onOpenLogin}>
                Sign In
              </button>
            </div>
          </div>

          <div className="footer-bottom">
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#cbd5e1", fontWeight: 600 }}>
              <Landmark size={18} color="#60a5fa" />
              <span>Meridian Digital Bank</span>
            </div>
            <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
              © {new Date().getFullYear()} Meridian Digital Bank N.A. • Virtual Banking Platform • 256-Bit TLS
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
