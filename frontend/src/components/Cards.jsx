import React, { useState } from "react";
import { CreditCard, Eye, EyeOff, Snowflake, ShieldCheck } from "lucide-react";
import { apiRequest } from "../api";

export default function Cards({ profile, onRefresh, onNavigate }) {
  const { cards, user } = profile;
  const [reveal, setReveal] = useState(false);
  const [limitInput, setLimitInput] = useState(cards[0]?.spending_limit || 5000);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  if (!cards || cards.length === 0) {
    return (
      <div className="card" style={{ textAlign: "center", padding: 48 }}>
        <CreditCard size={40} color="#64748b" style={{ marginBottom: 12 }} />
        <h3 style={{ fontSize: "1.15rem", fontWeight: 700 }}>Virtual Debit Cards Unlock at Tier 2</h3>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", maxWidth: 460, margin: "8px auto 18px" }}>
          Your account is currently <strong>Tier {user.tier}</strong>. Complete KYC identity verification to unlock your instant Meridian VISA Virtual Debit Card.
        </p>
        <button className="btn btn-primary" onClick={() => onNavigate("kyc")}>
          <ShieldCheck size={16} /> Complete KYC &amp; Unlock Card
        </button>
      </div>
    );
  }

  const card = cards[0];
  const formattedNumber = reveal
    ? card.card_number.replace(/(\d{4})/g, "$1 ").trim()
    : `••••  ••••  ••••  ${card.last4}`;

  async function toggleFreeze() {
    setLoading(true);
    setMsg("");
    try {
      await apiRequest(`/cards/${card.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_frozen: !card.is_frozen }),
      });
      setMsg(card.is_frozen ? "Card unfrozen and active." : "Card frozen immediately.");
      await onRefresh();
    } finally {
      setLoading(false);
    }
  }

  async function updateLimit(e) {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    try {
      await apiRequest(`/cards/${card.id}`, {
        method: "PATCH",
        body: JSON.stringify({ spending_limit: parseFloat(limitInput) }),
      });
      setMsg("Monthly card spending limit updated.");
      await onRefresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div>
        <div
          className="card-navy"
          style={{
            minHeight: 220,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            opacity: card.is_frozen ? 0.72 : 1,
            position: "relative",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 700, letterSpacing: "0.04em", fontSize: "0.95rem" }}>
              MERIDIAN PRIVATE
            </span>
            <span className="badge" style={{ background: card.is_frozen ? "rgba(239,68,68,0.25)" : "rgba(16,185,129,0.2)", color: card.is_frozen ? "#fca5a5" : "#6ee7b7" }}>
              {card.is_frozen ? "FROZEN" : card.network}
            </span>
          </div>

          <div className="mono" style={{ fontSize: "1.35rem", letterSpacing: "0.1em", margin: "24px 0" }}>
            {formattedNumber}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div>
              <div style={{ fontSize: "0.68rem", color: "#94a3b8", textTransform: "uppercase" }}>Cardholder</div>
              <div style={{ fontSize: "0.9rem", fontWeight: 600 }}>{card.card_holder}</div>
            </div>
            <div style={{ display: "flex", gap: 20 }}>
              <div>
                <div style={{ fontSize: "0.68rem", color: "#94a3b8", textTransform: "uppercase" }}>Expires</div>
                <div className="mono" style={{ fontSize: "0.9rem" }}>{card.expiry}</div>
              </div>
              <div>
                <div style={{ fontSize: "0.68rem", color: "#94a3b8", textTransform: "uppercase" }}>CVV</div>
                <div className="mono" style={{ fontSize: "0.9rem" }}>{reveal ? card.cvv : "•••"}</div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
          <button className="btn btn-secondary" onClick={() => setReveal(!reveal)} style={{ flex: 1 }}>
            {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
            {reveal ? "Hide Details" : "Reveal Card & CVV"}
          </button>
          <button
            className={`btn ${card.is_frozen ? "btn-primary" : "btn-danger-soft"}`}
            onClick={toggleFreeze}
            disabled={loading}
            style={{ flex: 1 }}
          >
            <Snowflake size={16} />
            {card.is_frozen ? "Unfreeze Card" : "Freeze Card"}
          </button>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: 10 }}>Card Controls &amp; Limits</h3>
        <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: 16 }}>
          Control real-time authorization limits for online and contactless card transactions.
        </p>

        {msg && <div className="alert alert-success">{msg}</div>}

        <form onSubmit={updateLimit}>
          <div className="field">
            <label>Monthly Spending Limit (USD)</label>
            <input
              className="input mono"
              type="number"
              min="100"
              max="100000"
              step="100"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            Save Card Limit
          </button>
        </form>
      </div>
    </div>
  );
}
