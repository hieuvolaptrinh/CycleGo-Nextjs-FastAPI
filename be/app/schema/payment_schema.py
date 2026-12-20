from pydantic import BaseModel, ConfigDict, Field


class CheckoutSessionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    order_code: str = Field(pattern=r"^CG-[0-9]{8}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$")


class CheckoutSessionResponse(BaseModel):
    session_id: str
    url: str


class WebhookResponse(BaseModel):
    received: bool = True
