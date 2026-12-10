from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    DateTime,
    ForeignKey,
    Text,
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base


def utcnow():
    return datetime.now(timezone.utc)


class RegistrationSession(Base):
    """Tracks the 4-step verification sign-up flow before final activation."""
    __tablename__ = "registration_sessions"

    id = Column(String, primary_key=True, index=True)
    current_step = Column(Integer, default=1)

    # Step 1: Account & Identity Basics
    full_name = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    phone = Column(String, nullable=False)
    date_of_birth = Column(String, nullable=False)
    country = Column(String, nullable=False)
    password_hash = Column(String, nullable=False)
    

    # Step 2: Email & Phone OTP Verification
    email_otp = Column(String, nullable=True)
    phone_otp = Column(String, nullable=True)
    otp_expires_at = Column(DateTime(timezone=True), nullable=True)
    email_verified = Column(Boolean, default=False)
    phone_verified = Column(Boolean, default=False)

    # Step 3: KYC Identity & Document Verification
    id_type = Column(String, nullable=True)
    id_number = Column(String, nullable=True)
    tax_id_last4 = Column(String, nullable=True)
    address_line = Column(String, nullable=True)
    city = Column(String, nullable=True)
    postal_code = Column(String, nullable=True)
    id_document_path = Column(String, nullable=True)
    address_document_path = Column(String, nullable=True)
    liveness_confirmed = Column(Boolean, default=False)
    kyc_submitted = Column(Boolean, default=False)
    kyc_status = Column(String, default="unverified")  # unverified | pending_review | verified

    created_at = Column(DateTime(timezone=True), default=utcnow)
    completed = Column(Boolean, default=False)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    phone = Column(String, nullable=False)
    date_of_birth = Column(String, nullable=False)
    country = Column(String, nullable=False)
    password_hash = Column(String, nullable=False)
    pin_hash = Column(String, nullable=False)

    email_verified = Column(Boolean, default=True)
    phone_verified = Column(Boolean, default=True)
    two_factor_enabled = Column(Boolean, default=True)
    security_question = Column(String, nullable=True)
    security_answer_hash = Column(String, nullable=True)

    # Tier & KYC
    tier = Column(Integer, default=1)  # 1=Starter, 2=Verified, 3=Premier
    kyc_status = Column(String, default="unverified")  # unverified | pending_review | verified
    role = Column(String, default="user")  # user | support

    created_at = Column(DateTime(timezone=True), default=utcnow)

    kyc_record = relationship("KYCRecord", back_populates="user", uselist=False)
    accounts = relationship("BankAccount", back_populates="user")
    cards = relationship("VirtualCard", back_populates="user")
    audit_logs = relationship("AuditLog", back_populates="user")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String, unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class KYCRecord(Base):
    __tablename__ = "kyc_records"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    id_type = Column(String, nullable=True)
    id_number_masked = Column(String, nullable=True)
    tax_id_last4 = Column(String, nullable=True)
    address_line = Column(String, nullable=True)
    city = Column(String, nullable=True)
    postal_code = Column(String, nullable=True)
    id_document_name = Column(String, nullable=True)
    address_document_name = Column(String, nullable=True)
    liveness_confirmed = Column(Boolean, default=False)

    # Tier 3 EDD fields
    employment_status = Column(String, nullable=True)
    annual_income_band = Column(String, nullable=True)
    source_of_funds = Column(String, nullable=True)
    edd_status = Column(String, default="not_submitted")  # not_submitted | verified

    status = Column(String, default="unverified")  # unverified | pending_review | verified
    review_notes = Column(Text, nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="kyc_record")


class BankAccount(Base):
    __tablename__ = "bank_accounts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    account_type = Column(String, nullable=False)  # checking | savings
    account_number = Column(String, unique=True, index=True, nullable=False)
    routing_number = Column(String, default="021000021")
    balance = Column(Float, default=0.0)
    currency = Column(String, default="USD")
    status = Column(String, default="active")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="accounts")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    reference = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), index=True)
    account_id = Column(Integer, ForeignKey("bank_accounts.id"), index=True)
    tx_type = Column(String, nullable=False)  # deposit | transfer_out | transfer_in | bill_pay | card_spend
    amount = Column(Float, nullable=False)
    direction = Column(String, nullable=False)  # credit | debit
    counterparty = Column(String, nullable=False)
    description = Column(String, nullable=False)
    category = Column(String, default="Transfer")
    status = Column(String, default="completed")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class VirtualCard(Base):
    __tablename__ = "virtual_cards"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    account_id = Column(Integer, ForeignKey("bank_accounts.id"))
    card_number = Column(String, nullable=False)
    last4 = Column(String, nullable=False)
    expiry = Column(String, nullable=False)
    cvv = Column(String, nullable=False)
    card_holder = Column(String, nullable=False)
    network = Column(String, default="VISA")
    spending_limit = Column(Float, default=5000.0)
    is_frozen = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="cards")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True)
    event = Column(String, nullable=False)
    detail = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    user = relationship("User", back_populates="audit_logs")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    sender_role = Column(String, nullable=False)  # user | support
    sender_name = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class WithdrawalCoupon(Base):
    __tablename__ = "withdrawal_coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    issued_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    used = Column(Boolean, default=False)
    used_at = Column(DateTime(timezone=True), nullable=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class CustomerCareLog(Base):
    __tablename__ = "customer_care_logs"

    id = Column(Integer, primary_key=True, index=True)
    agent_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    agent_name = Column(String, nullable=False)
    target_user_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=True)
    target_user_email = Column(String, nullable=True)
    action = Column(String, nullable=False)  # SUPPORT_MESSAGE_SENT | COUPON_ISSUED | WITHDRAWAL_COUPON_USED
    detail = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
