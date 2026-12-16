import React, { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Copy,
  Check,
  Download,
  Search,
  ShieldCheck,
  Award,
  PlusCircle,
} from "lucide-react";
import { downloadPdfStatement } from "../api";

function fmtMoney(val) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(val || 0);
}

export default function Dashboard({ profile, transactions, onNavigate }) {
  const [copiedId, setCopiedId] = useState(null);
  const [search, setSearch] = useState("");
  const [exportPeriod, setExportPeriod] = useState("monthly");
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");

  const { user, tier_info, limits_usage, accounts } = profile;
  const totalBalance = accounts.reduce((acc, a) => acc + a.balance, 0);
  const pendingWithdrawals = transactions.filter(
    (t) => t.status === "pending" && (t.category === "Bank Withdrawal" || t.direction === "debit")
  );

  const dailyPct = Math.min(
    100,
    Math.round((limits_usage.daily_used / limits_usage.daily_limit) * 100)
  );
  const monthlyPct = Math.min(
    100,
    Math.round((limits_usage.monthly_used / limits_usage.monthly_limit) * 100)
  );

  function copyText(text, id) {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  const filteredTxs = transactions.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.counterparty.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.reference.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* Hero Net Balance & Tier Row */}
      <div className="grid-2">
        <div className="card-navy" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: "0.8rem", color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Total Consolidated Balance
              </div>
              <div className="mono" style={{ fontSize: "2.2rem", fontWeight: 700, marginTop: 6 }}>
                {fmtMoney(totalBalance)}
              </div>
            </div>
            <span className="badge" style={{ background: "rgba(16,185,129,0.18)", color: "#34d399" }}>
              USD • Active
            </span>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn btn-primary" onClick={() => onNavigate("transfers")}>
              <ArrowUpRight size={16} /> Send Money
            </button>
            <button
              className="btn"
              style={{ background: "rgba(255,255,255,0.1)", color: "#fff" }}
              onClick={() => onNavigate("transfers")}
            >
              <PlusCircle size={16} /> Deposit Funds
            </button>
          </div>
        </div>

        <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: "var(--brand-soft)", display: "grid", placeItems: "center" }}>
                <Award size={19} color="var(--brand-primary)" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: "1rem" }}>{tier_info.name}</div>
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  KYC:{" "}
                  <strong style={{ color: user.kyc_status === "verified" ? "var(--emerald)" : "var(--amber)" }}>
                    {user.kyc_status === "verified" ? "Verified" : "Unverified (Action Needed)"}
                  </strong>
                </div>
              </div>
            </div>
            <button className="btn btn-secondary" style={{ fontSize: "0.8rem", padding: "7px 12px" }} onClick={() => onNavigate("kyc")}>
              <ShieldCheck size={15} /> {user.tier < 3 ? "Upgrade Tier" : "View Tier"}
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", marginBottom: 4 }}>
                <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>Daily Transfer Limit</span>
                <span className="mono">
                  {fmtMoney(limits_usage.daily_used)} / {fmtMoney(limits_usage.daily_limit)}
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${dailyPct}%` }} />
              </div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", marginBottom: 4 }}>
                <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>Monthly Transfer Limit</span>
                <span className="mono">
                  {fmtMoney(limits_usage.monthly_used)} / {fmtMoney(limits_usage.monthly_limit)}
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${monthlyPct}%`, background: "#0ea5e9" }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Accounts Grid */}
      <div className="grid-2">
        {accounts.map((acc) => (
          <div key={acc.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span className="badge badge-slate" style={{ textTransform: "uppercase" }}>
                Meridian {acc.account_type}
              </span>
              {acc.account_type === "savings" && (
                <span className="badge badge-emerald">{tier_info.savings_apy}% APY</span>
              )}
            </div>
            <div className="mono" style={{ fontSize: "1.65rem", fontWeight: 700, marginBottom: 12 }}>
              {fmtMoney(acc.balance)}
            </div>
            <div style={{ display: "flex", gap: 18, fontSize: "0.8rem", color: "var(--text-secondary)", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span>Acct:</span>
                <span className="mono" style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                  {acc.account_number}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(acc.account_number, `acct-${acc.id}`)}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
                  title="Copy account number"
                >
                  {copiedId === `acct-${acc.id}` ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
                </button>
              </div>
              <div>
                <span>Routing:</span>{" "}
                <span className="mono" style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                  {acc.routing_number}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pending Withdrawals Banner */}
      {pendingWithdrawals.length > 0 && (
        <div className="card" style={{ borderLeft: "4px solid var(--amber)", background: "#fffbeb" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Clock size={18} color="var(--amber)" />
              <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "#92400e" }}>
                Pending Withdrawals ({pendingWithdrawals.length})
              </h3>
            </div>
            <span className="badge badge-amber mono">
              Total Pending: {fmtMoney(pendingWithdrawals.reduce((sum, w) => sum + w.amount, 0))}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {pendingWithdrawals.map((w) => (
              <div
                key={w.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 14px",
                  background: "#ffffff",
                  border: "1px solid #fde68a",
                  borderRadius: 10,
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{w.counterparty}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Ref: <span className="mono">{w.reference}</span> • {new Date(w.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span className="mono" style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                    -{fmtMoney(w.amount)}
                  </span>
                  <span className="badge badge-amber">Pending</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Transactions */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, marginBottom: 16, flexWrap: "wrap" }}>
          <div>
            <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Recent Ledger Activity</h3>
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
              Real-time posted &amp; settled transactions across your accounts
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ position: "relative", minWidth: 210 }}>
              <Search
                size={15}
                color="#64748b"
                style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)" }}
              />
              <input
                className="input"
                placeholder="Search merchant, ref, category..."
                style={{ paddingLeft: 34, fontSize: "0.85rem" }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input"
              aria-label="Statement Period"
              value={exportPeriod}
              onChange={(e) => setExportPeriod(e.target.value)}
              style={{ width: "auto", fontSize: "0.84rem", padding: "8px 10px" }}
            >
              <option value="weekly">Weekly (7 Days)</option>
              <option value="monthly">Monthly (30 Days)</option>
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={exporting}
              style={{ fontSize: "0.84rem", padding: "8px 12px" }}
              onClick={async () => {
                setExportErr("");
                setExporting(true);
                try {
                  await downloadPdfStatement(exportPeriod);
                } catch (err) {
                  setExportErr(err.message);
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download size={15} />
              {exporting ? "Exporting..." : "Export PDF"}
            </button>
          </div>
        </div>
        {exportErr && <div className="alert alert-error">{exportErr}</div>}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Counterparty / Description</th>
                <th>Reference</th>
                <th>Category</th>
                <th>Status</th>
                <th>Date</th>
                <th style={{ textAlign: "right" }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {filteredTxs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "var(--text-muted)", padding: 28 }}>
                    No transactions match your filter.
                  </td>
                </tr>
              ) : (
                filteredTxs.map((tx) => (
                  <tr key={tx.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: tx.direction === "credit" ? "var(--emerald-soft)" : "#f1f5f9",
                            display: "grid",
                            placeItems: "center",
                            flexShrink: 0,
                          }}
                        >
                          {tx.direction === "credit" ? (
                            <ArrowDownLeft size={16} color="var(--emerald)" />
                          ) : (
                            <ArrowUpRight size={16} color="var(--text-secondary)" />
                          )}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600 }}>{tx.counterparty}</div>
                          <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{tx.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      {tx.reference}
                    </td>
                    <td>
                      <span className="badge badge-slate">{tx.category}</span>
                    </td>
                    <td>
                      <span className={`badge ${tx.status === "pending" ? "badge-amber" : "badge-emerald"}`}>
                        {tx.status === "pending" ? "Pending" : "Successful"}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      {new Date(tx.created_at).toLocaleDateString()}
                    </td>
                    <td
                      className="mono"
                      style={{
                        textAlign: "right",
                        fontWeight: 600,
                        color: tx.direction === "credit" ? "var(--emerald)" : "var(--text-primary)",
                      }}
                    >
                      {tx.direction === "credit" ? "+" : "-"}
                      {fmtMoney(tx.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
