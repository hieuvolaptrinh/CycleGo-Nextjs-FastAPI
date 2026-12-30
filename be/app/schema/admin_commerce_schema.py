from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NoteInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    body: str = Field(min_length=1, max_length=4000)


class NoteInfo(NoteInput):
    id: int
    admin_id: int
    created_at: datetime


class GroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=120)


class GroupInfo(GroupInput):
    id: int


class GroupAssignment(BaseModel):
    group_id: int | None = Field(gt=0)


class TierInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    code: str = Field(min_length=1, max_length=64)
    min_completed_spend_minor: int = Field(ge=0, le=9223372036854775807)


class TierUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    code: str = Field(default="", min_length=1, max_length=64)
    min_completed_spend_minor: int = Field(default=0, ge=0, le=9223372036854775807)


class TierInfo(TierInput):
    id: int


class StockItem(BaseModel):
    sku: str = Field(min_length=1, max_length=64)
    on_hand: int = Field(ge=0, le=2147483647)


class BulkStock(BaseModel):
    items: list[StockItem] = Field(min_length=1, max_length=500)


class MovementInfo(BaseModel):
    id: int
    variant_id: int
    sku: str
    on_hand_before: int
    on_hand_after: int
    reserved_before: int
    reserved_after: int
    created_at: datetime
