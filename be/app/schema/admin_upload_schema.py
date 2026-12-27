"""Schemas for BS-17 admin image uploads."""

from pydantic import BaseModel


class AdminImageUploadResponse(BaseModel):
    url: str
    content_type: str
    size_bytes: int
    filename: str | None = None
