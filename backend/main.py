import os
import random
import secrets
import hashlib
import smtplib
import ssl
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Optional
from urllib.parse import urlencode

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, status

load_dotenv()
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from fpdf import FPDF
from sqlalchemy import text
from sqlalchemy.orm import Session

from auth import create_access_token, get_current_user, hash_secret, verify_secret
from database import Base, SessionLocal, engine, get_db
from models import (
    AuditLog,
    BankAccount,
    ChatMessage,
    CustomerCareLog,
    KYCRecord,
    PasswordResetToken,
    RegistrationSession,
    Transaction,
    User,
    VirtualCard,
    WithdrawalCoupon,
)
from schemas import (
    AdminCreateWithdrawalRequest,
    CardUpdateRequest,
    ChangePasswordRequest,
    ChangePinRequest,
    ChatMessageRequest,
    DepositRequest,
    LoginRequest,
    PasswordResetCompleteRequest,
    PasswordResetRequest,
    ResendOtpRequest,
    Step1RegisterRequest,
    Step2VerifyOtpRequest,
    Step4CompleteRequest,
    Tier3UpgradeRequest,
    TransferRequest,
    WithdrawalStatusUpdateRequest,
    WithdrawRequest,
)
from seed import generate_account_number, generate_card_number, seed_demo_data
from tiers import TIERS, get_tier_info

Base.metadata.create_all(bind=engine)

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads", "kyc")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI(title="Meridian Digital Bank API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    # Ensure new columns exist on pre-existing SQLite/Postgres databases
    with engine.begin() as conn:
        dialect = engine.dialect.name
        if dialect == "sqlite":
            cols = [row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
            if "role" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR DEFAULT 'user'"))
        else:
            conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR DEFAULT 'user'"))

    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()


def ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def generate_otp() -> str:
    return "".join(str(random.randint(0, 9)) for _ in range(6))


def get_smtp_config() -> dict:
    required = ("SMTP_HOST", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM_EMAIL")
    config = {name: os.getenv(name) for name in required}
    if any(not value for value in config.values()):
        raise HTTPException(
            status_code=503,
            detail="Password reset email is not configured. Contact support.",
        )
    try:
        port = int(os.getenv("SMTP_PORT", "587"))
    except ValueError as exc:
        raise HTTPException(status_code=503, detail="Invalid password reset email configuration.") from exc
    if not 1 <= port <= 65535:
        raise HTTPException(status_code=503, detail="Invalid password reset email configuration.")
    use_ssl_value = os.getenv("SMTP_USE_SSL", "false").lower()
    if use_ssl_value not in {"true", "false"}:
        raise HTTPException(status_code=503, detail="Invalid password reset email configuration.")
    use_ssl = use_ssl_value == "true"
    use_starttls_value = os.getenv("SMTP_USE_STARTTLS", "true").lower()
    if use_starttls_value not in {"true", "false"}:
        raise HTTPException(status_code=503, detail="Invalid password reset email configuration.")
    use_starttls = use_starttls_value == "true"
    return {**config, "SMTP_PORT": port, "SMTP_USE_SSL": use_ssl, "SMTP_USE_STARTTLS": use_starttls}


def send_smtp_message(email: str, subject: str, text_body: str, html_body: str, config: dict) -> None:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = config["SMTP_FROM_EMAIL"]
    message["To"] = email
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")

    smtp_class = smtplib.SMTP_SSL if config["SMTP_USE_SSL"] else smtplib.SMTP
    with smtp_class(config["SMTP_HOST"], config["SMTP_PORT"], timeout=6) as smtp:
        if not config["SMTP_USE_SSL"] and config.get("SMTP_USE_STARTTLS", True):
            smtp.starttls(context=ssl.create_default_context())
        smtp.login(config["SMTP_USERNAME"], config["SMTP_PASSWORD"])
        smtp.send_message(message)


def send_password_reset_email(email: str, reset_url: str, config: dict) -> None:
    text_body = (
        "We received a request to reset your Meridian Digital Bank password.\n\n"
        f"Use this link within 30 minutes to choose a new password:\n{reset_url}\n\n"
        "If you did not request this, you can safely ignore this email."
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#0f2f6b;margin-top:0;">Meridian Digital Bank</h2>
      <p style="color:#334155;">We received a request to reset your account password.</p>
      <p style="margin:24px 0;">
        <a href="{reset_url}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;">
          Reset Your Password
        </a>
      </p>
      <p style="color:#64748b;font-size:13px;">Or copy and paste this link into your browser (valid for 30 minutes):</p>
      <p style="word-break:break-all;font-size:12px;color:#1d4ed8;">{reset_url}</p>
      <p style="color:#64748b;font-size:12px;margin-top:20px;">If you did not request this, you can safely ignore this email.</p>
    </div>
    """
    send_smtp_message(email, "Reset your Meridian Bank password", text_body, html_body, config)


def try_send_signup_otp_email(email: str, full_name: str, otp_code: str) -> bool:
    try:
        config = get_smtp_config()
    except HTTPException:
        return False
    text_body = (
        f"Hello {full_name},\n\n"
        f"Your Meridian Digital Bank email verification code is: {otp_code}\n"
        "This code expires in 15 minutes."
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="color:#0f2f6b;margin-top:0;">Meridian Digital Bank</h2>
      <p style="color:#334155;">Hello {full_name},</p>
      <p style="color:#334155;">Your 6-digit email verification code is:</p>
      <div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;background:#eff6ff;color:#1d4ed8;padding:14px;text-align:center;border-radius:8px;margin:18px 0;">
        {otp_code}
      </div>
      <p style="color:#64748b;font-size:13px;">This code expires in 15 minutes.</p>
    </div>
    """
    try:
        send_smtp_message(email, "Meridian Bank — Email Verification Code", text_body, html_body, config)
        return True
    except (OSError, smtplib.SMTPException):
        return False


def generate_tx_ref() -> str:
    return f"TXN-{random.randint(100000, 999999)}"


def mask_id(val: str) -> str:
    clean = val.strip()
    if len(clean) <= 4:
        return "•" * len(clean)
    return "•" * (len(clean) - 4) + clean[-4:]


def get_transfer_usage(db: Session, user_id: int) -> tuple[float, float]:
    now = datetime.now(timezone.utc)
    day_ago = now - timedelta(days=1)
    month_ago = now - timedelta(days=30)

    outgoing = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.direction == "debit",
            Transaction.tx_type.in_(["transfer_out", "bill_pay", "card_spend"]),
        )
        .all()
    )
    daily_used = 0.0
    monthly_used = 0.0
    for tx in outgoing:
        tx_time = ensure_utc(tx.created_at)
        if tx_time and tx_time >= month_ago:
            monthly_used += tx.amount
            if tx_time >= day_ago:
                daily_used += tx.amount
    return round(daily_used, 2), round(monthly_used, 2)


def save_kyc_file(upload: UploadFile, prefix: str) -> str:
    allowed_ext = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}
    ext = os.path.splitext(upload.filename or "")[1].lower()
    if ext not in allowed_ext:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Upload PDF, PNG, JPG, or WEBP.",
        )
    safe_name = f"{prefix}_{uuid.uuid4().hex[:10]}{ext}"
    dest = os.path.join(UPLOAD_DIR, safe_name)
    content = upload.file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 10MB limit.")
    with open(dest, "wb") as f:
        f.write(content)
    return safe_name


