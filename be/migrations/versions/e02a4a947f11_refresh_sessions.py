"""Add rotating refresh tokens and retire legacy sessions."""

import sqlalchemy as sa
from alembic import op

revision = "e02a4a947f11"
down_revision = "f34d8a26c015"
branch_labels = None
depends_on = None


def upgrade():
    # Existing JWTs remain signed after deploy. Removing their session rows
    # invalidates them even if the application is rolled back.
    op.execute("DELETE FROM auth_sessions")
    op.add_column("auth_sessions", sa.Column("idle_expires_at", sa.DateTime(), nullable=False))
    op.add_column("auth_sessions", sa.Column("role", sa.String(32), nullable=False))
    op.add_column("auth_sessions", sa.Column("remembered", sa.Boolean(), nullable=False))
    op.add_column("auth_sessions", sa.Column("refresh_hash", sa.String(64), nullable=False))
    op.create_index("ix_auth_sessions_expires_at", "auth_sessions", ["expires_at"])
    op.create_table(
        "used_refresh_tokens",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column("session_id", sa.String(64), sa.ForeignKey("auth_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("attempt_hash", sa.String(64), nullable=False),
        sa.Column("retry_until", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_used_refresh_tokens_session_id", "used_refresh_tokens", ["session_id"])


def downgrade():
    op.drop_table("used_refresh_tokens")
    op.drop_index("ix_auth_sessions_expires_at", table_name="auth_sessions")
    op.execute("DELETE FROM auth_sessions")
    for column in ("refresh_hash", "remembered", "role", "idle_expires_at"):
        op.drop_column("auth_sessions", column)
