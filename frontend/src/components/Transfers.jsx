import React, { useState } from "react";
import { ArrowRightLeft, Landmark, MessageSquare, PlusCircle, Send, ShieldAlert, Ticket } from "lucide-react";
import { apiRequest } from "../api";

const BANKS = [
  "Chase Bank",
  "Bank of America",
  "Wells Fargo",
  "Citibank",
  "Capital One",
  "TD Bank",
  "HSBC",
  "Barclays",
  "Monzo",
  "Revolut",
  "Zenith Bank",
  "GTBank",
  "Access Bank",
  "Other Bank",
];

export default function Transfers({ profile, onRefresh, onNavigate }) {
  const { accounts, user, tier_info } = profile;
  const [tab, setTab] = useState("p2p"); // p2p | internal | external_wire | deposit
  const [fromAccId, setFromAccId] = useState(accounts[0]?.id || "");
  const [toAccId, setToAccId] = useState(accounts[1]?.id || "");
  const [recipientIdentifier, setRecipientIdentifier] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [pin, setPin] = useState("");
  const [depositSource, setDepositSource] = useState("External Bank ACH (Chase ••4910)");
  const [depositPurpose, setDepositPurpose] = useState("Business Operations");
  const [depositNote, setDepositNote] = useState("");

  // Bank Withdrawal state
  const [withdrawBank, setWithdrawBank] = useState("Chase Bank");
  const [customBank, setCustomBank] = useState("");
  const [withdrawAcctNum, setWithdrawAcctNum] = useState("");
  const [withdrawHolder, setWithdrawHolder] = useState("");
  const [couponCode, setCouponCode] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleDeposit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await apiRequest("/transactions/deposit", {
        method: "POST",
        body: JSON.stringify({
          account_id: Number(fromAccId),
          amount: parseFloat(amount),
          source: depositSource,
          purpose: depositPurpose,
          purpose_note: depositNote || null,
        }),
      });
      setSuccess(`${res.message} Ref: ${res.reference}`);
      setAmount("");
      setDepositNote("");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleWithdraw(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    const bankName = withdrawBank === "Other Bank" ? customBank.trim() : withdrawBank;
    if (!bankName) {
      setError("Please enter your bank name.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest("/transactions/withdraw", {
        method: "POST",
        body: JSON.stringify({
          from_account_id: Number(fromAccId),
          bank_name: bankName,
          account_number: withdrawAcctNum,
          account_holder_name: withdrawHolder,
          amount: parseFloat(amount),
          pin,
          coupon_code: couponCode,
        }),
      });
      setSuccess(`${res.message} Ref: ${res.reference}`);
      setAmount("");
      setPin("");
      setCouponCode("");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleTransfer(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await apiRequest("/transactions/transfer", {
        method: "POST",
        body: JSON.stringify({
          from_account_id: Number(fromAccId),
          transfer_mode: tab,
          to_account_id: tab === "internal" ? Number(toAccId) : null,
          recipient_identifier: tab !== "internal" ? recipientIdentifier : null,
          recipient_name: tab !== "internal" ? recipientName : null,
          amount: parseFloat(amount),
          description: description || "Transfer",
          pin,
        }),
      });
      setSuccess(`${res.message} Ref: ${res.reference}`);
      setAmount("");
      setPin("");
      setDescription("");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <div className="card">
        <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
          {[
            { id: "p2p", label: "P2P Transfer", icon: Send },
            { id: "internal", label: "Internal", icon: ArrowRightLeft },
            { id: "external_wire", label: "External Wire", icon: Send },
            { id: "deposit", label: "Deposit Funds", icon: PlusCircle },
            { id: "withdraw", label: "Withdraw to Bank", icon: Landmark },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`btn ${tab === t.id ? "btn-primary" : "btn-secondary"}`}
                style={{ fontSize: "0.82rem", padding: "8px 12px" }}
                onClick={() => {
                  setTab(t.id);
                  setError("");
                  setSuccess("");
                }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {tab === "external_wire" && user.tier < 2 && (
          <div className="alert alert-info">
            <ShieldAlert size={18} style={{ flexShrink: 0 }} />
            <div>
              External Wire / ACH transfers require <strong>Tier 2 (Verified)</strong> KYC status. Upgrade in the KYC &amp; Tiers tab.
            </div>
          </div>
        )}

        {tab === "deposit" ? (
          <form onSubmit={handleDeposit}>
            <div className="field">
              <label>Destination Account</label>
              <select className="input" value={fromAccId} onChange={(e) => setFromAccId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Meridian {a.account_type.toUpperCase()} (••••{a.account_number.slice(-4)}) — ${a.balance.toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Funding Source</label>
              <select className="input" value={depositSource} onChange={(e) => setDepositSource(e.target.value)}>
                <option>External Bank ACH (Chase ••4910)</option>
                <option>Debit Card Instant Top-Up</option>
                <option>Direct Payroll Deposit</option>
              </select>
            </div>
            <div className="field">
              <label>Deposit Purpose (Required)</label>
              <select className="input" required value={depositPurpose} onChange={(e) => setDepositPurpose(e.target.value)}>
                <option value="Business Operations">Business Operations</option>
                <option value="Personal Savings">Personal Savings</option>
                <option value="Salary & Payroll">Salary &amp; Payroll</option>
                <option value="Investment & Trading">Investment &amp; Trading</option>
                <option value="Betting & Gaming">Betting &amp; Gaming</option>
                <option value="Real Estate & Rent">Real Estate &amp; Rent</option>
                <option value="E-Commerce & Freelance">E-Commerce &amp; Freelance</option>
                <option value="Family & Gift">Family &amp; Gift</option>
                <option value="Travel & Leisure">Travel &amp; Leisure</option>
                <option value="Bills & Utilities">Bills &amp; Utilities</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="field">
              <label>Purpose Note (Optional)</label>
              <input
                className="input"
                maxLength={200}
                placeholder="e.g. Q4 vendor settlement, sportsbook payout, savings top-up"
                value={depositNote}
                onChange={(e) => setDepositNote(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Amount (USD)</label>
              <input
                className="input mono"
                type="number"
                step="0.01"
                min="1"
                required
                placeholder="500.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%" }}>
              {loading ? "Processing Deposit..." : "Deposit Funds Now"}
            </button>
          </form>
        ) : tab === "withdraw" ? (
          <form onSubmit={handleWithdraw}>
            <div className="alert alert-info" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div style={{ fontSize: "0.82rem" }}>
                <strong>Withdrawal Coupon Required:</strong> To confirm a bank withdrawal, obtain a special one-time coupon from Customer Care.
              </div>
              {onNavigate && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: "0.78rem", padding: "6px 10px" }}
                  onClick={() => onNavigate("chat")}
                >
                  <MessageSquare size={14} /> Message Customer Care
                </button>
              )}
            </div>

            <div className="field">
              <label>From Account</label>
              <select className="input" value={fromAccId} onChange={(e) => setFromAccId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Meridian {a.account_type.toUpperCase()} (••••{a.account_number.slice(-4)}) — ${a.balance.toFixed(2)}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Select Destination Bank</label>
              <select className="input" value={withdrawBank} onChange={(e) => setWithdrawBank(e.target.value)}>
                {BANKS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {withdrawBank === "Other Bank" && (
              <div className="field">
                <label>Specify Bank Name</label>
                <input
                  className="input"
                  required
                  placeholder="Enter bank name"
                  value={customBank}
                  onChange={(e) => setCustomBank(e.target.value)}
                />
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label>Bank Account Number</label>
                <input
                  className="input mono"
                  required
                  minLength={5}
                  placeholder="0123456789"
                  value={withdrawAcctNum}
                  onChange={(e) => setWithdrawAcctNum(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Account Holder Name</label>
                <input
                  className="input"
                  required
                  placeholder="Full name on bank account"
                  value={withdrawHolder}
                  onChange={(e) => setWithdrawHolder(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label>Amount to Withdraw (USD)</label>
                <input
                  className="input mono"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  placeholder="500.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="field">
                <label>4-Digit Transaction PIN</label>
                <input
                  className="input mono"
                  type="password"
                  maxLength={4}
                  pattern="\d{4}"
                  required
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Ticket size={14} color="var(--brand-primary)" /> Special Withdrawal Coupon Code
              </label>
              <input
                className="input mono"
                required
                placeholder="MRD-000000"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%" }}>
              {loading ? "Confirming Withdrawal..." : "Confirm Bank Withdrawal"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleTransfer}>
            <div className="field">
              <label>From Account</label>
              <select className="input" value={fromAccId} onChange={(e) => setFromAccId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    Meridian {a.account_type.toUpperCase()} (••••{a.account_number.slice(-4)}) — ${a.balance.toFixed(2)}
                  </option>
                ))}
              </select>
            </div>

            {tab === "internal" ? (
              <div className="field">
                <label>To Account</label>
                <select className="input" value={toAccId} onChange={(e) => setToAccId(e.target.value)}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      Meridian {a.account_type.toUpperCase()} (••••{a.account_number.slice(-4)}) — ${a.balance.toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="field">
                  <label>
                    {tab === "p2p"
                      ? "Recipient Meridian Email or Account Number"
                      : "Beneficiary IBAN / Routing + Account Number"}
                  </label>
                  <input
                    className="input"
                    required
                    placeholder={tab === "p2p" ? "alex.mercer@meridianbank.io" : "021000021 / 992018412"}
                    value={recipientIdentifier}
                    onChange={(e) => setRecipientIdentifier(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Recipient Legal Name</label>
                  <input
                    className="input"
                    required
                    placeholder="Alex Mercer"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="form-grid">
              <div className="field">
                <label>Amount (USD)</label>
                <input
                  className="input mono"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="250.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="field">
                <label>4-Digit Transaction PIN</label>
                <input
                  className="input mono"
                  type="password"
                  maxLength={4}
                  pattern="\d{4}"
                  required
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label>Memo / Description</label>
              <input
                className="input"
                placeholder="Invoice #1042 or Monthly Transfer"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%" }}>
              {loading ? "Authorizing..." : "Authorize & Send Transfer"}
            </button>
          </form>
        )}
      </div>

      <div className="card">
        <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 12 }}>
          Tier Transfer Controls ({tier_info.name})
        </h3>
        <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: 16 }}>
          All outgoing transfers are protected by your 4-digit Transaction PIN and real-time AML/Tier limit enforcement.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: "0.86rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 12px", background: "#f8fafc", borderRadius: 8 }}>
            <span>Daily Outgoing Limit</span>
            <strong className="mono">${tier_info.daily_transfer_limit.toLocaleString()}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 12px", background: "#f8fafc", borderRadius: 8 }}>
            <span>Monthly Outgoing Limit</span>
            <strong className="mono">${tier_info.monthly_transfer_limit.toLocaleString()}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 12px", background: "#f8fafc", borderRadius: 8 }}>
            <span>Maximum Balance Cap</span>
            <strong className="mono">
              {tier_info.max_balance ? `$${tier_info.max_balance.toLocaleString()}` : "Unlimited"}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
