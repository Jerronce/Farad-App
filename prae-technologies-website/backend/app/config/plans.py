import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Plan:
    id: str
    name: str
    price_usd: int
    monthly_requests: int
    rate_limit_per_minute: int


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, "") or default)
    except ValueError:
        return default


# Shared public pricing is the single source for both transports and the website.
import json
from pathlib import Path
_config = json.loads((Path(__file__).resolve().parents[3] / "src/data/apiPlans.json").read_text())
PLANS: dict[str, Plan] = {row["id"]: Plan(row["id"], row["name"], row["priceUsd"], row["monthlyRequests"], row["rateLimitPerMinute"]) for row in _config}
PLANS["free"] = Plan("free", "Free", 0, _env_int("PRAE_FREE_MONTHLY_REQUESTS", PLANS["free"].monthly_requests), _env_int("PRAE_FREE_RATE_LIMIT_PER_MINUTE", PLANS["free"].rate_limit_per_minute))


def get_plan(plan_id: str) -> Plan | None:
    return PLANS.get(plan_id)


def set_free_plan_limits(monthly_requests: int, rate_limit_per_minute: int) -> None:
    """Used by tests and runtime config reloads to adjust the free tier."""
    PLANS["free"] = Plan("free", "Free", 0, monthly_requests, rate_limit_per_minute)