def validate_age_18_plus(dob_str: str) -> None:
    try:
        dob = datetime.strptime(dob_str, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Date of birth must be YYYY-MM-DD.")
    today = datetime.now(timezone.utc).date()
    age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    if age < 18:
        raise HTTPException(
            status_code=400,
            detail="You must be at least 18 years old to open an account.",
        )


@app.get("/api/health")
def health():
    smtp_ready = all(
        bool(os.getenv(k)) for k in ("SMTP_HOST", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM_EMAIL")
    )
    return {"status": "ok", "service": "Meridian Digital Bank", "smtp_configured": smtp_ready}


@app.get("/api/tiers")
def list_tiers():
    return {"tiers": list(TIERS.values())}


# ---------------------------------------------------------------------------
# 4-STEP VERIFICATION SIGN-UP FLOW
# ---------------------------------------------------------------------------

@app.post("/api/auth/register/step1")
def register_step1(payload: Step1RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    validate_age_18_plus(payload.date_of_birth)

    session_id = uuid.uuid4().hex
    email_otp = generate_otp()
    phone_otp = generate_otp()
    expires = datetime.now(timezone.utc) + timedelta(minutes=15)

    reg = RegistrationSession(
        id=session_id,
        current_step=2,
        full_name=payload.full_name.strip(),
        email=email,
        phone=payload.phone.strip(),
        date_of_birth=payload.date_of_birth,
        country=payload.country.strip(),
        password_hash=hash_secret(payload.password),
        email_otp=email_otp,
        phone_otp=phone_otp,
        otp_expires_at=expires,
    )
    db.add(reg)
    db.commit()

    email_sent = try_send_signup_otp_email(email, reg.full_name, email_otp)

    return {
        "session_id": session_id,
        "next_step": 2,
        "email_sent_via_smtp": email_sent,
        "message": "Verification codes dispatched to your email and mobile number.",
        "verification_codes": {"email_otp": email_otp, "phone_otp": phone_otp},
    }


@app.post("/api/auth/register/resend-otp")
def resend_otp(payload: ResendOtpRequest, db: Session = Depends(get_db)):
    reg = db.query(RegistrationSession).filter(RegistrationSession.id == payload.session_id).first()
    if not reg or reg.completed:
        raise HTTPException(status_code=404, detail="Registration session not found.")

    reg.email_otp = generate_otp()
    reg.phone_otp = generate_otp()
    reg.otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
    db.commit()

    email_sent = try_send_signup_otp_email(reg.email, reg.full_name, reg.email_otp)

    return {
        "message": "New verification codes sent.",
        "email_sent_via_smtp": email_sent,
        "verification_codes": {"email_otp": reg.email_otp, "phone_otp": reg.phone_otp},
    }


@app.post("/api/auth/register/step2")
def register_step2(payload: Step2VerifyOtpRequest, db: Session = Depends(get_db)):
    reg = db.query(RegistrationSession).filter(RegistrationSession.id == payload.session_id).first()
    if not reg or reg.completed:
        raise HTTPException(status_code=404, detail="Registration session not found.")

    exp = ensure_utc(reg.otp_expires_at)
    if not exp or datetime.now(timezone.utc) > exp:
        raise HTTPException(status_code=400, detail="Verification codes expired. Please resend.")

    if payload.email_otp.strip() != reg.email_otp:
        raise HTTPException(status_code=400, detail="Invalid Email OTP code.")
    if payload.phone_otp.strip() != reg.phone_otp:
        raise HTTPException(status_code=400, detail="Invalid SMS OTP code.")

    reg.email_verified = True
    reg.phone_verified = True
    reg.current_step = 3
    db.commit()

    return {
        "session_id": reg.id,
        "next_step": 3,
        "email_verified": True,
        "phone_verified": True,
        "message": "Email and phone verified. Proceed to KYC identity verification.",
    }


@app.post("/api/auth/register/step3-kyc")
def register_step3_kyc(
    session_id: str = Form(...),
    defer_kyc: bool = Form(False),
    id_type: Optional[str] = Form(None),
    id_number: Optional[str] = Form(None),
    tax_id_last4: Optional[str] = Form(None),
    address_line: Optional[str] = Form(None),
    city: Optional[str] = Form(None),
    postal_code: Optional[str] = Form(None),
    liveness_confirmed: bool = Form(False),
    id_document: Optional[UploadFile] = File(None),
    address_document: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    reg = db.query(RegistrationSession).filter(RegistrationSession.id == session_id).first()
    if not reg or reg.completed:
        raise HTTPException(status_code=404, detail="Registration session not found.")
    if not (reg.email_verified and reg.phone_verified):
        raise HTTPException(status_code=400, detail="Complete Step 2 OTP verification first.")

    if defer_kyc:
        reg.kyc_submitted = False
        reg.kyc_status = "unverified"
        reg.current_step = 4
        db.commit()
        return {
            "session_id": reg.id,
            "next_step": 4,
            "kyc_status": "unverified",
            "projected_tier": 1,
            "message": "KYC deferred. You will be enrolled in Tier 1 (Starter) and can verify anytime.",
        }

    # Full KYC validation
    if not all([id_type, id_number, tax_id_last4, address_line, city, postal_code]):
        raise HTTPException(status_code=400, detail="All KYC identity and address fields are required.")
    if not liveness_confirmed:
        raise HTTPException(status_code=400, detail="Liveness & biometric consent confirmation is required.")
    if not id_document or not address_document:
        raise HTTPException(
            status_code=400,
            detail="Both Government ID and Proof of Address documents are required for KYC.",
        )

    id_doc_name = save_kyc_file(id_document, f"reg_{reg.id[:8]}_id")
    addr_doc_name = save_kyc_file(address_document, f"reg_{reg.id[:8]}_addr")

    reg.id_type = id_type
    reg.id_number = mask_id(id_number)
    reg.tax_id_last4 = tax_id_last4[-4:]
    reg.address_line = address_line
    reg.city = city
    reg.postal_code = postal_code
    reg.id_document_path = id_doc_name
    reg.address_document_path = addr_doc_name
    reg.liveness_confirmed = True
    reg.kyc_submitted = True
    reg.kyc_status = "verified"
    reg.current_step = 4
    db.commit()

    return {
        "session_id": reg.id,
        "next_step": 4,
        "kyc_status": "verified",
        "projected_tier": 2,
        "message": "KYC documents verified! You qualify for Tier 2 (Verified) upon completion.",
    }


@app.post("/api/auth/register/step4-complete")
def register_step4_complete(payload: Step4CompleteRequest, db: Session = Depends(get_db)):
    reg = db.query(RegistrationSession).filter(RegistrationSession.id == payload.session_id).first()
    if not reg or reg.completed:
        raise HTTPException(status_code=404, detail="Registration session not found.")
    if not (reg.email_verified and reg.phone_verified):
        raise HTTPException(status_code=400, detail="Contact verification incomplete.")
    if reg.current_step < 4:
        raise HTTPException(status_code=400, detail="Complete Step 3 KYC step first.")
    if not payload.accepted_terms:
        raise HTTPException(status_code=400, detail="You must accept the banking terms and AML policy.")

    if db.query(User).filter(User.email == reg.email).first():
        raise HTTPException(status_code=400, detail="Account already registered.")

    assigned_tier = 2 if reg.kyc_status == "verified" else 1

    user = User(
        full_name=reg.full_name,
        email=reg.email,
        phone=reg.phone,
        date_of_birth=reg.date_of_birth,
        country=reg.country,
        password_hash=reg.password_hash,
        pin_hash=hash_secret(payload.transaction_pin),
        email_verified=True,
        phone_verified=True,
        two_factor_enabled=payload.two_factor_enabled,
        security_question=payload.security_question,
        security_answer_hash=hash_secret(payload.security_answer.lower().strip()),
        tier=assigned_tier,
        kyc_status=reg.kyc_status,
    )
    db.add(user)
    db.flush()

    kyc = KYCRecord(
        user_id=user.id,
        id_type=reg.id_type,
        id_number_masked=reg.id_number,
        tax_id_last4=reg.tax_id_last4,
        address_line=reg.address_line,
        city=reg.city,
        postal_code=reg.postal_code,
        id_document_name=reg.id_document_path,
        address_document_name=reg.address_document_path,
        liveness_confirmed=reg.liveness_confirmed,
        status=reg.kyc_status,
        review_notes=(
            "Automated KYC screening passed during onboarding."
            if reg.kyc_status == "verified"
            else "KYC deferred during onboarding. Tier 1 limits active."
        ),
        verified_at=datetime.now(timezone.utc) if reg.kyc_status == "verified" else None,
    )
    db.add(kyc)

    opening_bonus = 1500.00 if assigned_tier == 2 else 500.00
    checking = BankAccount(
        user_id=user.id,
        account_type="checking",
        account_number=generate_account_number(),
        routing_number="021000021",
        balance=opening_bonus,
        currency="USD",
        status="active",
    )
    db.add(checking)
    db.flush()

    db.add(
        Transaction(
            reference=generate_tx_ref(),
            user_id=user.id,
            account_id=checking.id,
            tx_type="deposit",
            amount=opening_bonus,
            direction="credit",
            counterparty="Meridian Bank Welcome Credit",
            description=f"Tier {assigned_tier} Account Opening Credit",
            category="Bonus & Credit",
            status="completed",
        )
    )

    if assigned_tier >= 2:
        savings = BankAccount(
            user_id=user.id,
            account_type="savings",
            account_number=generate_account_number(),
            routing_number="021000021",
            balance=0.0,
            currency="USD",
            status="active",
        )
        db.add(savings)

        card_num = generate_card_number()
        card = VirtualCard(
            user_id=user.id,
            account_id=checking.id,
            card_number=card_num,
            last4=card_num[-4:],
            expiry="11/30",
            cvv=str(random.randint(100, 999)),
            card_holder=user.full_name.upper(),
            network="VISA",
            spending_limit=5000.0,
            is_frozen=False,
        )
        db.add(card)

    db.add(
        AuditLog(
            user_id=user.id,
            event="ACCOUNT_CREATED",
            detail=f"4-step verification completed. Assigned {get_tier_info(assigned_tier)['name']}.",
        )
    )

    reg.completed = True
    db.commit()

    token = create_access_token({"sub": str(user.id)})
    return {
        "access_token": token,
        "token_type": "bearer",
        "assigned_tier": assigned_tier,
        "kyc_status": user.kyc_status,
        "message": f"Welcome to Meridian Bank! Assigned {get_tier_info(assigned_tier)['name']}.",
    }


# ---------------------------------------------------------------------------
# AUTH & PROFILE
# ---------------------------------------------------------------------------

@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_secret(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    db.add(
        AuditLog(
            user_id=user.id,
            event="LOGIN_SUCCESS",
            detail="Authenticated via password & session token.",
        )
    )
    db.commit()

    token = create_access_token({"sub": str(user.id)})
    return {"access_token": token, "token_type": "bearer"}


@app.post("/api/auth/password-reset/request")
def request_password_reset(
    payload: PasswordResetRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        return {
            "message": "If an account exists for that email, password reset instructions have been sent.",
            "delivery": "email",
        }

    token = secrets.token_urlsafe(32)
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).delete(synchronize_session=False)
    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=hashlib.sha256(token.encode("utf-8")).hexdigest(),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
    )
    db.add(reset_record)
    db.commit()

    base_url = os.getenv("FRONTEND_URL", str(request.base_url).rstrip("/")).rstrip("/")
    reset_url = f"{base_url}/#{urlencode({'reset_token': token})}"

    try:
        smtp_config = get_smtp_config()
        send_password_reset_email(user.email, reset_url, smtp_config)
        return {
            "message": "If an account exists for that email, password reset instructions have been sent.",
            "delivery": "email",
        }
    except (HTTPException, OSError, smtplib.SMTPException):
        # Fallback when SMTP is not configured or outbound SMTP is blocked by the host
        return {
            "message": "Email gateway is unavailable on this host. Use the secure reset button below to reset your password now.",
            "delivery": "direct",
            "reset_url": reset_url,
            "reset_token": token,
        }


@app.post("/api/auth/password-reset/complete")
def complete_password_reset(
    payload: PasswordResetCompleteRequest,
    db: Session = Depends(get_db),
):
    token_hash = hashlib.sha256(payload.token.encode("utf-8")).hexdigest()
    reset_record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash)
        .first()
    )
    expires_at = ensure_utc(reset_record.expires_at) if reset_record else None
    if (
        not reset_record
        or reset_record.used_at is not None
        or not expires_at
        or datetime.now(timezone.utc) > expires_at
    ):
        raise HTTPException(status_code=400, detail="This password reset link is invalid or expired.")

    user = db.query(User).filter(User.id == reset_record.user_id).first()
    if not user:
        raise HTTPException(status_code=400, detail="This password reset link is invalid or expired.")

    now = datetime.now(timezone.utc)
    claimed = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.id == reset_record.id,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > now,
        )
        .update({PasswordResetToken.used_at: now}, synchronize_session=False)
    )
    if claimed != 1:
        raise HTTPException(status_code=400, detail="This password reset link is invalid or expired.")

    user.password_hash = hash_secret(payload.new_password)
    db.add(AuditLog(user_id=user.id, event="PASSWORD_RESET", detail="Account password reset by email."))
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.id != reset_record.id,
    ).delete(synchronize_session=False)
    db.commit()
    return {"message": "Password reset successfully. You can now sign in."}


