"""Verify a pending profile email before replacing the current address."""
from alembic import op
import sqlalchemy as sa

revision = "c735e0b2a419"
down_revision = "b624de91af03"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("email_codes", sa.Column("target_email", sa.String(255), nullable=True))
    op.drop_constraint("ck_email_codes_purpose", "email_codes", type_="check")
    op.create_check_constraint("ck_email_codes_purpose", "email_codes",
                               "purpose IN ('verify_email', 'reset_password', 'change_email')")
    op.create_check_constraint("ck_email_codes_target", "email_codes",
                               "purpose <> 'change_email' OR target_email IS NOT NULL")


def downgrade():
    op.execute("DELETE FROM email_codes WHERE purpose = 'change_email'")
    op.drop_constraint("ck_email_codes_target", "email_codes", type_="check")
    op.drop_constraint("ck_email_codes_purpose", "email_codes", type_="check")
    op.create_check_constraint("ck_email_codes_purpose", "email_codes",
                               "purpose IN ('verify_email', 'reset_password')")
    op.drop_column("email_codes", "target_email")
