from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schema.admin_order_schema import MAX_INT32


class AdminCustomerFilters(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    q: str = Field(default="", max_length=254)
    page: int = Field(default=1, ge=1, le=MAX_INT32)
    page_size: int = Field(default=20, ge=1, le=100)


class AdminCustomerSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str | None
    email: str | None
    phone_number: str | None
    created_at: datetime | None


class AdminCustomerDetail(AdminCustomerSummary):
    order_count: int
    total_spent_minor: int
    # Tier from completed spend (total_spent_minor); None when no threshold is reached.
    vip_tier_code: str | None = None


class AdminCustomerPage(BaseModel):
    items: list[AdminCustomerSummary]
    total: int
    page: int
    page_size: int
