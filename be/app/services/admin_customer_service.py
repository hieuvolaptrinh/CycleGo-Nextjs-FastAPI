from app.core.exceptions_handler import NotFoundError
from app.repository.admin_customer_repository import AdminCustomerRepository
from app.schema.admin_customer_schema import (
    AdminCustomerDetail,
    AdminCustomerFilters,
    AdminCustomerPage,
    AdminCustomerSummary,
)


class AdminCustomerService:
    def __init__(self, repository: AdminCustomerRepository, session_factory):
        self.repository = repository
        self.session_factory = session_factory

    def list_customers(self, filters: AdminCustomerFilters) -> AdminCustomerPage:
        with self.session_factory() as session:
            customers, total = self.repository.list_customers(session, filters)
            return AdminCustomerPage(
                items=[AdminCustomerSummary.model_validate(customer) for customer in customers],
                total=total, page=filters.page, page_size=filters.page_size,
            )

    def get_customer(self, customer_id: int) -> AdminCustomerDetail:
        with self.session_factory() as session:
            result = self.repository.get_customer(session, customer_id)
            if result is None:
                raise NotFoundError("Customer not found")
            customer, order_count, total_spent = result
            return AdminCustomerDetail(
                **AdminCustomerSummary.model_validate(customer).model_dump(),
                order_count=order_count,
                total_spent_minor=total_spent,
                vip_tier_code=self.repository.vip_tier_code(session, total_spent),
            )
