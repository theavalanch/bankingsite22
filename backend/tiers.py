"""Account tier definitions, limits, and compliance rules."""

TIERS = {
    1: {
        "level": 1,
        "name": "Tier 1 — Starter",
        "badge": "Starter",
        "kyc_requirement": "Email & Phone Verified (Basic Profile)",
        "daily_transfer_limit": 1000.00,
        "monthly_transfer_limit": 5000.00,
        "max_balance": 10000.00,
        "savings_apy": 1.50,
        "features": [
            "FDIC-insured Checking Account",
            "Up to $1,000 daily transfer limit",
            "Peer-to-peer (P2P) instant transfers",
            "Standard email & chat support",
        ],
    },
    2: {
        "level": 2,
        "name": "Tier 2 — Verified",
        "badge": "Verified",
        "kyc_requirement": "Government ID & Proof of Address Verified",
        "daily_transfer_limit": 15000.00,
        "monthly_transfer_limit": 50000.00,
        "max_balance": 250000.00,
        "savings_apy": 4.25,
        "features": [
            "Checking + High-Yield Savings (4.25% APY)",
            "Up to $15,000 daily transfer limit",
            "Digital & Physical Debit Cards",
            "Domestic ACH & Wire Transfers",
        ],
    },
    3: {
        "level": 3,
        "name": "Tier 3 — Premier",
        "badge": "Premier",
        "kyc_requirement": "Enhanced Due Diligence (EDD) & Income Verified",
        "daily_transfer_limit": 100000.00,
        "monthly_transfer_limit": 500000.00,
        "max_balance": None,  # Unlimited
        "savings_apy": 4.85,
        "features": [
            "Unlimited account balance & 4.85% APY Savings",
            "Up to $100,000 daily wire & transfer limit",
            "Zero FX & international wire fees",
            "Dedicated Private Banking Concierge",
        ],
    },
}


def get_tier_info(level: int) -> dict:
    return TIERS.get(level, TIERS[1])