@app.get("/api/me")
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tier_info = get_tier_info(current_user.tier)
    daily_used, monthly_used = get_transfer_usage(db, current_user.id)
    kyc = current_user.kyc_record

    accounts = [
        {
            "id": a.id,
            "account_type": a.account_type,
            "account_number": a.account_number,
            "routing_number": a.routing_number,
            "balance": round(a.balance, 2),
            "currency": a.currency,
            "status": a.status,
        }
        for a in current_user.accounts
    ]

    cards = [
        {
            "id": c.id,
            "account_id": c.account_id,
            "card_number": c.card_number,
            "last4": c.last4,
            "expiry": c.expiry,
            "cvv": c.cvv,
            "card_holder": c.card_holder,
            "network": c.network,
            "spending_limit": c.spending_limit,
            "is_frozen": c.is_frozen,
        }
        for c in current_user.cards
    ]

    logs = (
        db.query(AuditLog)
        .filter(AuditLog.user_id == current_user.id)
        .order_by(AuditLog.created_at.desc())
        .limit(12)
        .all()
    )

    return {
        "user": {
            "id": current_user.id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "phone": current_user.phone,
            "date_of_birth": current_user.date_of_birth,
            "country": current_user.country,
            "email_verified": current_user.email_verified,
            "phone_verified": current_user.phone_verified,
            "two_factor_enabled": current_user.two_factor_enabled,
            "tier": current_user.tier,
            "kyc_status": current_user.kyc_status,
            "role": current_user.role or "user",
            "created_at": current_user.created_at,
        },
        "tier_info": tier_info,
        "limits_usage": {
            "daily_used": daily_used,
            "daily_limit": tier_info["daily_transfer_limit"],
            "monthly_used": monthly_used,
            "monthly_limit": tier_info["monthly_transfer_limit"],
        },
        "kyc": {
            "status": kyc.status if kyc else current_user.kyc_status,
            "id_type": kyc.id_type if kyc else None,
            "id_number_masked": kyc.id_number_masked if kyc else None,
            "tax_id_last4": kyc.tax_id_last4 if kyc else None,
            "address_line": kyc.address_line if kyc else None,
            "city": kyc.city if kyc else None,
            "postal_code": kyc.postal_code if kyc else None,
            "id_document_name": kyc.id_document_name if kyc else None,
            "address_document_name": kyc.address_document_name if kyc else None,
            "liveness_confirmed": kyc.liveness_confirmed if kyc else False,
            "edd_status": kyc.edd_status if kyc else "not_submitted",
            "employment_status": kyc.employment_status if kyc else None,
            "annual_income_band": kyc.annual_income_band if kyc else None,
            "source_of_funds": kyc.source_of_funds if kyc else None,
            "review_notes": kyc.review_notes if kyc else None,
            "verified_at": kyc.verified_at if kyc else None,
        },
        "accounts": accounts,
        "cards": cards,
        "audit_logs": [
            {
                "id": log.id,
                "event": log.event,
                "detail": log.detail,
                "created_at": log.created_at,
            }
            for log in logs
        ],
    }


