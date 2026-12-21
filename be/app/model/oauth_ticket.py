from datetime import datetime
from sqlmodel import Field, SQLModel


class OAuthTicket(SQLModel, table=True):
    __tablename__ = "oauth_tickets"
    id: str = Field(primary_key=True, max_length=128)
    provider: str
    kind: str
    expires_at: datetime
    user_id: int | None = Field(default=None, foreign_key="users.id", ondelete="CASCADE")
