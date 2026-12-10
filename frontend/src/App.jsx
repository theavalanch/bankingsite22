import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRightLeft,
  CreditCard,
  Headset,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { apiRequest, getToken, setToken } from "./api";
import AuthLayout from "./components/AuthLayout";
import LandingPage from "./components/LandingPage";
import Login from "./components/Login";
import SignupWizard from "./components/SignupWizard";
import Dashboard from "./components/Dashboard";
import Transfers from "./components/Transfers";
import Cards from "./components/Cards";
import KycTiers from "./components/KycTiers";
import Security from "./components/Security";
import Chatroom from "./components/Chatroom";
import SupportPortal from "./components/SupportPortal";

const NAV = [
  { id: "overview", label: "Overview", shortLabel: "Home", icon: LayoutDashboard },
  { id: "transfers", label: "Transfers & Withdraw", shortLabel: "Transfer", icon: ArrowRightLeft },
  { id: "cards", label: "Cards", shortLabel: "Cards", icon: CreditCard },
  { id: "kyc", label: "KYC & Account Tiers", shortLabel: "KYC/Tier", icon: ShieldCheck },
  { id: "chat", label: "Customer Care Chat", shortLabel: "Chat", icon: MessageSquare },
  { id: "security", label: "Security & Audit", shortLabel: "Security", icon: Lock },
];

export default function App() {
  const resetToken = new URLSearchParams(window.location.hash.slice(1)).get("reset_token");
  const [authMode, setAuthMode] = useState(resetToken ? "login" : "landing"); // landing | login | signup
  const [page, setPage] = useState("overview");
  const [profile, setProfile] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(Boolean(getToken()) && !resetToken);

  const loadData = useCallback(async () => {
    if (!getToken()) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [meRes, txRes] = await Promise.all([
        apiRequest("/me"),
        apiRequest("/transactions"),
      ]);
      setProfile(meRes);
      setTransactions(txRes.transactions || []);
    } catch {
      setToken(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!resetToken) {
      loadData();
    }
  }, [loadData, resetToken]);

  function handleLogout() {
    setToken(null);
    setProfile(null);
    setPage("overview");
  }

  function clearResetTokenFromUrl() {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.slice(1));
    hashParams.delete("reset_token");
    url.hash = hashParams.toString();
    window.history.replaceState({}, "", url);
  }

  function handleCancelPasswordReset() {
    clearResetTokenFromUrl();
    setAuthMode("login");
  }

  function handlePasswordReset() {
    clearResetTokenFromUrl();
    setToken(null);
    setProfile(null);
    setLoading(false);
    setAuthMode("login");
  }

  if (loading && !profile) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "var(--text-secondary)" }}>
        Loading Meridian Bank...
      </div>
    );
  }

  if (!profile) {
    if (authMode === "landing") {
      return (
        <LandingPage
          onOpenSignup={() => setAuthMode("signup")}
          onOpenLogin={() => setAuthMode("login")}
        />
      );
    }
    return (
      <AuthLayout onBackToHome={() => setAuthMode("landing")}>
        {authMode === "login" ? (
          <Login
            onSuccess={loadData}
            onSwitchToSignup={() => setAuthMode("signup")}
            resetToken={resetToken}
            onPasswordReset={handlePasswordReset}
            onCancelPasswordReset={handleCancelPasswordReset}
          />
        ) : (
          <SignupWizard
            onSuccess={loadData}
            onSwitchToLogin={() => setAuthMode("login")}
          />
        )}
      </AuthLayout>
    );
  }

  const { user, tier_info } = profile;

  if (user.role === "support") {
    return (
      <div className="app-shell">
        <aside className="sidebar">
          <div>
            <div className="brand-mark" style={{ padding: "4px 8px 24px" }}>
              <div className="brand-icon">
                <Landmark size={20} />
              </div>
              <span style={{ color: "#fff" }}>Meridian Care</span>
            </div>
            <button className="nav-item active" type="button">
              <Headset size={18} />
              <span>Support &amp; Logs</span>
            </button>
          </div>
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 16 }}>
            <div style={{ padding: "0 10px 12px" }}>
              <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#f8fafc" }}>{user.full_name}</div>
              <div style={{ fontSize: "0.75rem", color: "#34d399" }}>Customer Care Staff</div>
            </div>
            <button className="nav-item" onClick={handleLogout}>
              <LogOut size={18} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <div className="main-area">
          <header className="topbar">
            <h1 style={{ fontSize: "1.15rem", fontWeight: 700 }}>
              Customer Care Console
            </h1>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="badge badge-emerald">Staff Only</span>
              <button
                type="button"
                className="btn btn-secondary mobile-only"
                onClick={handleLogout}
                style={{ padding: "6px 10px", fontSize: "0.78rem" }}
              >
                <LogOut size={14} />
              </button>
            </div>
          </header>
          <main className="content-wrap">
            <SupportPortal />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand-mark" style={{ padding: "4px 8px 24px" }}>
            <div className="brand-icon">
              <Landmark size={20} />
            </div>
            <span style={{ color: "#fff" }}>Meridian Bank</span>
          </div>

          <nav style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`nav-item ${page === item.id ? "active" : ""}`}
                  onClick={() => setPage(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 16 }}>
          <div style={{ padding: "0 10px 12px" }}>
            <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#f8fafc" }}>{user.full_name}</div>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>{tier_info.name}</div>
          </div>
          <button className="nav-item" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <h1 style={{ fontSize: "1.15rem", fontWeight: 700 }}>
              {NAV.find((n) => n.id === page)?.label}
            </h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className={`badge ${user.kyc_status === "verified" ? "badge-emerald" : "badge-amber"}`}>
              KYC: {user.kyc_status === "verified" ? "Verified" : "Unverified"}
            </span>
            <span className="badge badge-blue">Tier {user.tier} — {tier_info.badge}</span>
            <button
              type="button"
              className="btn btn-secondary mobile-only"
              onClick={handleLogout}
              style={{ padding: "6px 10px", fontSize: "0.78rem" }}
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          </div>
        </header>

        <main className="content-wrap">
          {page === "overview" && (
            <Dashboard profile={profile} transactions={transactions} onNavigate={setPage} />
          )}
          {page === "transfers" && (
            <Transfers profile={profile} onRefresh={loadData} onNavigate={setPage} />
          )}
          {page === "cards" && (
            <Cards profile={profile} onRefresh={loadData} onNavigate={setPage} />
          )}
          {page === "kyc" && (
            <KycTiers profile={profile} onRefresh={loadData} />
          )}
          {page === "chat" && (
            <Chatroom onNavigate={setPage} />
          )}
          {page === "security" && (
            <Security profile={profile} onRefresh={loadData} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-nav" aria-label="Mobile Navigation">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-btn ${page === item.id ? "active" : ""}`}
              onClick={() => setPage(item.id)}
            >
              <Icon size={19} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
