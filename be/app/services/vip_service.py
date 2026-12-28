from collections.abc import Iterable

from app.model.vip_tier import VipTier
from app.repository.vip_repository import VipRepository
from app.schema.vip_schema import VipTierInfo, VipTierResponse


def pick_tier(tiers: Iterable[VipTier], spend_minor: int) -> VipTier | None:
    """Highest tier whose threshold the spend reaches; None if no threshold is reached."""
    best: VipTier | None = None
    for tier in tiers:
        if tier.min_completed_spend_minor <= spend_minor and (
            best is None or tier.min_completed_spend_minor > best.min_completed_spend_minor
        ):
            best = tier
    return best


class VipService:
    def __init__(self, repository: VipRepository) -> None:
        self.repository = repository

    def get_my_tier(self, user_id: int) -> VipTierResponse:
        spend = self.repository.completed_spend(user_id)
        tier = pick_tier(self.repository.tiers(), spend)
        info = None if tier is None else VipTierInfo(
            id=tier.id,
            code=tier.code,
            min_completed_spend_minor=tier.min_completed_spend_minor,
        )
        return VipTierResponse(tier=info, total_completed_spend_minor=spend)
