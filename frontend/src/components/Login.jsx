import React, { useState } from "react";
import { Lock, Mail, ArrowRight, Sparkles } from "lucide-react";
import { apiRequest, setToken } from "../api";

export default function Login({ onSuccess, onSwitchToSignup }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(data.access_token);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loginVirtualClient() {
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "alex.mercer@meridianbank.io",
          password: "Meridian2026!",
        }),
      });
      setToken(data.access_token);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card" style={{ maxWidth: 460 }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
          Sign in to Meridian
        </h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: 4 }}>
          Access your accounts, transfers, and KYC tier dashboard.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleLogin}>
        <div className="field">
          <label>Email Address</label>
          <div style={{ position: "relative" }}>
            <Mail
              size={16}
              color="#64748b"
              style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
            />
            <input
              className="input"
              type="email"
              required
              placeholder="name@company.com"
              style={{ paddingLeft: 36 }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label>Password</label>
          <div style={{ position: "relative" }}>
            <Lock
              size={16}
              color="#64748b"
              style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
            />
            <input
              className="input"
              type="password"
              required
              placeholder="••••••••"
              style={{ paddingLeft: 36 }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <button
          className="btn btn-primary"
          type="submit"
          disabled={loading}
          style={{ width: "100%", marginTop: 8, padding: "11px 18px" }}
        >
          {loading ? "Authenticating..." : "Sign In"}
          <ArrowRight size={16} />
        </button>
      </form>

      <div
        style={{
          marginTop: 20,
          padding: 14,
          borderRadius: 10,
          background: "#f8fafc",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", marginBottom: 8 }}>
          Instant Virtual Client Access (Tier 2 Verified • PIN: <span className="mono">4821</span>)
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={loginVirtualClient}
          disabled={loading}
          style={{ width: "100%", fontSize: "0.85rem" }}
        >
          <Sparkles size={15} color="#2563eb" />
          Sign in as Alex Mercer (Virtual Account)
        </button>
      </div>

      <div style={{ textAlign: "center", marginTop: 22, fontSize: "0.88rem", color: "var(--text-secondary)" }}>
        New to Meridian Bank?{" "}
        <button
          type="button"
          onClick={onSwitchToSignup}
          style={{
            background: "none",
            border: "none",
            color: "var(--brand-primary)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Open an Account (4-Step Verification)
        </button>
      </div>
    </div>
  );
}