# ---------------------------------------------------------------------------
# TRANSACTIONS & TRANSFERS (WITH TIER & PIN ENFORCEMENT)
# ---------------------------------------------------------------------------

@app.get("/api/transactions")
def list_transactions(
    account_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    if account_id:
        q = q.filter(Transaction.account_id == account_id)
    txs = q.order_by(Transaction.created_at.desc()).limit(100).all()
    return {
        "transactions": [
            {
                "id": t.id,
                "reference": t.reference,
                "account_id": t.account_id,
                "tx_type": t.tx_type,
                "amount": round(t.amount, 2),
                "direction": t.direction,
                "counterparty": t.counterparty,
                "description": t.description,
                "category": t.category,
                "status": t.status,
                "created_at": t.created_at,
            }
            for t in txs
        ]
    }


@app.get("/api/transactions/export-pdf")
def export_transactions_pdf(
    period: str = "monthly",
    account_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    period_clean = period.lower().strip()
    if period_clean not in {"weekly", "monthly"}:
        raise HTTPException(status_code=400, detail="Period must be 'weekly' or 'monthly'.")

    days = 7 if period_clean == "weekly" else 30
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)

    q = db.query(Transaction).filter(Transaction.user_id == current_user.id)
    if account_id:
        q = q.filter(Transaction.account_id == account_id)
    all_txs = q.order_by(Transaction.created_at.desc()).all()

    filtered = []
    for t in all_txs:
        tx_dt = ensure_utc(t.created_at)
        if tx_dt and tx_dt >= cutoff:
            filtered.append(t)

    def safe_pdf_text(val: str, max_len: int = 40) -> str:
        text = (val or "").replace("\u2014", "-").replace("\u2013", "-").replace("\u2022", "*")
        text = text.encode("latin-1", errors="replace").decode("latin-1")
        return text[:max_len]

    total_credits = sum(t.amount for t in filtered if t.direction == "credit")
    total_debits = sum(t.amount for t in filtered if t.direction == "debit")
    tier_info = get_tier_info(current_user.tier)

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Header banner
    pdf.set_fill_color(11, 20, 38)
    pdf.rect(0, 0, 210, 34, "F")
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 16)
    pdf.set_xy(12, 9)
    pdf.cell(0, 8, "MERIDIAN DIGITAL BANK", ln=True)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_x(12)
    period_label = "Weekly Statement (Last 7 Days)" if period_clean == "weekly" else "Monthly Statement (Last 30 Days)"
    pdf.cell(0, 6, f"Transaction History - {period_label}", ln=True)

    # Account Summary
    pdf.set_text_color(15, 23, 42)
    pdf.set_y(42)
    pdf.set_font("Helvetica", "B", 11)
    pdf.cell(0, 7, "Account Holder Summary", ln=True)
    pdf.set_font("Helvetica", "", 9.5)
    pdf.cell(95, 6, f"Account Holder: {safe_pdf_text(current_user.full_name, 36)}")
    pdf.cell(95, 6, f"Generated: {now.strftime('%Y-%m-%d %H:%M UTC')}", ln=True)
    pdf.cell(95, 6, f"Email: {safe_pdf_text(current_user.email, 40)}")
    pdf.cell(95, 6, f"Tier & KYC: {safe_pdf_text(tier_info['name'], 30)} ({current_user.kyc_status.upper()})", ln=True)
    pdf.cell(95, 6, f"Total Credits: +${total_credits:,.2f}")
    pdf.cell(95, 6, f"Total Debits: -${total_debits:,.2f}", ln=True)
    pdf.ln(5)

    # Table Header
    pdf.set_fill_color(239, 246, 255)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(26, 8, "Date", border=1, fill=True)
    pdf.cell(26, 8, "Reference", border=1, fill=True)
    pdf.cell(56, 8, "Counterparty / Details", border=1, fill=True)
    pdf.cell(44, 8, "Purpose / Category", border=1, fill=True)
    pdf.cell(34, 8, "Amount (USD)", border=1, align="R", fill=True, ln=True)

    pdf.set_font("Helvetica", "", 8.5)
    if not filtered:
        pdf.cell(186, 10, f"No transactions recorded in the last {days} days.", border=1, align="C", ln=True)
    else:
        for t in filtered:
            tx_dt = ensure_utc(t.created_at)
            date_str = tx_dt.strftime("%Y-%m-%d") if tx_dt else "-"
            sign = "+" if t.direction == "credit" else "-"
            amt_str = f"{sign}${t.amount:,.2f}"
            pdf.cell(26, 7, date_str, border=1)
            pdf.cell(26, 7, safe_pdf_text(t.reference, 14), border=1)
            pdf.cell(56, 7, safe_pdf_text(t.counterparty, 28), border=1)
            pdf.cell(44, 7, safe_pdf_text(t.category, 22), border=1)
            pdf.cell(34, 7, amt_str, border=1, align="R", ln=True)

    pdf_bytes = bytes(pdf.output())
    filename = f"Meridian_{period_clean.title()}_Statement_{now.strftime('%Y%m%d')}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/transactions/deposit")
