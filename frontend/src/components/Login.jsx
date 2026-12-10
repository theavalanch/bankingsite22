import React, { useState } from "react";
import { Lock, Mail, ArrowRight, Sparkles } from "lucide-react";
import { apiRequest, setToken } from "../api";

export default function Login({
  onSuccess,
  onSwitchToSignup,
  resetToken,
  onPasswordReset,
  onCancelPasswordReset,
}) {
  const [mode, setMode] = useState(resetToken ? "reset" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resetRequested, setResetRequested] = useState(false);
  const [directResetToken, setDirectResetToken] = useState("");
  const [loading, setLoading] = useState(false);

  function changeMode(nextMode) {
    setError("");
    setNotice("");
    setResetRequested(false);
    setDirectResetToken("");
    setMode(nextMode);
  }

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
      if (mode === "support-login") {
        const me = await apiRequest("/me");
        if (me?.user?.role !== "support") {
          setToken(null);
          throw new Error("Access denied: Customer Care staff credentials required.");
        }
      }
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loginClientAccount() {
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

  async function handleRequestReset(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setNotice(data.message);
      setDirectResetToken(data.reset_token || "");
      setResetRequested(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const tokenToUse = directResetToken || resetToken;
      const data = await apiRequest("/auth/password-reset/complete", {
        method: "POST",
        body: JSON.stringify({ token: tokenToUse, new_password: password }),
      });
      setPassword("");
      setConfirmPassword("");
      changeMode("login");
      setNotice(data.message);
      onPasswordReset();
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
          {mode === "request-reset"
            ? "Reset your password"
            : mode === "reset"
            ? "Choose a new password"
            : mode === "support-login"
            ? "Customer Care Staff Sign In"
            : "Sign in to Meridian"}
        </h2>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: 4 }}>
          {mode === "request-reset"
            ? "Enter the email address linked to your account."
            : mode === "reset"
            ? "Choose a new password for your account."
            : mode === "support-login"
            ? "Enter your authorized Customer Care username and passcode to open the Support & Logs console."
            : "Access your accounts, transfers, and KYC tier dashboard."}
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {mode === "request-reset" && resetRequested ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {directResetToken && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setError("");
                setNotice("");
                setMode("reset");
              }}
              style={{ width: "100%" }}
            >
              Continue to Reset Password
              <ArrowRight size={16} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => changeMode("login")}
            style={{ width: "100%" }}
          >
            Back to Sign In
          </button>
        </div>
      ) : (
        <form
          onSubmit={
            mode === "request-reset"
              ? handleRequestReset
              : mode === "reset"
              ? handleResetPassword
              : handleLogin
          }
        >
          {mode !== "reset" && (
            <div className="field">
              <label htmlFor="login-email">
                {mode === "support-login"
                  ? "Customer Care Username"
                  : mode === "login"
                  ? "Email Address or Username"
                  : "Email Address"}
              </label>
              <div style={{ position: "relative" }}>
                <Mail
                  size={16}
                  color="#64748b"
                  style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  id="login-email"
                  className="input"
                  type={mode === "request-reset" ? "email" : "text"}
                  required
                  placeholder={mode === "support-login" ? "Enter staff username" : "name@company.com"}
                  style={{ paddingLeft: 36 }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
          )}

          {mode !== "request-reset" && (
            <div className="field">
              <label htmlFor="login-password">
                {mode === "reset" ? "New Password" : mode === "support-login" ? "Staff Passcode" : "Password"}
              </label>
              <div style={{ position: "relative" }}>
                <Lock
                  size={16}
                  color="#64748b"
                  style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  id="login-password"
                  className="input"
                  type="password"
                  required
                  minLength={mode === "reset" ? 8 : undefined}
                  maxLength={mode === "reset" ? 128 : undefined}
                  placeholder="Enter password"
                  style={{ paddingLeft: 36 }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
          )}

          {mode === "reset" && (
            <div className="field">
              <label htmlFor="confirm-password">Confirm New Password</label>
              <input
                id="confirm-password"
                className="input"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          <button
            className="btn btn-primary"
            type="submit"
            disabled={loading}
            style={{ width: "100%", marginTop: 8, padding: "11px 18px" }}
          >
            {loading
              ? "Please wait..."
              : mode === "request-reset"
              ? "Send Reset Link"
              : mode === "reset"
              ? "Update Password"
              : mode === "support-login"
              ? "Sign In to Customer Care"
              : "Sign In"}
            <ArrowRight size={16} />
          </button>
        </form>
      )}

      {mode === "login" && (
        <>
          <div style={{ textAlign: "right", marginTop: 10 }}>
            <button type="button" className="text-button" onClick={() => changeMode("request-reset")}>
              Forgot password?
            </button>
          </div>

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
              Quick Client Access (Tier 2 Verified • PIN: <span className="mono">4821</span>)
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loginClientAccount}
              disabled={loading}
              style={{ width: "100%", fontSize: "0.85rem", marginBottom: 8 }}
            >
              <Sparkles size={15} color="#2563eb" />
              Sign in as Alex Mercer (Client Account)
            </button>
            <button
              type="button"
              className="btn btn-dark"
              onClick={() => {
                setEmail("");
                setPassword("");
                changeMode("support-login");
              }}
              disabled={loading}
              style={{ width: "100%", fontSize: "0.85rem" }}
            >
              Sign in as Customer Care (Staff Portal)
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
        </>
      )}

      {mode !== "login" && mode !== "request-reset" && (
        <button
          type="button"
          className="text-button"
          onClick={() => {
            changeMode("login");
            onCancelPasswordReset();
          }}
          style={{ marginTop: 16 }}
        >
          Back to Sign In
        </button>
      )}
      {mode === "request-reset" && !resetRequested && (
        <button type="button" className="text-button" onClick={() => changeMode("login")} style={{ marginTop: 16 }}>
          Back to Sign In
        </button>
      )}
    </div>
  );
}
