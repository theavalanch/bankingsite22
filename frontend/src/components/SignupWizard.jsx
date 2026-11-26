import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileUp,
  KeyRound,
  MailCheck,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { apiRequest, setToken } from "../api";

const STEPS = [
  { num: 1, label: "1. Identity" },
  { num: 2, label: "2. OTP Verify" },
  { num: 3, label: "3. KYC Docs" },
  { num: 4, label: "4. PIN & Tier" },
];

export default function SignupWizard({ onSuccess, onSwitchToLogin }) {
  const [step, setStep] = useState(1);
  const [sessionId, setSessionId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Step 1
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("1995-05-15");
  const [country, setCountry] = useState("United States");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Step 2
  const [verificationCodes, setVerificationCodes] = useState(null);
  const [emailOtp, setEmailOtp] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");

  // Step 3 (KYC)
  const [deferKyc, setDeferKyc] = useState(false);
  const [idType, setIdType] = useState("Passport");
  const [idNumber, setIdNumber] = useState("");
  const [taxIdLast4, setTaxIdLast4] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [idFile, setIdFile] = useState(null);
  const [addrFile, setAddrFile] = useState(null);
  const [livenessConfirmed, setLivenessConfirmed] = useState(false);
  const [projectedTier, setProjectedTier] = useState(2);

  // Step 4
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [securityQuestion, setSecurityQuestion] = useState("What city were you born in?");
  const [securityAnswer, setSecurityAnswer] = useState("");
  const [twoFactor, setTwoFactor] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  async function handleStep1(e) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest("/auth/register/step1", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          email,
          phone,
          date_of_birth: dob,
          country,
          password,
        }),
      });
      setSessionId(res.session_id);
      setVerificationCodes(res.verification_codes);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    setError("");
    try {
      const res = await apiRequest("/auth/register/resend-otp", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId }),
      });
      setVerificationCodes(res.verification_codes);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStep2(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/register/step2", {
        method: "POST",
        body: JSON.stringify({
          session_id: sessionId,
          email_otp: emailOtp,
          phone_otp: phoneOtp,
        }),
      });
      setStep(3);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleStep3(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("session_id", sessionId);
      fd.append("defer_kyc", String(deferKyc));
      if (!deferKyc) {
        fd.append("id_type", idType);
        fd.append("id_number", idNumber);
        fd.append("tax_id_last4", taxIdLast4);
        fd.append("address_line", addressLine);
        fd.append("city", city);
        fd.append("postal_code", postalCode);
        fd.append("liveness_confirmed", String(livenessConfirmed));
        if (idFile) fd.append("id_document", idFile);
        if (addrFile) fd.append("address_document", addrFile);
      }
      const res = await apiRequest("/auth/register/step3-kyc", {
        method: "POST",
        body: fd,
      });
      setProjectedTier(res.projected_tier);
      setStep(4);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleStep4(e) {
    e.preventDefault();
    setError("");
    if (pin !== confirmPin) {
      setError("Transaction PINs do not match.");
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError("Transaction PIN must be exactly 4 digits.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and AML/KYC Compliance Policy.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest("/auth/register/step4-complete", {
        method: "POST",
        body: JSON.stringify({
          session_id: sessionId,
          transaction_pin: pin,
          security_question: securityQuestion,
          security_answer: securityAnswer,
          two_factor_enabled: twoFactor,
          accepted_terms: acceptedTerms,
        }),
      });
      setToken(res.access_token);
      onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: "1.35rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Open a Meridian Account
          </h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            4-Step Verification &amp; KYC Tier Enrollment
          </p>
        </div>
        <span className="badge badge-blue">Step {step} of 4</span>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="stepper">
        {STEPS.map((s) => {
          const cls = step > s.num ? "done" : step === s.num ? "active" : "";
          return (
            <div key={s.num} className={`step-pill ${cls}`}>
              <div className="step-bar" />
              <span className="step-label">{s.label}</span>
            </div>
          );
        })}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* STEP 1 */}
      {step === 1 && (
        <form onSubmit={handleStep1}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, color: "var(--text-secondary)", fontSize: "0.85rem", fontWeight: 600 }}>
            <UserCheck size={16} color="var(--brand-primary)" />
            Step 1: Personal Identity &amp; Credentials
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Full Legal Name</label>
              <input
                className="input"
                required
                placeholder="Jordan Taylor"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Email Address</label>
              <input
                className="input"
                type="email"
                required
                placeholder="jordan@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Mobile Phone Number</label>
              <input
                className="input"
                required
                placeholder="+1 (555) 234-5678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Date of Birth (18+)</label>
              <input
                className="input"
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Country of Residence</label>
              <select className="input" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option>United States</option>
                <option>United Kingdom</option>
                <option>Canada</option>
                <option>Germany</option>
                <option>Singapore</option>
                <option>Australia</option>
              </select>
            </div>
            <div className="field">
              <label>Password (min 8 chars)</label>
              <input
                className="input"
                type="password"
                required
                minLength={8}
                placeholder="Create strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label>Confirm Password</label>
            <input
              className="input"
              type="password"
              required
              minLength={8}
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%", marginTop: 6 }}>
            {loading ? "Validating..." : "Continue to Contact Verification"}
            <ArrowRight size={16} />
          </button>
        </form>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <form onSubmit={handleStep2}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, color: "var(--text-secondary)", fontSize: "0.85rem", fontWeight: 600 }}>
            <MailCheck size={16} color="var(--brand-primary)" />
            Step 2: Dual Email &amp; SMS OTP Verification
          </div>

          {verificationCodes && (
            <div className="alert alert-info" style={{ flexDirection: "column", gap: 6 }}>
              <div style={{ fontWeight: 600 }}>Instant Verification Codes (Virtual Gateway):</div>
              <div className="mono" style={{ fontSize: "0.85rem" }}>
                Email OTP: <strong>{verificationCodes.email_otp}</strong> &nbsp;|&nbsp; SMS OTP: <strong>{verificationCodes.phone_otp}</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmailOtp(verificationCodes.email_otp);
                  setPhoneOtp(verificationCodes.phone_otp);
                }}
                style={{
                  alignSelf: "flex-start",
                  background: "none",
                  border: "none",
                  color: "#1d4ed8",
                  fontWeight: 600,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Auto-fill verification codes
              </button>
            </div>
          )}

          <div className="form-grid">
            <div className="field">
              <label>6-Digit Email Code ({email})</label>
              <input
                className="input mono"
                required
                maxLength={6}
                placeholder="000000"
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value)}
              />
            </div>
            <div className="field">
              <label>6-Digit SMS Code ({phone})</label>
              <input
                className="input mono"
                required
                maxLength={6}
                placeholder="000000"
                value={phoneOtp}
                onChange={(e) => setPhoneOtp(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, gap: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={handleResendOtp}>
              Resend Codes
            </button>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Verify & Continue to KYC"}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <form onSubmit={handleStep3}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-secondary)", fontSize: "0.85rem", fontWeight: 600 }}>
              <ShieldCheck size={16} color="var(--brand-primary)" />
              Step 3: KYC Identity &amp; Document Verification
            </div>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: "#f8fafc",
              border: "1px solid var(--border-subtle)",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ fontSize: "0.83rem" }}>
              <strong>{deferKyc ? "Starting at Tier 1 (Starter)" : "Qualifies for Tier 2 (Verified)"}</strong>
              <div style={{ color: "var(--text-muted)" }}>
                {deferKyc
                  ? "Daily limit $1,000. You can upload KYC documents later."
                  : "Upload ID & Proof of Address to unlock $15,000 daily limits & 4.25% APY Savings."}
              </div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
              <input
                type="checkbox"
                checked={deferKyc}
                onChange={(e) => setDeferKyc(e.target.checked)}
              />
              Defer KYC (Tier 1)
            </label>
          </div>

          {!deferKyc && (
            <>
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
                  <label>ID Document Number</label>
                  <input
                    className="input mono"
                    required
                    placeholder="P9823410"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Tax ID / SSN (Last 4 Digits)</label>
                  <input
                    className="input mono"
                    required
                    maxLength={4}
                    placeholder="1234"
                    value={taxIdLast4}
                    onChange={(e) => setTaxIdLast4(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Residential Street Address</label>
                  <input
                    className="input"
                    required
                    placeholder="450 Market St, Suite 400"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>City</label>
                  <input
                    className="input"
                    required
                    placeholder="San Francisco"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Postal / ZIP Code</label>
                  <input
                    className="input mono"
                    required
                    placeholder="94105"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid" style={{ marginBottom: 14 }}>
                <label className="upload-box">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
                    <FileUp size={16} color="var(--brand-primary)" />
                    Government ID (PDF/PNG/JPG)
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: 4 }}>
                    {idFile ? idFile.name : "Click to select file"}
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    style={{ display: "none" }}
                    onChange={(e) => setIdFile(e.target.files[0] || null)}
                  />
                </label>

                <label className="upload-box">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 600 }}>
                    <FileUp size={16} color="var(--brand-primary)" />
                    Proof of Address (Utility/Lease)
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: 4 }}>
                    {addrFile ? addrFile.name : "Click to select file"}
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    style={{ display: "none" }}
                    onChange={(e) => setAddrFile(e.target.files[0] || null)}
                  />
                </label>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", marginBottom: 16, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={livenessConfirmed}
                  onChange={(e) => setLivenessConfirmed(e.target.checked)}
                />
                I confirm my identity documents are genuine and consent to automated biometric &amp; AML screening.
              </label>
            </>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
              <ArrowLeft size={16} /> Back
            </button>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Screening KYC..." : deferKyc ? "Continue as Tier 1" : "Submit KYC & Continue"}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <form onSubmit={handleStep4}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, color: "var(--text-secondary)", fontSize: "0.85rem", fontWeight: 600 }}>
            <KeyRound size={16} color="var(--brand-primary)" />
            Step 4: Transaction PIN, Security &amp; Tier Activation
          </div>

          <div className="alert alert-success">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Projected Account Tier: Tier {projectedTier} — {projectedTier === 2 ? "Verified" : "Starter"}</strong>
              <div style={{ fontSize: "0.8rem" }}>
                {projectedTier === 2
                  ? "KYC passed! Includes Checking + 4.25% APY Savings, Virtual Debit Card, and $1,500 welcome credit."
                  : "Email & Phone verified! Includes Checking Account and $500 welcome credit."}
              </div>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>4-Digit Transaction PIN</label>
              <input
                className="input mono"
                type="password"
                required
                maxLength={4}
                pattern="\d{4}"
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Confirm 4-Digit PIN</label>
              <input
                className="input mono"
                type="password"
                required
                maxLength={4}
                pattern="\d{4}"
                placeholder="••••"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>Security Question</label>
              <select
                className="input"
                value={securityQuestion}
                onChange={(e) => setSecurityQuestion(e.target.value)}
              >
                <option>What city were you born in?</option>
                <option>What was the name of your first school?</option>
                <option>What is your mother's maiden name?</option>
              </select>
            </div>
            <div className="field">
              <label>Security Answer</label>
              <input
                className="input"
                required
                placeholder="Your answer"
                value={securityAnswer}
                onChange={(e) => setSecurityAnswer(e.target.value)}
              />
            </div>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", marginBottom: 10, cursor: "pointer" }}>
            <input type="checkbox" checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} />
            Enable Two-Factor Authentication (2FA) for external transfers &amp; logins
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.84rem", marginBottom: 18, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
            />
            I accept the Meridian Digital Bank Deposit Agreement, Electronic Disclosure, and AML/KYC Policy.
          </label>

          <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "Provisioning Accounts..." : "Complete Verification & Open Account"}
            <CheckCircle2 size={16} />
          </button>
        </form>
      )}

      <div style={{ textAlign: "center", marginTop: 20, fontSize: "0.88rem", color: "var(--text-secondary)" }}>
        Already have an account?{" "}
        <button
          type="button"
          onClick={onSwitchToLogin}
          style={{
            background: "none",
            border: "none",
            color: "var(--brand-primary)",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Sign In
        </button>
      </div>
    </div>
  );
}
