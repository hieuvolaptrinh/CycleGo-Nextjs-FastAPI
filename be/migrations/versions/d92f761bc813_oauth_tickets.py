"""Single-use OAuth browser state and frontend exchange grants."""
from alembic import op
import sqlalchemy as sa
revision = "d92f761bc813"
down_revision = "e9c6a1d0b8f2"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("oauth_tickets",
        sa.Column("id", sa.String(128), primary_key=True),
        sa.Column("provider", sa.String(), nullable=False),
        sa.Column("kind", sa.String(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE")))


def downgrade():
    op.drop_table("oauth_tickets")
