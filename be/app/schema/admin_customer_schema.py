from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schema.admin_order_schema import MAX_INT32
from app.schema.vip_schema import VipTierInfo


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
    group_id: int | None = None
    order_count: int = 0
    total_spent_minor: int = 0
    vip_tier: VipTierInfo | None = None


class AdminCustomerDetail(AdminCustomerSummary):
    pass


class AdminCustomerPage(BaseModel):
    items: list[AdminCustomerSummary]
    total: int
    page: int
    page_size: int
