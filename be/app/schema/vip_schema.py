"""Response contract for the signed-in customer's VIP tier."""

from pydantic import BaseModel


class VipTierInfo(BaseModel):
    id: int
    code: str
    min_completed_spend_minor: int


class VipTierResponse(BaseModel):
    # None when the customer has not reached any tier threshold yet.
    tier: VipTierInfo | None
    total_completed_spend_minor: int
