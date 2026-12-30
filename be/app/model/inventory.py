from sqlalchemy import CheckConstraint
from sqlmodel import Field, SQLModel


class Inventory(SQLModel, table=True):
    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint("reserved BETWEEN 0 AND on_hand", name="ck_inventory_quantities"),
    )

    variant_id: int = Field(primary_key=True, foreign_key="product_variants.id")
    on_hand: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
    reserved: int = Field(default=0, sa_column_kwargs={"server_default": "0"})


# Register the same stock ledger for metadata-created test schemas and Alembic databases.
from sqlalchemy import DDL, event
from app.model.admin_commerce import InventoryMovement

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
event.listen(Inventory.__table__, "after_create", DDL(MOVEMENT_FUNCTION).execute_if(dialect="postgresql"))
event.listen(Inventory.__table__, "after_create", DDL(MOVEMENT_TRIGGER).execute_if(dialect="postgresql"))
