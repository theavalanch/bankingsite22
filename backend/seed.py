import random
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from auth import hash_secret
from models import User, KYCRecord, BankAccount, Transaction, VirtualCard, AuditLog, CustomerCareLog


def generate_account_number() -> str:
    return "40" + "".join(str(random.randint(0, 9)) for _ in range(10))


def generate_card_number() -> str:
    return "4532" + "".join(str(random.randint(0, 9)) for _ in range(12))


def seed_support_agent(db: Session):
    agent = (
        db.query(User)
        .filter(User.email.in_(["ccare@username", "support@meridianbank.io"]))
        .first()
    )
    if agent:
        agent.email = "ccare@username"
        agent.password_hash = hash_secret("402006")
        agent.role = "support"
        db.commit()
        return
    support_user = User(
        full_name="Meridian Customer Care",
        email="ccare@username",
        phone="+1 (800) 555-0199",
        date_of_birth="1990-01-01",
        country="United States",
        password_hash=hash_secret("402006"),
        pin_hash=hash_secret("0000"),
        email_verified=True,
        phone_verified=True,
        two_factor_enabled=True,
        tier=3,
        kyc_status="verified",
        role="support",
    )
    db.add(support_user)
    db.flush()
    db.add(
        CustomerCareLog(
            agent_id=support_user.id,
            agent_name=support_user.full_name,
            action="AGENT_INITIALIZED",
            detail="Customer Care portal initialized and ready for live client support.",
        )
    )
    db.commit()


def seed_demo_data(db: Session):
    seed_support_agent(db)
    existing = db.query(User).filter(User.email == "alex.mercer@meridianbank.io").first()
    if existing:
        return

    now = datetime.now(timezone.utc)
    demo_user = User(
        full_name="Alex Mercer",
        email="alex.mercer@meridianbank.io",
        phone="+1 (415) 890-4412",
        date_of_birth="1992-06-14",
        country="United States",
        password_hash=hash_secret("Meridian2026!"),
        pin_hash=hash_secret("4821"),
        email_verified=True,
        phone_verified=True,
        two_factor_enabled=True,
        security_question="What city were you born in?",
        security_answer_hash=hash_secret("seattle"),
        tier=2,
        kyc_status="verified",
    )
    db.add(demo_user)
    db.flush()

    kyc = KYCRecord(
        user_id=demo_user.id,
        id_type="Passport",
        id_number_masked="•••••7842",
        tax_id_last4="9104",
        address_line="742 Montgomery St, Apt 14B",
        city="San Francisco",
        postal_code="94111",
        id_document_name="passport_verified.pdf",
        address_document_name="utility_bill_verified.pdf",
        liveness_confirmed=True,
        status="verified",
        review_notes="Automated identity & document verification passed.",
        verified_at=now - timedelta(days=14),
    )
    db.add(kyc)

    checking = BankAccount(
        user_id=demo_user.id,
        account_type="checking",
        account_number="408819204512",
        routing_number="021000021",
        balance=14850.75,
        currency="USD",
        status="active",
    )
    savings = BankAccount(
        user_id=demo_user.id,
        account_type="savings",
        account_number="408819209934",
        routing_number="021000021",
        balance=32400.00,
        currency="USD",
        status="active",
    )
    db.add_all([checking, savings])
    db.flush()

    card = VirtualCard(
        user_id=demo_user.id,
        account_id=checking.id,
        card_number="4532891044217890",
        last4="7890",
        expiry="09/29",
        cvv="642",
        card_holder="ALEX MERCER",
        network="VISA",
        spending_limit=7500.0,
        is_frozen=False,
    )
    db.add(card)

    sample_txs = [
        Transaction(
            reference="TXN-902184",
            user_id=demo_user.id,
            account_id=checking.id,
            tx_type="deposit",
            amount=6250.00,
            direction="credit",
            counterparty="Stripe Payroll Direct",
            description="Bi-weekly Salary Deposit",
            category="Income",
            status="completed",
            created_at=now - timedelta(days=5),
        ),
        Transaction(
            reference="TXN-902199",
            user_id=demo_user.id,
            account_id=checking.id,
            tx_type="card_spend",
            amount=142.80,
            direction="debit",
            counterparty="Whole Foods Market",
            description="Groceries & Essentials",
            category="Dining & Groceries",
            status="completed",
            created_at=now - timedelta(days=3),
        ),
        Transaction(
            reference="TXN-902215",
            user_id=demo_user.id,
            account_id=checking.id,
            tx_type="transfer_out",
            amount=1200.00,
            direction="debit",
            counterparty="Meridian High-Yield Savings",
            description="Monthly Automated Savings",
            category="Savings",
            status="completed",
            created_at=now - timedelta(days=2),
        ),
        Transaction(
            reference="TXN-902216",
            user_id=demo_user.id,
            account_id=savings.id,
            tx_type="transfer_in",
            amount=1200.00,
            direction="credit",
            counterparty="Meridian Checking",
            description="Monthly Automated Savings",
            category="Savings",
            status="completed",
            created_at=now - timedelta(days=2),
        ),
        Transaction(
            reference="TXN-902240",
            user_id=demo_user.id,
            account_id=checking.id,
            tx_type="card_spend",
            amount=89.50,
            direction="debit",
            counterparty="AWS Cloud Services",
            description="Infrastructure Billing",
            category="Software & Cloud",
            status="completed",
            created_at=now - timedelta(hours=18),
        ),
    ]
    db.add_all(sample_txs)

    db.add(
        AuditLog(
            user_id=demo_user.id,
            event="KYC_VERIFIED",
            detail="Tier 2 (Verified) status granted after ID & Proof of Address check.",
            created_at=now - timedelta(days=14),
        )
    )
    db.commit()
