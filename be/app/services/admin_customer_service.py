from app.core.exceptions_handler import NotFoundError
from app.model.user import User
from app.model.vip_tier import VipTier
from app.repository.admin_customer_repository import AdminCustomerRepository
from app.schema.admin_customer_schema import (
    AdminCustomerDetail,
    AdminCustomerFilters,
    AdminCustomerPage,
    AdminCustomerSummary,
)
from app.schema.vip_schema import VipTierInfo
from app.services.vip_service import pick_tier


def _to_tier_info(tiers: list[VipTier], spend_minor: int) -> VipTierInfo | None:
    tier = pick_tier(tiers, spend_minor)
    if tier is None:
        return None
    return VipTierInfo(
        id=tier.id,
        code=tier.code,
        min_completed_spend_minor=tier.min_completed_spend_minor,
    )


def _to_summary(
    customer: User, order_count: int, total_spent: int, tiers: list[VipTier]
) -> AdminCustomerSummary:
    return AdminCustomerSummary(
        id=customer.id, group_id=customer.group_id,
        full_name=customer.full_name,
        email=customer.email,
        phone_number=customer.phone_number,
        created_at=customer.created_at,
        order_count=order_count,
        total_spent_minor=total_spent,
        vip_tier=_to_tier_info(tiers, total_spent),
    )


class AdminCustomerService:
    def __init__(self, repository: AdminCustomerRepository, session_factory):
        self.repository = repository
        self.session_factory = session_factory

    def list_customers(self, filters: AdminCustomerFilters) -> AdminCustomerPage:
        with self.session_factory() as session:
            customers, total = self.repository.list_customers(session, filters)
            stats = self.repository.order_stats_by_user(
                session, [customer.id for customer in customers]
            )
            tiers = self.repository.list_vip_tiers(session)
            items = [
                _to_summary(
                    customer,
                    stats.get(customer.id, (0, 0))[0],
                    stats.get(customer.id, (0, 0))[1],
                    tiers,
                )
                for customer in customers
            ]
            return AdminCustomerPage(
                items=items,
                total=total,
                page=filters.page,
                page_size=filters.page_size,
            )

    def get_customer(self, customer_id: int) -> AdminCustomerDetail:
        with self.session_factory() as session:
            result = self.repository.get_customer(session, customer_id)
            if result is None:
                raise NotFoundError("Customer not found")
            customer, order_count, total_spent = result
            tiers = self.repository.list_vip_tiers(session)
            return AdminCustomerDetail(
                **_to_summary(customer, order_count, total_spent, tiers).model_dump()
            )
