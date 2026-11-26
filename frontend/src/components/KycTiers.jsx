import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, FileUp, ShieldCheck, Sparkles } from "lucide-react";
import { apiRequest } from "../api";

export default function KycTiers({ profile, onRefresh }) {
  const { user, kyc, tier_info } = profile;
  const [tiers, setTiers] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Tier 1 -> 2 KYC form
  const [idType, setIdType] = useState("Passport");
  const [idNumber, setIdNumber] = useState("");
  const [taxIdLast4, setTaxIdLast4] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [idFile, setIdFile] = useState(null);
  const [addrFile, setAddrFile] = useState(null);
  const [liveness, setLiveness] = useState(false);

  // Tier 2 -> 3 EDD form
  const [employment, setEmployment] = useState("Employed Full-Time");
  const [incomeBand, setIncomeBand] = useState("$150,000 – $300,000");
  const [sourceOfFunds, setSourceOfFunds] = useState("Salary & Equity Compensation");

  useEffect(() => {
    apiRequest("/tiers").then((res) => setTiers(res.tiers || [])).catch(() => {});
  }, []);

  async function handleSubmitKyc(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!idFile || !addrFile) {
      setError("Please attach both Government ID and Proof of Address.");
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("id_type", idType);
      fd.append("id_number", idNumber);
      fd.append("tax_id_last4", taxIdLast4);
      fd.append("address_line", addressLine);
      fd.append("city", city);
      fd.append("postal_code", postalCode);
      fd.append("liveness_confirmed", String(liveness));
      fd.append("id_document", idFile);
      fd.append("address_document", addrFile);

      const res = await apiRequest("/kyc/submit", { method: "POST", body: fd });
      setSuccess(res.message);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleTier3Upgrade(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await apiRequest("/kyc/upgrade-tier3", {
        method: "POST",
        body: JSON.stringify({
          employment_status: employment,
          annual_income_band: incomeBand,
          source_of_funds: sourceOfFunds,
        }),
      });
      setSuccess(res.message);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* Current Status Banner */}
      <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: "var(--brand-soft)", display: "grid", placeItems: "center" }}>
            <ShieldCheck size={24} color="var(--brand-primary)" />
          </div>
          <div>
            <div style={{ fontSize: "1.1rem", fontWeight: 700 }}>{tier_info.name}</div>
            <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              KYC Status:{" "}
              <span className={`badge ${user.kyc_status === "verified" ? "badge-emerald" : "badge-amber"}`}>
                {user.kyc_status.toUpperCase()}
              </span>
              {kyc?.id_type && (
                <span style={{ marginLeft: 10 }}>
                  • {kyc.id_type} ({kyc.id_number_masked})
                </span>
              )}
            </div>
          </div>
        </div>
        <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
          {kyc?.review_notes}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* 3-Tier Comparison */}
      <div className="grid-3">
        {tiers.map((t) => {
          const isCurrent = user.tier === t.level;
          return (
            <div
              key={t.level}
              className="card"
              style={{
                border: isCurrent ? "2px solid var(--brand-primary)" : "1px solid var(--border-subtle)",
                position: "relative",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={{ fontWeight: 700, fontSize: "1rem" }}>{t.name}</span>
                {isCurrent && <span className="badge badge-blue">Current Tier</span>}
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: 14 }}>
                {t.kyc_requirement}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.83rem", marginBottom: 14, padding: "10px 12px", background: "#f8fafc", borderRadius: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Daily Limit</span>
                  <strong className="mono">${t.daily_transfer_limit.toLocaleString()}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Monthly Limit</span>
                  <strong className="mono">${t.monthly_transfer_limit.toLocaleString()}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Savings APY</span>
                  <strong className="mono">{t.savings_apy}%</strong>
                </div>
              </div>

              <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 7, fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                {t.features.map((f, idx) => (
                  <li key={idx} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <CheckCircle2 size={15} color="var(--emerald)" style={{ marginTop: 2, flexShrink: 0 }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Upgrade Form: Tier 1 -> Tier 2 */}
      {user.tier === 1 && (
        <div className="card">
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: 6 }}>
            Complete KYC to Upgrade to Tier 2 (Verified)
          </h3>
          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: 18 }}>
            Submit your Government ID and Proof of Address to unlock $15,000 daily transfers, 4.25% APY Savings, and a Virtual Debit Card.
          </p>
          <form onSubmit={handleSubmitKyc}>
            <div className="form-grid">
              <div className="field">
                <label>Government ID Type</label>
                <select className="input" value={idType} onChange={(e) => setIdType(e.target.value)}>
                  <option>Passport</option>
                  <option>Driver's License</option>
                  <option>National ID Card</option>
                </select>
              </div>
              <div className="field">
                <label>ID Number</label>
                <input className="input mono" required value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
              </div>
              <div className="field">
                <label>Tax ID / SSN (Last 4)</label>
                <input className="input mono" required maxLength={4} value={taxIdLast4} onChange={(e) => setTaxIdLast4(e.target.value)} />
              </div>
              <div className="field">
                <label>Street Address</label>
                <input className="input" required value={addressLine} onChange={(e) => setAddressLine(e.target.value)} />
              </div>
              <div className="field">
                <label>City</label>
                <input className="input" required value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="field">
                <label>Postal Code</label>
                <input className="input mono" required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 14 }}>
              <label className="upload-box">
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
                  <FileUp size={16} color="var(--brand-primary)" /> Government ID File
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: 4 }}>
                  {idFile ? idFile.name : "Choose PDF, PNG, or JPG"}
                </div>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" style={{ display: "none" }} onChange={(e) => setIdFile(e.target.files[0] || null)} />
              </label>
              <label className="upload-box">
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
                  <FileUp size={16} color="var(--brand-primary)" /> Proof of Address File
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: 4 }}>
                  {addrFile ? addrFile.name : "Choose PDF, PNG, or JPG"}
                </div>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" style={{ display: "none" }} onChange={(e) => setAddrFile(e.target.files[0] || null)} />
              </label>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem", marginBottom: 16 }}>
              <input type="checkbox" checked={liveness} onChange={(e) => setLiveness(e.target.checked)} />
              I confirm these KYC documents are authentic and consent to identity verification.
            </label>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Verifying KYC..." : "Submit KYC & Upgrade to Tier 2"}
            </button>
          </form>
        </div>
      )}

      {/* Upgrade Form: Tier 2 -> Tier 3 */}
      {user.tier === 2 && (
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <Sparkles size={18} color="var(--amber)" />
            <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
              Apply for Tier 3 — Premier (Enhanced Due Diligence)
            </h3>
          </div>
          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: 18 }}>
            Provide your employment and source-of-funds declaration to unlock $100,000 daily wire limits, unlimited balance, and 4.85% APY.
          </p>
          <form onSubmit={handleTier3Upgrade}>
            <div className="grid-3">
              <div className="field">
                <label>Employment Status</label>
                <select className="input" value={employment} onChange={(e) => setEmployment(e.target.value)}>
                  <option>Employed Full-Time</option>
                  <option>Business Owner / Executive</option>
                  <option>Self-Employed / Investor</option>
                </select>
              </div>
              <div className="field">
                <label>Annual Income Band</label>
                <select className="input" value={incomeBand} onChange={(e) => setIncomeBand(e.target.value)}>
                  <option>$75,000 – $150,000</option>
                  <option>$150,000 – $300,000</option>
                  <option>$300,000 – $1,000,000+</option>
                </select>
              </div>
              <div className="field">
                <label>Primary Source of Funds</label>
                <input
                  className="input"
                  required
                  value={sourceOfFunds}
                  onChange={(e) => setSourceOfFunds(e.target.value)}
                />
              </div>
            </div>
            <button className="btn btn-dark" type="submit" disabled={loading}>
              <Award size={16} />
              {loading ? "Evaluating EDD..." : "Complete EDD & Upgrade to Tier 3"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
