"""Add the CycleGo shop schema and per-method accounts."""

import sqlalchemy as sa
import sqlmodel
from alembic import op

revision = "f4a2c6e81b30"
down_revision = "73933256bf0f"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (
                SELECT lower(btrim(email)) FROM users
                GROUP BY lower(btrim(email)) HAVING count(*) > 1
            ) THEN
                RAISE EXCEPTION 'Resolve duplicate normalized local emails before upgrading CycleGo users';
            END IF;
        END $$;
    """)
    op.drop_index("ix_users_email", table_name="users")
    op.alter_column("users", "email", existing_type=sa.String(255), nullable=True)
    op.alter_column("users", "password", existing_type=sa.String(), new_column_name="password_hash")
    op.alter_column("users", "password_hash", existing_type=sa.String(), nullable=True)
    op.alter_column("users", "phone_number", existing_type=sa.String(), new_column_name="phone")
    op.alter_column("users", "phone", existing_type=sa.String(), nullable=True)
    op.add_column(
        "users", sa.Column("auth_provider", sa.String(), nullable=False, server_default="local")
    )
    op.add_column("users", sa.Column("provider_subject", sa.String(), nullable=True))
    op.add_column("users", sa.Column("full_name", sa.String(), nullable=True))
    op.add_column(
        "users", sa.Column("role", sa.String(), nullable=False, server_default="customer")
    )
    op.create_check_constraint(
        "ck_users_auth_credentials",
        "users",
        "(auth_provider = 'local' AND email IS NOT NULL AND btrim(email) <> '' "
        "AND password_hash IS NOT NULL AND provider_subject IS NULL) OR "
        "(auth_provider IN ('google', 'facebook') AND provider_subject IS NOT NULL "
        "AND btrim(provider_subject) <> '' AND password_hash IS NULL)",
    )
    op.create_check_constraint("ck_users_role", "users", "role IN ('customer', 'admin')")
    op.create_unique_constraint(
        "uq_users_provider_subject", "users", ["auth_provider", "provider_subject"]
    )
    op.create_index(
        "uq_users_local_email",
        "users",
        [sa.text("lower(btrim(email))")],
        unique=True,
        postgresql_where=sa.text("auth_provider = 'local'"),
    )

    op.create_table(
        "brands",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("slug", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("logo_url", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug"),
    )
    op.create_table(
        "categories",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("slug", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug"),
    )
    op.create_table(
        "vip_tiers",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("min_completed_spend_minor", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("min_completed_spend_minor >= 0", name="ck_vip_tiers_threshold"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code"),
        sa.UniqueConstraint("min_completed_spend_minor"),
    )
    op.create_table(
        "carts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "status", sqlmodel.sql.sqltypes.AutoString(), server_default="active", nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_carts_user_id"), "carts", ["user_id"], unique=False)
    op.create_index(
        "uq_carts_active_user",
        "carts",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("status = 'active'"),
    )
    op.create_table(
        "orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("order_code", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("checkout_key", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("checkout_fingerprint", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("status", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("recipient_name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("recipient_phone", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("shipping_address_text", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("currency", sqlmodel.sql.sqltypes.AutoString(length=3), nullable=False),
        sa.Column("subtotal_minor", sa.BigInteger(), nullable=False),
        sa.Column("discount_minor", sa.BigInteger(), nullable=False),
        sa.Column("shipping_fee_minor", sa.BigInteger(), nullable=False),
        sa.Column("total_minor", sa.BigInteger(), nullable=False),
        sa.CheckConstraint(
            "subtotal_minor >= 0 AND discount_minor BETWEEN 0 AND subtotal_minor AND shipping_fee_minor >= 0 AND total_minor = subtotal_minor - discount_minor + shipping_fee_minor",
            name="ck_orders_totals",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_code"),
        sa.UniqueConstraint("user_id", "checkout_key", name="uq_orders_checkout_key"),
    )
    op.create_table(
        "products",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("category_id", sa.Integer(), nullable=False),
        sa.Column("brand_id", sa.Integer(), nullable=True),
        sa.Column("name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("slug", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("product_type", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.CheckConstraint("product_type IN ('bicycle', 'accessory')", name="ck_products_type"),
        sa.ForeignKeyConstraint(
            ["brand_id"],
            ["brands.id"],
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["categories.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("id", "product_type", name="uq_products_id_type"),
        sa.UniqueConstraint("slug"),
    )
    op.create_index(op.f("ix_products_brand_id"), "products", ["brand_id"], unique=False)
    op.create_index(op.f("ix_products_category_id"), "products", ["category_id"], unique=False)
    op.create_table(
        "promotions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("vip_tier_id", sa.Integer(), nullable=True),
        sa.Column("name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("kind", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("discount_type", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("discount_value", sa.BigInteger(), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.CheckConstraint(
            "(discount_type = 'fixed' AND discount_value > 0) OR (discount_type = 'percent' AND discount_value BETWEEN 1 AND 10000)",
            name="ck_promotions_discount",
        ),
        sa.CheckConstraint(
            "(kind = 'vip') = (vip_tier_id IS NOT NULL)", name="ck_promotions_vip_tier"
        ),
        sa.CheckConstraint("kind IN ('sale', 'combo', 'vip')", name="ck_promotions_kind"),
        sa.CheckConstraint("ends_at > starts_at", name="ck_promotions_dates"),
        sa.ForeignKeyConstraint(
            ["vip_tier_id"],
            ["vip_tiers.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "user_addresses",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("recipient_name", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("recipient_phone", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("address_text", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("is_default", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_user_addresses_user_id"), "user_addresses", ["user_id"], unique=False)
    op.create_index(
        "uq_user_addresses_default",
        "user_addresses",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("is_default"),
    )
    op.create_table(
        "bicycle_specs",
        sa.Column("product_id", sa.Integer(), nullable=False),
        sa.Column(
            "product_type",
            sqlmodel.sql.sqltypes.AutoString(),
            server_default="bicycle",
            nullable=False,
        ),
        sa.Column("wheel_size_inches", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("frame_material", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("brake_type", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("gear_count", sa.Integer(), nullable=True),
        sa.CheckConstraint("product_type = 'bicycle'", name="ck_bicycle_specs_type"),
        sa.CheckConstraint("gear_count > 0", name="ck_bicycle_specs_gear_count"),
        sa.CheckConstraint("wheel_size_inches > 0", name="ck_bicycle_specs_wheel_size"),
        sa.ForeignKeyConstraint(
            ["product_id", "product_type"],
            ["products.id", "products.product_type"],
        ),
        sa.PrimaryKeyConstraint("product_id"),
    )
    op.create_table(
        "order_discounts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("promotion_id", sa.Integer(), nullable=False),
        sa.Column("promotion_name_at_purchase", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("promotion_kind_at_purchase", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("amount_minor", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("amount_minor > 0", name="ck_order_discounts_amount"),
        sa.ForeignKeyConstraint(
            ["order_id"],
            ["orders.id"],
        ),
        sa.ForeignKeyConstraint(
            ["promotion_id"],
            ["promotions.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_order_discounts_order_id"), "order_discounts", ["order_id"], unique=False
    )
    op.create_table(
        "payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("method", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("external_session_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("external_transaction_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("status", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("amount_minor", sa.BigInteger(), nullable=False),
        sa.Column("currency", sqlmodel.sql.sqltypes.AutoString(length=3), nullable=False),
        sa.CheckConstraint("amount_minor >= 0", name="ck_payments_amount"),
        sa.ForeignKeyConstraint(
            ["order_id"],
            ["orders.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("id", "method", name="uq_payments_id_method"),
        sa.UniqueConstraint("method", "external_session_id", name="uq_payments_session"),
        sa.UniqueConstraint("method", "external_transaction_id", name="uq_payments_transaction"),
    )
    op.create_index(op.f("ix_payments_order_id"), "payments", ["order_id"], unique=False)
    op.create_index(
        "uq_payments_successful_order",
        "payments",
        ["order_id"],
        unique=True,
        postgresql_where=sa.text("status = 'succeeded'"),
    )
    op.create_table(
        "product_variants",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=False),
        sa.Column("sku", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("size", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("color", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("unit_price_minor", sa.BigInteger(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.CheckConstraint("btrim(color) <> ''", name="ck_product_variants_color"),
        sa.CheckConstraint("btrim(size) <> ''", name="ck_product_variants_size"),
        sa.CheckConstraint("unit_price_minor >= 0", name="ck_product_variants_price"),
        sa.ForeignKeyConstraint(
            ["product_id"],
            ["products.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("id", "product_id", name="uq_product_variants_id_product"),
        sa.UniqueConstraint("sku"),
    )
    op.create_index(
        "uq_product_variants_options",
        "product_variants",
        [
            "product_id",
            sa.literal_column("lower(btrim(size))"),
            sa.literal_column("lower(btrim(color))"),
        ],
        unique=True,
        postgresql_nulls_not_distinct=True,
    )
    op.create_table(
        "promotion_products",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("promotion_id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=False),
        sa.Column("min_quantity", sa.Integer(), nullable=False),
        sa.CheckConstraint("min_quantity > 0", name="ck_promotion_products_quantity"),
        sa.ForeignKeyConstraint(
            ["product_id"],
            ["products.id"],
        ),
        sa.ForeignKeyConstraint(["promotion_id"], ["promotions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("promotion_id", "product_id", name="uq_promotion_products_product"),
    )
    op.create_index(
        op.f("ix_promotion_products_product_id"), "promotion_products", ["product_id"], unique=False
    )
    op.create_table(
        "cart_items",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("cart_id", sa.Integer(), nullable=False),
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_cart_items_quantity"),
        sa.ForeignKeyConstraint(["cart_id"], ["carts.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["product_variants.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("cart_id", "variant_id", name="uq_cart_items_variant"),
    )
    op.create_table(
        "inventory",
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column("on_hand", sa.Integer(), server_default="0", nullable=False),
        sa.Column("reserved", sa.Integer(), server_default="0", nullable=False),
        sa.CheckConstraint("reserved BETWEEN 0 AND on_hand", name="ck_inventory_quantities"),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["product_variants.id"],
        ),
        sa.PrimaryKeyConstraint("variant_id"),
    )
    op.create_table(
        "order_items",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column("sku_at_purchase", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("product_name_at_purchase", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("size_at_purchase", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("color_at_purchase", sqlmodel.sql.sqltypes.AutoString(), nullable=True),
        sa.Column("unit_price_minor", sa.BigInteger(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_order_items_quantity"),
        sa.CheckConstraint("unit_price_minor >= 0", name="ck_order_items_price"),
        sa.ForeignKeyConstraint(
            ["order_id"],
            ["orders.id"],
        ),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["product_variants.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_order_items_order_id"), "order_items", ["order_id"], unique=False)
    op.create_table(
        "payment_events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("payment_id", sa.Integer(), nullable=True),
        sa.Column("method", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("external_event_id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("event_type", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("processing_status", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column(
            "received_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["payment_id", "method"],
            ["payments.id", "payments.method"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("method", "external_event_id", name="uq_payment_events_external"),
    )
    op.create_index(
        op.f("ix_payment_events_payment_id"), "payment_events", ["payment_id"], unique=False
    )
    op.create_table(
        "product_images",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=False),
        sa.Column("variant_id", sa.Integer(), nullable=True),
        sa.Column("url", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.CheckConstraint("sort_order >= 0", name="ck_product_images_sort_order"),
        sa.ForeignKeyConstraint(
            ["product_id"],
            ["products.id"],
        ),
        sa.ForeignKeyConstraint(
            ["variant_id", "product_id"],
            ["product_variants.id", "product_variants.product_id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_product_images_product_id"), "product_images", ["product_id"], unique=False
    )
    op.create_table(
        "inventory_reservations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("order_id", sa.Integer(), nullable=False),
        sa.Column("variant_id", sa.Integer(), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_inventory_reservations_quantity"),
        sa.ForeignKeyConstraint(
            ["order_id"],
            ["orders.id"],
        ),
        sa.ForeignKeyConstraint(
            ["variant_id"],
            ["inventory.variant_id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("order_id", "variant_id", name="uq_inventory_reservations_variant"),
    )
    op.create_index(
        op.f("ix_inventory_reservations_expires_at"),
        "inventory_reservations",
        ["expires_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_inventory_reservations_variant_id"),
        "inventory_reservations",
        ["variant_id"],
        unique=False,
    )


def downgrade():
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM users
                WHERE auth_provider <> 'local' OR phone IS NULL
            ) THEN
                RAISE EXCEPTION 'The legacy user schema requires local accounts with a phone number';
            END IF;
        END $$;
    """)
    op.drop_table("inventory_reservations")
    op.drop_table("product_images")
    op.drop_table("payment_events")
    op.drop_table("order_items")
    op.drop_table("inventory")
    op.drop_table("cart_items")
    op.drop_table("promotion_products")
    op.drop_table("product_variants")
    op.drop_table("payments")
    op.drop_table("order_discounts")
    op.drop_table("bicycle_specs")
    op.drop_table("user_addresses")
    op.drop_table("promotions")
    op.drop_table("products")
    op.drop_table("orders")
    op.drop_table("carts")
    op.drop_table("vip_tiers")
    op.drop_table("categories")
    op.drop_table("brands")
    op.drop_index("uq_users_local_email", table_name="users")
    op.drop_constraint("uq_users_provider_subject", "users", type_="unique")
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.drop_constraint("ck_users_auth_credentials", "users", type_="check")
    op.drop_column("users", "role")
    op.drop_column("users", "full_name")
    op.drop_column("users", "provider_subject")
    op.drop_column("users", "auth_provider")
    op.alter_column("users", "phone", existing_type=sa.String(), nullable=False)
    op.alter_column("users", "phone", existing_type=sa.String(), new_column_name="phone_number")
    op.alter_column("users", "password_hash", existing_type=sa.String(), nullable=False)
    op.alter_column("users", "password_hash", existing_type=sa.String(), new_column_name="password")
    op.alter_column("users", "email", existing_type=sa.String(255), nullable=False)
    op.create_index("ix_users_email", "users", ["email"], unique=True)