def deposit_funds(
    payload: DepositRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    account = (
        db.query(BankAccount)
        .filter(BankAccount.id == payload.account_id, BankAccount.user_id == current_user.id)
        .first()
    )
    if not account:
        raise HTTPException(status_code=404, detail="Account not found.")

    tier_info = get_tier_info(current_user.tier)
    total_balance = sum(a.balance for a in current_user.accounts)
    max_bal = tier_info["max_balance"]
    if max_bal is not None and total_balance + payload.amount > max_bal:
        raise HTTPException(
            status_code=403,
            detail=f"{tier_info['name']} max total balance is ${max_bal:,.2f}. Upgrade your tier to deposit more.",
        )

    purpose_clean = payload.purpose.strip()
    note_clean = (payload.purpose_note or "").strip()
    desc = f"Deposit ({purpose_clean}) via {payload.source}"
    if note_clean:
        desc = f"{desc} - {note_clean}"

    account.balance = round(account.balance + payload.amount, 2)
    tx = Transaction(
        reference=generate_tx_ref(),
        user_id=current_user.id,
        account_id=account.id,
        tx_type="deposit",
        amount=round(payload.amount, 2),
        direction="credit",
        counterparty=payload.source,
        description=desc[:200],
        category=purpose_clean,
        status="completed",
    )
    db.add(tx)
    db.commit()

    return {
        "message": f"Deposited ${payload.amount:,.2f} for {purpose_clean} into {account.account_type.title()} account.",
        "new_balance": account.balance,
        "reference": tx.reference,
    }


@app.post("/api/transactions/transfer")
def transfer_funds(
    payload: TransferRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_secret(payload.pin, current_user.pin_hash):
        raise HTTPException(status_code=403, detail="Invalid 4-digit Transaction PIN.")

    from_acc = (
        db.query(BankAccount)
        .filter(
            BankAccount.id == payload.from_account_id,
            BankAccount.user_id == current_user.id,
        )
        .first()
    )
    if not from_acc:
        raise HTTPException(status_code=404, detail="Source account not found.")

    amount = round(payload.amount, 2)
    if from_acc.balance < amount:
        raise HTTPException(status_code=400, detail="Insufficient funds in source account.")

    # Enforce Tier limits for external / P2P transfers
    if payload.transfer_mode in ("p2p", "external_wire"):
        if payload.transfer_mode == "external_wire" and current_user.tier < 2:
            raise HTTPException(
                status_code=403,
                detail="External Wire/ACH transfers require Tier 2 (Verified) KYC status.",
            )
        tier_info = get_tier_info(current_user.tier)
        daily_used, monthly_used = get_transfer_usage(db, current_user.id)
        if daily_used + amount > tier_info["daily_transfer_limit"]:
            raise HTTPException(
                status_code=403,
                detail=(
                    f"Exceeds {tier_info['name']} daily limit of "
                    f"${tier_info['daily_transfer_limit']:,.2f} (used ${daily_used:,.2f} today)."
                ),
            )
        if monthly_used + amount > tier_info["monthly_transfer_limit"]:
            raise HTTPException(
                status_code=403,
                detail=(
                    f"Exceeds {tier_info['name']} monthly limit of "
                    f"${tier_info['monthly_transfer_limit']:,.2f}."
                ),
            )

    ref = generate_tx_ref()

    if payload.transfer_mode == "internal":
        if not payload.to_account_id or payload.to_account_id == from_acc.id:
            raise HTTPException(status_code=400, detail="Select a different destination account.")
        to_acc = (
            db.query(BankAccount)
            .filter(
                BankAccount.id == payload.to_account_id,
                BankAccount.user_id == current_user.id,
            )
            .first()
        )
        if not to_acc:
            raise HTTPException(status_code=404, detail="Destination account not found.")

        from_acc.balance = round(from_acc.balance - amount, 2)
        to_acc.balance = round(to_acc.balance + amount, 2)

        db.add(
            Transaction(
                reference=ref,
                user_id=current_user.id,
                account_id=from_acc.id,
                tx_type="transfer_out",
                amount=amount,
                direction="debit",
                counterparty=f"Meridian {to_acc.account_type.title()}",
                description=payload.description or "Internal Transfer",
                category="Internal Transfer",
                status="completed",
            )
        )
        db.add(
            Transaction(
                reference=f"{ref}-IN",
                user_id=current_user.id,
                account_id=to_acc.id,
                tx_type="transfer_in",
                amount=amount,
                direction="credit",
                counterparty=f"Meridian {from_acc.account_type.title()}",
                description=payload.description or "Internal Transfer",
                category="Internal Transfer",
                status="completed",
            )
        )
        db.commit()
        return {"message": f"Transferred ${amount:,.2f} internally.", "reference": ref}

    if payload.transfer_mode == "p2p":
        ident = (payload.recipient_identifier or "").strip()
        if not ident:
            raise HTTPException(status_code=400, detail="Recipient email or account number required.")

        recipient_acc = (
            db.query(BankAccount).filter(BankAccount.account_number == ident).first()
        )
        if not recipient_acc:
            rec_user = db.query(User).filter(User.email == ident.lower()).first()
            if rec_user and rec_user.accounts:
                recipient_acc = rec_user.accounts[0]

        from_acc.balance = round(from_acc.balance - amount, 2)
        counterparty_label = payload.recipient_name or ident

        if recipient_acc and recipient_acc.user_id != current_user.id:
            recipient_acc.balance = round(recipient_acc.balance + amount, 2)
            counterparty_label = recipient_acc.user.full_name
            db.add(
                Transaction(
                    reference=f"{ref}-RCV",
                    user_id=recipient_acc.user_id,
                    account_id=recipient_acc.id,
                    tx_type="transfer_in",
                    amount=amount,
                    direction="credit",
                    counterparty=current_user.full_name,
                    description=payload.description or "Instant P2P Transfer",
                    category="P2P Transfer",
                    status="completed",
                )
            )

        db.add(
            Transaction(
                reference=ref,
                user_id=current_user.id,
                account_id=from_acc.id,
                tx_type="transfer_out",
                amount=amount,
                direction="debit",
                counterparty=counterparty_label,
                description=payload.description or "Instant P2P Transfer",
                category="P2P Transfer",
                status="completed",
            )
        )
        db.commit()
        return {"message": f"Sent ${amount:,.2f} to {counterparty_label}.", "reference": ref}

    # external_wire
    dest_name = payload.recipient_name or payload.recipient_identifier or "External Beneficiary"
    from_acc.balance = round(from_acc.balance - amount, 2)
    db.add(
        Transaction(
            reference=ref,
            user_id=current_user.id,
            account_id=from_acc.id,
            tx_type="transfer_out",
            amount=amount,
            direction="debit",
            counterparty=dest_name,
            description=payload.description or "External Wire / ACH",
            category="Wire Transfer",
            status="completed",
        )
    )
    db.commit()
    return {"message": f"Wire transfer of ${amount:,.2f} to {dest_name} completed.", "reference": ref}


@app.post("/api/transactions/withdraw")
def withdraw_to_bank(
    payload: WithdrawRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_secret(payload.pin, current_user.pin_hash):
        raise HTTPException(status_code=403, detail="Invalid 4-digit Transaction PIN.")

    from_acc = (
        db.query(BankAccount)
        .filter(
            BankAccount.id == payload.from_account_id,
            BankAccount.user_id == current_user.id,
        )
        .first()
    )
    if not from_acc:
        raise HTTPException(status_code=404, detail="Source account not found.")

    amount = round(payload.amount, 2)
    if from_acc.balance < amount:
        raise HTTPException(status_code=400, detail="Insufficient funds in source account.")

    tier_info = get_tier_info(current_user.tier)
    daily_used, monthly_used = get_transfer_usage(db, current_user.id)
    if daily_used + amount > tier_info["daily_transfer_limit"]:
        raise HTTPException(
            status_code=403,
            detail=f"Exceeds {tier_info['name']} daily limit of ${tier_info['daily_transfer_limit']:,.2f}.",
        )
    if monthly_used + amount > tier_info["monthly_transfer_limit"]:
        raise HTTPException(
            status_code=403,
            detail=f"Exceeds {tier_info['name']} monthly limit of ${tier_info['monthly_transfer_limit']:,.2f}.",
        )

    code_clean = payload.coupon_code.strip().upper()
    coupon = (
        db.query(WithdrawalCoupon)
        .filter(
            WithdrawalCoupon.code == code_clean,
            WithdrawalCoupon.user_id == current_user.id,
        )
        .first()
    )
    now = datetime.now(timezone.utc)
    exp = ensure_utc(coupon.expires_at) if coupon else None
    if not coupon or coupon.used or not exp or now > exp:
        raise HTTPException(
            status_code=403,
            detail="Invalid or expired withdrawal coupon. Message Customer Care in the Chatroom to obtain a valid coupon.",
        )

    coupon.used = True
    coupon.used_at = now
    from_acc.balance = round(from_acc.balance - amount, 2)
    ref = generate_tx_ref()
    acct_last4 = payload.account_number.strip()[-4:]
    bank_label = f"{payload.bank_name.strip()} (••{acct_last4})"

    db.add(
        Transaction(
            reference=ref,
            user_id=current_user.id,
            account_id=from_acc.id,
            tx_type="transfer_out",
            amount=amount,
            direction="debit",
            counterparty=bank_label,
            description=f"Bank Withdrawal to {payload.account_holder_name.strip()} ({payload.bank_name.strip()})",
            category="Bank Withdrawal",
            status="pending",
        )
    )
    db.add(
        AuditLog(
            user_id=current_user.id,
            event="BANK_WITHDRAWAL",
            detail=f"Submitted withdrawal of ${amount:,.2f} to {bank_label} using coupon {code_clean} (Pending).",
        )
    )
    db.add(
        CustomerCareLog(
            agent_id=coupon.issued_by_id,
            agent_name="System / Coupon Verification",
            target_user_id=current_user.id,
            target_user_email=current_user.email,
            action="WITHDRAWAL_COUPON_USED",
            detail=f"Client redeemed coupon {code_clean} for ${amount:,.2f} withdrawal to {bank_label} (Pending).",
        )
    )
    db.commit()

    return {
        "message": f"Withdrawal of ${amount:,.2f} to {bank_label} submitted (Pending approval).",
        "reference": ref,
        "new_balance": from_acc.balance,
    }


# ---------------------------------------------------------------------------
# LIVE CHATROOM & CUSTOMER CARE CONSOLE (COUPON ISSUANCE + SUPPORT LOGS)
# ---------------------------------------------------------------------------

def require_support(current_user: User = Depends(get_current_user)) -> User:
    if (current_user.role or "user") != "support":
        raise HTTPException(status_code=403, detail="Customer Care staff access only.")
    return current_user


@app.get("/api/chat/messages")
def get_my_chat_messages(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    now = datetime.now(timezone.utc)
    active_coupons = [
        c.code
        for c in db.query(WithdrawalCoupon)
        .filter(
            WithdrawalCoupon.user_id == current_user.id,
            WithdrawalCoupon.used.is_(False),
        )
        .order_by(WithdrawalCoupon.created_at.desc())
        .all()
        if ensure_utc(c.expires_at) and ensure_utc(c.expires_at) > now
    ]
    return {
        "messages": [
            {
                "id": m.id,
                "sender_role": m.sender_role,
                "sender_name": m.sender_name,
                "message": m.message,
                "created_at": m.created_at,
            }
            for m in msgs
        ],
        "active_coupons": active_coupons,
    }


@app.post("/api/chat/messages")
def send_my_chat_message(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = ChatMessage(
        user_id=current_user.id,
        sender_id=current_user.id,
        sender_role="user",
        sender_name=current_user.full_name,
        message=payload.message.strip(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return {
        "id": msg.id,
        "sender_role": msg.sender_role,
        "sender_name": msg.sender_name,
        "message": msg.message,
        "created_at": msg.created_at,
    }


@app.get("/api/support/threads")
def list_support_threads(
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    users = (
        db.query(User)
        .filter(User.role != "support")
        .order_by(User.created_at.desc())
        .all()
    )
    now = datetime.now(timezone.utc)
    threads = []
    for u in users:
        msgs = (
            db.query(ChatMessage)
            .filter(ChatMessage.user_id == u.id)
            .order_by(ChatMessage.created_at.desc())
            .all()
        )
        last_msg = msgs[0] if msgs else None
        active_coupon = next(
            (
                c.code
                for c in db.query(WithdrawalCoupon)
                .filter(
                    WithdrawalCoupon.user_id == u.id,
                    WithdrawalCoupon.used.is_(False),
                )
                .order_by(WithdrawalCoupon.created_at.desc())
                .all()
                if ensure_utc(c.expires_at) and ensure_utc(c.expires_at) > now
            ),
            None,
        )
        threads.append(
            {
                "user_id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "tier": u.tier,
                "kyc_status": u.kyc_status,
                "message_count": len(msgs),
                "last_message": last_msg.message if last_msg else None,
                "last_sender_role": last_msg.sender_role if last_msg else None,
                "last_at": last_msg.created_at if last_msg else u.created_at,
                "active_coupon": active_coupon,
            }
        )
    threads.sort(key=lambda t: t["message_count"] > 0, reverse=True)
    return {"threads": threads}


@app.get("/api/support/threads/{user_id}/messages")
def get_support_thread_messages(
    user_id: int,
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Client not found.")
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    return {
        "client": {
            "id": target.id,
            "full_name": target.full_name,
            "email": target.email,
            "tier": target.tier,
            "kyc_status": target.kyc_status,
        },
        "messages": [
            {
                "id": m.id,
                "sender_role": m.sender_role,
                "sender_name": m.sender_name,
                "message": m.message,
                "created_at": m.created_at,
            }
            for m in msgs
        ],
    }


@app.post("/api/support/threads/{user_id}/messages")
def send_support_message(
    user_id: int,
    payload: ChatMessageRequest,
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Client not found.")

    msg = ChatMessage(
        user_id=target.id,
        sender_id=agent.id,
        sender_role="support",
        sender_name=agent.full_name,
        message=payload.message.strip(),
    )
    db.add(msg)
    db.add(
        CustomerCareLog(
            agent_id=agent.id,
            agent_name=agent.full_name,
            target_user_id=target.id,
            target_user_email=target.email,
            action="SUPPORT_MESSAGE_SENT",
            detail=f"Sent chat message to {target.full_name}: {payload.message.strip()[:120]}",
        )
    )
    db.commit()
    db.refresh(msg)
    return {
        "id": msg.id,
        "sender_role": msg.sender_role,
        "sender_name": msg.sender_name,
        "message": msg.message,
        "created_at": msg.created_at,
    }


@app.post("/api/support/threads/{user_id}/issue-coupon")
def issue_withdrawal_coupon(
    user_id: int,
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Client not found.")

    code = f"MRD-{random.randint(100000, 999999)}"
    expires = datetime.now(timezone.utc) + timedelta(hours=24)
    coupon = WithdrawalCoupon(
        code=code,
        user_id=target.id,
        issued_by_id=agent.id,
        expires_at=expires,
    )
    db.add(coupon)

    msg = ChatMessage(
        user_id=target.id,
        sender_id=agent.id,
        sender_role="support",
        sender_name=agent.full_name,
        message=f"Your one-time Bank Withdrawal Coupon is: {code} (valid for 24 hours). Enter this code in Transfers -> Withdraw to Bank to confirm your withdrawal.",
    )
    db.add(msg)
    db.add(
        CustomerCareLog(
            agent_id=agent.id,
            agent_name=agent.full_name,
            target_user_id=target.id,
            target_user_email=target.email,
            action="COUPON_ISSUED",
            detail=f"Issued withdrawal coupon {code} to {target.full_name} ({target.email}).",
        )
    )
    db.commit()
    return {"code": code, "expires_at": expires, "message": f"Coupon {code} issued and sent in chatroom."}


@app.get("/api/support/logs")
def get_customer_care_logs(
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(CustomerCareLog)
        .order_by(CustomerCareLog.created_at.desc())
        .limit(100)
        .all()
    )
    return {
        "logs": [
            {
                "id": log.id,
                "agent_name": log.agent_name,
                "target_user_email": log.target_user_email,
                "action": log.action,
                "detail": log.detail,
                "created_at": log.created_at,
            }
            for log in logs
        ]
    }


@app.get("/api/support/withdrawals")
def list_all_withdrawals(
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    txs = (
        db.query(Transaction)
        .filter(Transaction.category == "Bank Withdrawal")
        .order_by(Transaction.created_at.desc())
        .limit(200)
        .all()
    )
    user_map = {u.id: u for u in db.query(User).all()}
    return {
        "withdrawals": [
            {
                "id": t.id,
                "reference": t.reference,
                "user_id": t.user_id,
                "user_name": user_map[t.user_id].full_name if t.user_id in user_map else "Client",
                "user_email": user_map[t.user_id].email if t.user_id in user_map else "",
                "amount": round(t.amount, 2),
                "counterparty": t.counterparty,
                "description": t.description,
                "status": t.status,
                "created_at": t.created_at,
            }
            for t in txs
        ]
    }


@app.patch("/api/support/withdrawals/{tx_id}/status")
def update_withdrawal_status(
    tx_id: int,
    payload: WithdrawalStatusUpdateRequest,
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    tx = db.query(Transaction).filter(Transaction.id == tx_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Withdrawal transaction not found.")

    old_status = tx.status
    tx.status = payload.status
    target = db.query(User).filter(User.id == tx.user_id).first()
    label = "Successful" if payload.status == "completed" else "Pending"

    db.add(
        CustomerCareLog(
            agent_id=agent.id,
            agent_name=agent.full_name,
            target_user_id=tx.user_id,
            target_user_email=target.email if target else "",
            action="WITHDRAWAL_STATUS_UPDATED",
            detail=f"Switched withdrawal {tx.reference} (${tx.amount:,.2f}) from {old_status} to {label}.",
        )
    )
    db.commit()
    return {"id": tx.id, "status": tx.status, "message": f"Withdrawal {tx.reference} marked as {label}."}


@app.post("/api/support/withdrawals")
def admin_create_withdrawal(
    payload: AdminCreateWithdrawalRequest,
    agent: User = Depends(require_support),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == payload.user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Client not found.")
    if not target.accounts:
        raise HTTPException(status_code=400, detail="Client has no bank account.")

    acc = target.accounts[0]
    amount = round(payload.amount, 2)
    ref = generate_tx_ref()
    acct_last4 = payload.account_number.strip()[-4:]
    bank_label = f"{payload.bank_name.strip()} (••{acct_last4})"

    tx = Transaction(
        reference=ref,
        user_id=target.id,
        account_id=acc.id,
        tx_type="transfer_out",
        amount=amount,
        direction="debit",
        counterparty=bank_label,
        description=f"Bank Withdrawal to {target.full_name} ({payload.bank_name.strip()})",
        category="Bank Withdrawal",
        status=payload.status,
    )
    db.add(tx)
    label = "Successful" if payload.status == "completed" else "Pending"
    db.add(
        CustomerCareLog(
            agent_id=agent.id,
            agent_name=agent.full_name,
            target_user_id=target.id,
            target_user_email=target.email,
            action="WITHDRAWAL_CREATED_BY_ADMIN",
            detail=f"Recorded {label} withdrawal {ref} of ${amount:,.2f} to {bank_label} for {target.full_name}.",
        )
    )
    db.commit()
    return {"id": tx.id, "reference": ref, "status": tx.status, "message": f"Created {label} withdrawal {ref}."}


# ---------------------------------------------------------------------------
# VIRTUAL CARDS
# ---------------------------------------------------------------------------

@app.patch("/api/cards/{card_id}")
def update_card(
    card_id: int,
    payload: CardUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    card = (
        db.query(VirtualCard)
        .filter(VirtualCard.id == card_id, VirtualCard.user_id == current_user.id)
        .first()
    )
    if not card:
        raise HTTPException(status_code=404, detail="Card not found.")

    if payload.is_frozen is not None:
        card.is_frozen = payload.is_frozen
    if payload.spending_limit is not None:
        card.spending_limit = round(payload.spending_limit, 2)
    db.commit()
    return {"message": "Card settings updated.", "is_frozen": card.is_frozen, "spending_limit": card.spending_limit}


# ---------------------------------------------------------------------------
# KYC & TIER UPGRADES
# ---------------------------------------------------------------------------

@app.post("/api/kyc/submit")
def submit_kyc_post_signup(
    id_type: str = Form(...),
    id_number: str = Form(...),
    tax_id_last4: str = Form(...),
    address_line: str = Form(...),
    city: str = Form(...),
    postal_code: str = Form(...),
    liveness_confirmed: bool = Form(...),
    id_document: UploadFile = File(...),
    address_document: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not liveness_confirmed:
        raise HTTPException(status_code=400, detail="Liveness confirmation is required.")

    id_doc_name = save_kyc_file(id_document, f"user_{current_user.id}_id")
    addr_doc_name = save_kyc_file(address_document, f"user_{current_user.id}_addr")

    kyc = current_user.kyc_record
    if not kyc:
        kyc = KYCRecord(user_id=current_user.id)
        db.add(kyc)

    kyc.id_type = id_type
    kyc.id_number_masked = mask_id(id_number)
    kyc.tax_id_last4 = tax_id_last4[-4:]
    kyc.address_line = address_line
    kyc.city = city
    kyc.postal_code = postal_code
    kyc.id_document_name = id_doc_name
    kyc.address_document_name = addr_doc_name
    kyc.liveness_confirmed = True
    kyc.status = "verified"
    kyc.review_notes = "KYC documents verified. Upgraded to Tier 2 (Verified)."
    kyc.verified_at = datetime.now(timezone.utc)

    current_user.kyc_status = "verified"
    if current_user.tier < 2:
        current_user.tier = 2

        # Provision Savings & Virtual Card if missing
        has_savings = any(a.account_type == "savings" for a in current_user.accounts)
        if not has_savings:
            db.add(
                BankAccount(
                    user_id=current_user.id,
                    account_type="savings",
                    account_number=generate_account_number(),
                    routing_number="021000021",
                    balance=0.0,
                    currency="USD",
                    status="active",
                )
            )
        if not current_user.cards and current_user.accounts:
            card_num = generate_card_number()
            db.add(
                VirtualCard(
                    user_id=current_user.id,
                    account_id=current_user.accounts[0].id,
                    card_number=card_num,
                    last4=card_num[-4:],
                    expiry="11/30",
                    cvv=str(random.randint(100, 999)),
                    card_holder=current_user.full_name.upper(),
                    network="VISA",
                    spending_limit=5000.0,
                    is_frozen=False,
                )
            )

    db.add(
        AuditLog(
            user_id=current_user.id,
            event="KYC_UPGRADED_TIER_2",
            detail="Identity & Address KYC verified. Account upgraded to Tier 2 (Verified).",
        )
    )
    db.commit()
    return {"message": "KYC verified! Your account is now Tier 2 (Verified).", "tier": current_user.tier}


@app.post("/api/kyc/upgrade-tier3")
def upgrade_tier3(
    payload: Tier3UpgradeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.kyc_status != "verified" or current_user.tier < 2:
        raise HTTPException(
            status_code=400,
            detail="Complete Tier 2 Identity KYC verification before applying for Tier 3.",
        )

    kyc = current_user.kyc_record
    kyc.employment_status = payload.employment_status
    kyc.annual_income_band = payload.annual_income_band
    kyc.source_of_funds = payload.source_of_funds
    kyc.edd_status = "verified"
    kyc.review_notes = "Enhanced Due Diligence (EDD) verified. Premier Tier 3 granted."

    current_user.tier = 3
    db.add(
        AuditLog(
            user_id=current_user.id,
            event="TIER_3_PREMIER_GRANTED",
            detail="Enhanced Due Diligence (EDD) approved. Upgraded to Tier 3 (Premier).",
        )
    )
    db.commit()
    return {"message": "Congratulations! Upgraded to Tier 3 — Premier.", "tier": 3}


# ---------------------------------------------------------------------------
# SECURITY SETTINGS
# ---------------------------------------------------------------------------

@app.post("/api/security/change-pin")
def change_pin(
    payload: ChangePinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_secret(payload.current_pin, current_user.pin_hash):
        raise HTTPException(status_code=403, detail="Current PIN is incorrect.")
    current_user.pin_hash = hash_secret(payload.new_pin)
    db.add(AuditLog(user_id=current_user.id, event="PIN_CHANGED", detail="Transaction PIN updated."))
    db.commit()
    return {"message": "Transaction PIN updated."}


@app.post("/api/security/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_secret(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=403, detail="Current password is incorrect.")
    current_user.password_hash = hash_secret(payload.new_password)
    db.add(AuditLog(user_id=current_user.id, event="PASSWORD_CHANGED", detail="Account password updated."))
    db.commit()
    return {"message": "Password updated."}


# ---------------------------------------------------------------------------
# PRODUCTION SPA SERVING (serves built React frontend when present)
# ---------------------------------------------------------------------------

FRONTEND_DIST = os.path.abspath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist")
)
if os.path.isdir(FRONTEND_DIST):
    assets_dir = os.path.join(FRONTEND_DIST, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = os.path.join(FRONTEND_DIST, full_path)
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
