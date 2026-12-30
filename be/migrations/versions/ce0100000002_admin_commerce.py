"""Danh mục, nhóm khách, ghi chú nội bộ và lịch sử kho."""
import sqlalchemy as sa
from alembic import op

revision = "ce0100000002"
down_revision = "ce0100000001"
branch_labels = None
depends_on = None


MOVEMENT_FUNCTION = """
CREATE OR REPLACE FUNCTION cyclego_log_inventory() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    variant integer := COALESCE(NEW.variant_id, OLD.variant_id);
    previous_stock integer := COALESCE(OLD.on_hand, 0);
    next_stock integer := COALESCE(NEW.on_hand, 0);
    previous_reserved integer := COALESCE(OLD.reserved, 0);
    next_reserved integer := COALESCE(NEW.reserved, 0);
BEGIN
    IF previous_stock <> next_stock OR previous_reserved <> next_reserved THEN
        INSERT INTO inventory_movements (variant_id, sku, on_hand_before, on_hand_after, reserved_before, reserved_after)
        SELECT variant, sku, previous_stock, next_stock, previous_reserved, next_reserved
        FROM product_variants WHERE id = variant;
    END IF;
    RETURN NULL;
END
$$
"""
MOVEMENT_TRIGGER = """
CREATE TRIGGER inventory_movement AFTER INSERT OR UPDATE OR DELETE ON inventory
FOR EACH ROW EXECUTE FUNCTION cyclego_log_inventory()
"""


def upgrade():
    op.create_table("customer_groups", sa.Column("id", sa.Integer(), primary_key=True),
                    sa.Column("name", sa.String(120), nullable=False, unique=True))
    op.add_column("users", sa.Column("group_id", sa.Integer(), sa.ForeignKey("customer_groups.id", ondelete="SET NULL")))
    op.add_column("categories", sa.Column("attributes", sa.JSON(), nullable=False, server_default="{}"))
    op.create_table("admin_notes", sa.Column("id", sa.Integer(), primary_key=True),
                    sa.Column("order_id", sa.Integer(), sa.ForeignKey("orders.id"), index=True),
                    sa.Column("customer_id", sa.Integer(), sa.ForeignKey("users.id"), index=True),
                    sa.Column("admin_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
                    sa.Column("body", sa.String(), nullable=False),
                    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
                    sa.CheckConstraint("(order_id IS NULL) <> (customer_id IS NULL)"))
    op.create_table("inventory_movements", sa.Column("id", sa.Integer(), primary_key=True),
                    sa.Column("variant_id", sa.Integer(), nullable=False, index=True),
                    sa.Column("sku", sa.String(), nullable=False),
                    *(sa.Column(n, sa.Integer(), nullable=False) for n in
                      ("on_hand_before", "on_hand_after", "reserved_before", "reserved_after")),
                    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.execute(MOVEMENT_FUNCTION)
    op.execute(MOVEMENT_TRIGGER)


def downgrade():
    op.execute("DROP TRIGGER inventory_movement ON inventory")
    op.execute("DROP FUNCTION cyclego_log_inventory()")
    op.drop_table("inventory_movements")
    op.drop_table("admin_notes")
    op.drop_column("categories", "attributes")
    op.drop_column("users", "group_id")
    op.drop_table("customer_groups")
