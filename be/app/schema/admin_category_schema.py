"""Request and response contracts for VH02 admin categories."""

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class AdminCategoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    attributes: dict[str, list[str]] = Field(default_factory=dict, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    slug: str = Field(min_length=1, max_length=255, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class AdminCategoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    attributes: dict[str, list[str]] = Field(default_factory=dict, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=255)
    slug: str | None = Field(
        default=None, min_length=1, max_length=255,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
    )

    @field_validator("name", "slug")
    @classmethod
    def reject_null(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("A supplied field cannot be null")
        return value

    @model_validator(mode="after")
    def require_change(self) -> "AdminCategoryUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        return self


class AdminCategoryResponse(BaseModel):
    id: int
    name: str
    slug: str
    attributes: dict[str, list[str]] = {}
    product_count: int


class AdminCategoryPage(BaseModel):
    items: list[AdminCategoryResponse]
    page: int
    page_size: int
    total: int
