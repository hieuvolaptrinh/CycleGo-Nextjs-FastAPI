from sqlmodel import Field, SQLModel


class ShopRecord(SQLModel):
    id: int | None = Field(default=None, primary_key=True)
