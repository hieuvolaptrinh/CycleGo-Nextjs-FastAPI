"""Thuộc tính động và phiên bản sản phẩm."""
import hashlib
import json
import unicodedata

from alembic import op
import sqlalchemy as sa

revision = "ce0100000001"
down_revision = "b521ca7ce110"
branch_labels = None
depends_on = None


def upgrade():
    for column in ("description", "short_description"):
        op.add_column("products", sa.Column(column, sa.String(), nullable=False, server_default=""))
    op.add_column("products", sa.Column("version", sa.Integer(), nullable=False, server_default="1"))
    op.add_column("product_variants", sa.Column("options", sa.JSON(), nullable=False, server_default="{}"))
    op.add_column("product_variants", sa.Column("color_hex", sa.String()))
    op.add_column("product_variants", sa.Column("option_signature", sa.String(64)))
    op.add_column("order_items", sa.Column("options_at_purchase", sa.JSON(), nullable=False, server_default="{}"))
    op.add_column("order_items", sa.Column("color_hex_at_purchase", sa.String()))
    conn = op.get_bind()
    variants = sa.table("product_variants", sa.column("id"), sa.column("size"), sa.column("color"),
                        sa.column("options", sa.JSON()), sa.column("option_signature"))
    for row in conn.execute(sa.select(variants.c.id, variants.c.size, variants.c.color)):
        options = {k: v for k, v in (("Size", row.size), ("Màu sắc", row.color)) if v is not None}
        def normalized(s):
            return unicodedata.normalize("NFC", s.strip()).casefold()
        pairs = sorted((normalized(k), normalized(v)) for k, v in options.items())
        signature = hashlib.sha256(json.dumps(pairs, ensure_ascii=False).encode()).hexdigest()
        conn.execute(variants.update().where(variants.c.id == row.id).values(
            options=options, option_signature=signature))
    op.execute("""UPDATE order_items SET options_at_purchase = json_strip_nulls(
        json_build_object('Size',size_at_purchase,'Màu sắc',color_at_purchase))""")
    op.alter_column("product_variants", "option_signature", nullable=False)
    op.drop_index("uq_product_variants_options", table_name="product_variants")
    op.create_unique_constraint("uq_product_variants_options", "product_variants", ["product_id", "option_signature"])


def downgrade():
    op.drop_constraint("uq_product_variants_options", "product_variants", type_="unique")
    op.execute("""CREATE UNIQUE INDEX uq_product_variants_options ON product_variants
        (product_id, lower(btrim(size)), lower(btrim(color))) NULLS NOT DISTINCT""")
    for table, columns in (("products", ("description", "short_description", "version")),
                           ("product_variants", ("options", "color_hex", "option_signature")),
                           ("order_items", ("options_at_purchase", "color_hex_at_purchase"))):
        for column in columns:
            op.drop_column(table, column)
