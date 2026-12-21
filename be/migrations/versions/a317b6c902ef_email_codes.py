"""Email verification and password reset codes; require explicit verification."""
from alembic import op
import sqlalchemy as sa

revision = "a317b6c902ef"
down_revision = "d92f761bc813"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("email_verified_at", sa.DateTime(), nullable=True))
    # A timestamp is written only after a successful email-code confirmation.
    # Existing local accounts also start unverified when this migration is first applied.
    op.create_table(
        "email_codes",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("purpose", sa.String(32), primary_key=True),
        sa.Column("code_digest", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("sent_at", sa.DateTime(), nullable=False),
        sa.Column("window_started_at", sa.DateTime(), nullable=False),
        sa.Column("send_count", sa.Integer(), nullable=False),
        sa.Column("failed_attempts", sa.Integer(), nullable=False),
        sa.CheckConstraint("purpose IN ('verify_email', 'reset_password')", name="ck_email_codes_purpose"),
    )


def downgrade():
    op.drop_table("email_codes")
    op.drop_column("users", "email_verified_at")
