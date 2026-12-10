import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, MessageSquare, Send, Ticket } from "lucide-react";
import { apiRequest } from "../api";

export default function Chatroom({ onNavigate }) {
  const [messages, setMessages] = useState([]);
  const [activeCoupons, setActiveCoupons] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const bottomRef = useRef(null);

  const fetchMessages = useCallback(async () => {
    try {
      const data = await apiRequest("/chat/messages");
      setMessages(data.messages || []);
      setActiveCoupons(data.active_coupons || []);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    fetchMessages();
    const id = setInterval(fetchMessages, 4000);
    return () => clearInterval(id);
  }, [fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendMessage(msgText) {
    const clean = (msgText ?? text).trim();
    if (!clean) return;
    setError("");
    setSending(true);
    try {
      await apiRequest("/chat/messages", {
        method: "POST",
        body: JSON.stringify({ message: clean }),
      });
      if (msgText === undefined) setText("");
      await fetchMessages();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  function copyCoupon(code) {
    navigator.clipboard?.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(""), 1500);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {activeCoupons.length > 0 && (
        <div className="alert alert-success" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", marginBottom: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Ticket size={18} />
            <div>
              <strong>Active Withdrawal Coupon:</strong>{" "}
              <span className="mono" style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                {activeCoupons[0]}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: "6px 10px", fontSize: "0.8rem" }}
              onClick={() => copyCoupon(activeCoupons[0])}
            >
              {copied === activeCoupons[0] ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
              {copied === activeCoupons[0] ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "6px 12px", fontSize: "0.8rem" }}
              onClick={() => onNavigate("transfers")}
            >
              Use in Withdraw
            </button>
          </div>
        </div>
      )}

      <div className="card" style={{ display: "flex", flexDirection: "column", height: "68vh", minHeight: 420, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--brand-soft)", display: "grid", placeItems: "center" }}>
              <MessageSquare size={18} color="var(--brand-primary)" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: "0.98rem" }}>Meridian Customer Care Chatroom</div>
              <div style={{ fontSize: "0.78rem", color: "var(--emerald)", fontWeight: 600 }}>
                Live Support • Withdrawal Coupon Desk
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: "0.8rem", padding: "7px 12px" }}
            disabled={sending}
            onClick={() =>
              sendMessage("Hello Customer Care, I would like to request a special withdrawal coupon to confirm my bank withdrawal.")
            }
          >
            <Ticket size={14} /> Request Withdrawal Coupon
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 18, display: "flex", flexDirection: "column", gap: 12, background: "#f8fafc" }}>
          {messages.length === 0 ? (
            <div style={{ textAlign: "center", color: "var(--text-muted)", margin: "auto", maxWidth: 360, fontSize: "0.88rem" }}>
              Send a message below or click <strong>Request Withdrawal Coupon</strong> to chat directly with Meridian Customer Care.
            </div>
          ) : (
            messages.map((m) => {
              const isUser = m.sender_role === "user";
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: isUser ? "flex-end" : "flex-start",
                    maxWidth: "78%",
                    background: isUser ? "#1d4ed8" : "#ffffff",
                    color: isUser ? "#ffffff" : "var(--text-primary)",
                    border: isUser ? "none" : "1px solid var(--border-subtle)",
                    borderRadius: 12,
                    padding: "10px 14px",
                    boxShadow: "var(--shadow-sm)",
                  }}
                >
                  <div style={{ fontSize: "0.7rem", fontWeight: 700, opacity: isUser ? 0.85 : 0.65, marginBottom: 4 }}>
                    {isUser ? "You" : m.sender_name} • {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                  <div style={{ fontSize: "0.88rem", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {m.message}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error && <div className="alert alert-error" style={{ margin: "8px 16px 0" }}>{error}</div>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          style={{ padding: 14, borderTop: "1px solid var(--border-subtle)", display: "flex", gap: 10, background: "#fff" }}
        >
          <input
            className="input"
            placeholder="Message Customer Care..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="btn btn-primary" type="submit" disabled={sending || !text.trim()}>
            <Send size={16} /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
