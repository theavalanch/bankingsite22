import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeftRight, ClipboardList, MessageSquare, Send, Ticket, Users } from "lucide-react";
import { apiRequest } from "../api";

export default function SupportPortal() {
  const [tab, setTab] = useState("chatroom"); // chatroom | withdrawals | logs
  const [threads, setThreads] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [clientInfo, setClientInfo] = useState(null);
  const [logs, setLogs] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [wSearch, setWSearch] = useState("");
  const [newWUserId, setNewWUserId] = useState("");
  const [newWBank, setNewWBank] = useState("Chase Bank");
  const [newWAmount, setNewWAmount] = useState("");
  const [newWStatus, setNewWStatus] = useState("pending");
  const [reply, setReply] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  const loadThreads = useCallback(async () => {
    try {
      const data = await apiRequest("/support/threads");
      const list = data.threads || [];
      setThreads(list);
      if (!selectedUserId && list.length > 0) {
        setSelectedUserId(list[0].user_id);
      }
    } catch {
      // ignore poll error
    }
  }, [selectedUserId]);

  const loadMessages = useCallback(async () => {
    if (!selectedUserId) return;
    try {
      const data = await apiRequest(`/support/threads/${selectedUserId}/messages`);
      setMessages(data.messages || []);
      setClientInfo(data.client || null);
    } catch {
      // ignore
    }
  }, [selectedUserId]);

  const loadLogs = useCallback(async () => {
    try {
      const data = await apiRequest("/support/logs");
      setLogs(data.logs || []);
    } catch {
      // ignore
    }
  }, []);

  const loadWithdrawals = useCallback(async () => {
    try {
      const data = await apiRequest("/support/withdrawals");
      setWithdrawals(data.withdrawals || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadThreads();
    loadLogs();
    loadWithdrawals();
    const id = setInterval(() => {
      loadThreads();
      loadMessages();
      if (tab === "logs") loadLogs();
      if (tab === "withdrawals") loadWithdrawals();
    }, 4000);
    return () => clearInterval(id);
  }, [loadThreads, loadMessages, loadLogs, loadWithdrawals, tab]);

  useEffect(() => {
    loadMessages();
  }, [selectedUserId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSendReply(e) {
    e.preventDefault();
    if (!reply.trim() || !selectedUserId) return;
    setError("");
    setNotice("");
    setLoading(true);
    try {
      await apiRequest(`/support/threads/${selectedUserId}/messages`, {
        method: "POST",
        body: JSON.stringify({ message: reply.trim() }),
      });
      setReply("");
      await Promise.all([loadMessages(), loadThreads(), loadLogs()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleIssueCoupon() {
    if (!selectedUserId) return;
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await apiRequest(`/support/threads/${selectedUserId}/issue-coupon`, {
        method: "POST",
      });
      setNotice(res.message);
      await Promise.all([loadMessages(), loadThreads(), loadLogs()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleWithdrawalStatus(tx) {
    const nextStatus = tx.status === "pending" ? "completed" : "pending";
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await apiRequest(`/support/withdrawals/${tx.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(res.message);
      await Promise.all([loadWithdrawals(), loadLogs()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminCreateWithdrawal(e) {
    e.preventDefault();
    const uid = Number(newWUserId || threads[0]?.user_id);
    if (!uid) return;
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await apiRequest("/support/withdrawals", {
        method: "POST",
        body: JSON.stringify({
          user_id: uid,
          bank_name: newWBank,
          account_number: "00004821",
          amount: parseFloat(newWAmount),
          status: newWStatus,
        }),
      });
      setNotice(res.message);
      setNewWAmount("");
      await Promise.all([loadWithdrawals(), loadLogs()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          className={`btn ${tab === "chatroom" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setTab("chatroom")}
        >
          <MessageSquare size={16} /> Client Chatroom
        </button>
        <button
          type="button"
          className={`btn ${tab === "withdrawals" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => {
            setTab("withdrawals");
            loadWithdrawals();
          }}
        >
          <ArrowLeftRight size={16} /> Manage Withdrawals
        </button>
        <button
          type="button"
          className={`btn ${tab === "logs" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => {
            setTab("logs");
            loadLogs();
          }}
        >
          <ClipboardList size={16} /> Customer Care Logs
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {tab === "chatroom" ? (
        <div className="support-grid">
          {/* Client Thread List */}
          <div className="card" style={{ padding: 14, maxHeight: "70vh", overflowY: "auto" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: "0.92rem", marginBottom: 12 }}>
              <Users size={16} color="var(--brand-primary)" /> Registered Clients ({threads.length})
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {threads.map((t) => {
                const active = t.user_id === selectedUserId;
                return (
                  <button
                    key={t.user_id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(t.user_id);
                      setNotice("");
                    }}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      borderRadius: 10,
                      border: active ? "1.5px solid var(--brand-primary)" : "1px solid var(--border-subtle)",
                      background: active ? "var(--brand-soft)" : "#fff",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: "0.88rem" }}>{t.full_name}</span>
                      <span className="badge badge-slate">Tier {t.tier}</span>
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: 2 }}>{t.email}</div>
                    {t.last_message && (
                      <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {t.last_sender_role === "support" ? "Care: " : "Client: "}
                        {t.last_message}
                      </div>
                    )}
                    {t.active_coupon && (
                      <div className="mono" style={{ fontSize: "0.72rem", color: "var(--emerald)", fontWeight: 700, marginTop: 4 }}>
                        Active Coupon: {t.active_coupon}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Chat Thread */}
          <div className="card" style={{ display: "flex", flexDirection: "column", height: "70vh", minHeight: 440, padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <div style={{ fontWeight: 700 }}>{clientInfo ? clientInfo.full_name : "Select a client"}</div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  {clientInfo ? `${clientInfo.email} • Tier ${clientInfo.tier} • KYC: ${clientInfo.kyc_status}` : "Choose a client from the list"}
                </div>
              </div>
              {selectedUserId && (
                <button
                  type="button"
                  className="btn btn-dark"
                  disabled={loading}
                  onClick={handleIssueCoupon}
                  style={{ fontSize: "0.82rem", padding: "8px 14px" }}
                >
                  <Ticket size={15} /> Issue &amp; Send Withdrawal Coupon
                </button>
              )}
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: 18, display: "flex", flexDirection: "column", gap: 10, background: "#f8fafc" }}>
              {messages.length === 0 ? (
                <div style={{ margin: "auto", color: "var(--text-muted)", fontSize: "0.88rem" }}>
                  No messages in this thread yet. Send a message or issue a withdrawal coupon.
                </div>
              ) : (
                messages.map((m) => {
                  const isSupport = m.sender_role === "support";
                  return (
                    <div
                      key={m.id}
                      style={{
                        alignSelf: isSupport ? "flex-end" : "flex-start",
                        maxWidth: "78%",
                        background: isSupport ? "#0b1426" : "#ffffff",
                        color: isSupport ? "#ffffff" : "var(--text-primary)",
                        border: isSupport ? "none" : "1px solid var(--border-subtle)",
                        borderRadius: 12,
                        padding: "10px 14px",
                      }}
                    >
                      <div style={{ fontSize: "0.7rem", fontWeight: 700, opacity: 0.7, marginBottom: 4 }}>
                        {isSupport ? "Customer Care (You)" : m.sender_name} •{" "}
                        {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <div style={{ fontSize: "0.88rem", whiteSpace: "pre-wrap" }}>{m.message}</div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSendReply}
              style={{ padding: 14, borderTop: "1px solid var(--border-subtle)", display: "flex", gap: 10, background: "#fff" }}
            >
              <input
                className="input"
                placeholder="Write a message to client..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                disabled={!selectedUserId}
              />
              <button className="btn btn-primary" type="submit" disabled={loading || !reply.trim() || !selectedUserId}>
                <Send size={16} /> Send
              </button>
            </form>
          </div>
        </div>
      ) : tab === "withdrawals" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="card">
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 10 }}>
              Record Withdrawal for Client
            </h3>
            <form onSubmit={handleAdminCreateWithdrawal} className="form-grid" style={{ alignItems: "end" }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Select Client</label>
                <select
                  className="input"
                  value={newWUserId || threads[0]?.user_id || ""}
                  onChange={(e) => setNewWUserId(e.target.value)}
                >
                  {threads.map((t) => (
                    <option key={t.user_id} value={t.user_id}>
                      {t.full_name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Bank Name</label>
                <input className="input" required value={newWBank} onChange={(e) => setNewWBank(e.target.value)} />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Amount (USD)</label>
                <input
                  className="input mono"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  placeholder="500.00"
                  value={newWAmount}
                  onChange={(e) => setNewWAmount(e.target.value)}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Initial Status</label>
                <select className="input" value={newWStatus} onChange={(e) => setNewWStatus(e.target.value)}>
                  <option value="pending">Pending</option>
                  <option value="completed">Successful</option>
                </select>
              </div>
              <button className="btn btn-primary" type="submit" disabled={loading || threads.length === 0}>
                Add Withdrawal
              </button>
            </form>
          </div>

          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>All Client Withdrawals</h3>
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  Switch any client withdrawal between Pending and Successful
                </p>
              </div>
              <input
                className="input"
                placeholder="Filter by client name, email, bank..."
                style={{ maxWidth: 260, fontSize: "0.85rem" }}
                value={wSearch}
                onChange={(e) => setWSearch(e.target.value)}
              />
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Bank / Reference</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Switch Status</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawals
                    .filter((w) => {
                      if (!wSearch.trim()) return true;
                      const q = wSearch.toLowerCase();
                      return (
                        w.user_name.toLowerCase().includes(q) ||
                        w.user_email.toLowerCase().includes(q) ||
                        w.counterparty.toLowerCase().includes(q) ||
                        w.reference.toLowerCase().includes(q)
                      );
                    })
                    .map((w) => (
                      <tr key={w.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{w.user_name}</div>
                          <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>{w.user_email}</div>
                        </td>
                        <td>
                          <div>{w.counterparty}</div>
                          <div className="mono" style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>{w.reference}</div>
                        </td>
                        <td className="mono" style={{ fontWeight: 700 }}>${w.amount.toFixed(2)}</td>
                        <td>
                          <span className={`badge ${w.status === "pending" ? "badge-amber" : "badge-emerald"}`}>
                            {w.status === "pending" ? "Pending" : "Successful"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className={`btn ${w.status === "pending" ? "btn-primary" : "btn-secondary"}`}
                            style={{ fontSize: "0.78rem", padding: "6px 12px" }}
                            disabled={loading}
                            onClick={() => handleToggleWithdrawalStatus(w)}
                          >
                            {w.status === "pending" ? "Mark Successful" : "Mark Pending"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  {withdrawals.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", color: "var(--text-muted)", padding: 24 }}>
                        No client withdrawals recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: 4 }}>
            Customer Care Activity Logs (Staff Only)
          </h3>
          <p style={{ fontSize: "0.83rem", color: "var(--text-muted)", marginBottom: 16 }}>
            Audit trail of all Customer Care messages, issued withdrawal coupons, and client redemptions.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Agent</th>
                  <th>Client</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", color: "var(--text-muted)", padding: 24 }}>
                      No Customer Care logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.id}>
                      <td><span className="badge badge-blue mono">{l.action}</span></td>
                      <td style={{ fontWeight: 600 }}>{l.agent_name}</td>
                      <td className="mono" style={{ fontSize: "0.8rem" }}>{l.target_user_email || "—"}</td>
                      <td>{l.detail}</td>
                      <td style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        {new Date(l.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
