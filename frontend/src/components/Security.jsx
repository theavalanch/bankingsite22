import React, { useState } from "react";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { apiRequest } from "../api";

export default function Security({ profile, onRefresh }) {
  const { user, audit_logs } = profile;
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function handleChangePin(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const res = await apiRequest("/security/change-pin", {
        method: "POST",
        body: JSON.stringify({ current_pin: currentPin, new_pin: newPin }),
      });
      setMsg(res.message);
      setCurrentPin("");
      setNewPin("");
      onRefresh();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleChangePw(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const res = await apiRequest("/security/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
      });
      setMsg(res.message);
      setCurrentPw("");
      setNewPw("");
      onRefresh();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {msg && <div className="alert alert-success">{msg}</div>}
      {err && <div className="alert alert-error">{err}</div>}

      <div className="grid-2">
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <KeyRound size={18} color="var(--brand-primary)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Change 4-Digit Transaction PIN</h3>
          </div>
          <form onSubmit={handleChangePin}>
            <div className="field">
              <label>Current PIN</label>
              <input className="input mono" type="password" maxLength={4} pattern="\d{4}" required value={currentPin} onChange={(e) => setCurrentPin(e.target.value)} />
            </div>
            <div className="field">
              <label>New 4-Digit PIN</label>
              <input className="input mono" type="password" maxLength={4} pattern="\d{4}" required value={newPin} onChange={(e) => setNewPin(e.target.value)} />
            </div>
            <button className="btn btn-primary" type="submit">Update PIN</button>
          </form>
        </div>

        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <Lock size={18} color="var(--brand-primary)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Change Account Password</h3>
          </div>
          <form onSubmit={handleChangePw}>
            <div className="field">
              <label>Current Password</label>
              <input className="input" type="password" required value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
            </div>
            <div className="field">
              <label>New Password (min 8 chars)</label>
              <input className="input" type="password" minLength={8} required value={newPw} onChange={(e) => setNewPw(e.target.value)} />
            </div>
            <button className="btn btn-primary" type="submit">Update Password</button>
          </form>
        </div>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={18} color="var(--emerald)" />
            <h3 style={{ fontSize: "1rem", fontWeight: 700 }}>Security &amp; Compliance Audit Log</h3>
          </div>
          <span className="badge badge-emerald">
            2FA {user.two_factor_enabled ? "Enabled" : "Disabled"}
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Details</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {audit_logs.map((log) => (
                <tr key={log.id}>
                  <td className="mono" style={{ fontWeight: 600, fontSize: "0.8rem" }}>{log.event}</td>
                  <td>{log.detail}</td>
                  <td style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
