"""unify commerce and workers ai

Revision ID: cg24merge001
Revises: c808ac001024, ce0100000003
Create Date: 2026-12-31 04:06:17.779244

"""
from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision = 'cg24merge001'
down_revision = ('c808ac001024', 'ce0100000003')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
