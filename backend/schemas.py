from pydantic import BaseModel, EmailStr, Field
from typing import Optional


class Step1RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(..., min_length=7, max_length=24)
    date_of_birth: str = Field(..., min_length=8, max_length=20)
    country: str = Field(..., min_length=2, max_length=60)
    password: str = Field(..., min_length=8, max_length=128)


class Step2VerifyOtpRequest(BaseModel):
    session_id: str
    email_otp: str = Field(..., min_length=6, max_length=6)
    phone_otp: str = Field(..., min_length=6, max_length=6)


class ResendOtpRequest(BaseModel):
    session_id: str


class Step4CompleteRequest(BaseModel):
    session_id: str
    transaction_pin: str = Field(..., pattern=r"^\d{4}$")
    security_question: str = Field(..., min_length=5, max_length=200)
    security_answer: str = Field(..., min_length=2, max_length=120)
    two_factor_enabled: bool = True
    accepted_terms: bool


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetCompleteRequest(BaseModel):
    token: str = Field(..., min_length=32, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class DepositRequest(BaseModel):
    account_id: int
    amount: float = Field(..., gt=0, le=100000)
    source: str = Field(default="External Bank ACH")
    purpose: str = Field(..., min_length=2, max_length=120)
    purpose_note: Optional[str] = Field(default=None, max_length=200)


class TransferRequest(BaseModel):
    from_account_id: int
    transfer_mode: str = Field(..., pattern=r"^(internal|p2p|external_wire)$")
    to_account_id: Optional[int] = None
    recipient_identifier: Optional[str] = None  # email or account_number for p2p / external
    recipient_name: Optional[str] = None
    amount: float = Field(..., gt=0)
    description: str = Field(default="Transfer", max_length=200)
    pin: str = Field(..., pattern=r"^\d{4}$")


class CardUpdateRequest(BaseModel):
    is_frozen: Optional[bool] = None
    spending_limit: Optional[float] = Field(default=None, gt=0, le=100000)


class Tier3UpgradeRequest(BaseModel):
    employment_status: str = Field(..., min_length=2, max_length=80)
    annual_income_band: str = Field(..., min_length=2, max_length=80)
    source_of_funds: str = Field(..., min_length=2, max_length=120)


class ChangePinRequest(BaseModel):
    current_pin: str = Field(..., pattern=r"^\d{4}$")
    new_pin: str = Field(..., pattern=r"^\d{4}$")


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyResetCodeRequest(BaseModel):
    email: EmailStr
    code: str = Field(..., min_length=6, max_length=6)


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=8, max_length=128)


class WithdrawRequest(BaseModel):
    from_account_id: int
    bank_name: str = Field(..., min_length=2, max_length=120)
    account_number: str = Field(..., min_length=5, max_length=34)
    account_holder_name: str = Field(..., min_length=2, max_length=120)
    amount: float = Field(..., gt=0)
    pin: str = Field(..., pattern=r"^\d{4}$")
    coupon_code: str = Field(..., min_length=4, max_length=40)


class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


class WithdrawalStatusUpdateRequest(BaseModel):
    status: str = Field(..., pattern=r"^(pending|completed)$")


class AdminCreateWithdrawalRequest(BaseModel):
    user_id: int
    bank_name: str = Field(..., min_length=2, max_length=120)
    account_number: str = Field(default="00004821", min_length=4, max_length=34)
    amount: float = Field(..., gt=0)
    status: str = Field(default="pending", pattern=r"^(pending|completed)$")
