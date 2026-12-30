"""Backfill known BGE inputs without making provider calls."""

from alembic import op
import sqlalchemy as sa

revision = "cg25chunks01"
down_revision = "cg24merge001"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("rag_documents", sa.Column("catalog_product_id", sa.Integer(), unique=True))
    op.execute("""UPDATE rag_documents d SET catalog_product_id=p.id FROM products p
        WHERE d.source_type='catalog' AND d.title='Sản phẩm: ' || p.name || ' (' || p.slug || ')'""")
    op.add_column("rag_bge_chunks", sa.Column("chunk_hash", sa.String(64)))
    op.add_column("rag_bge_chunks", sa.Column("embedding_model", sa.String()))
    # json_build_array preserves the comma-space separators used by json.dumps.
    # A stale snapshot may have used a different title, so exclude it from reuse.
    op.execute("""
        UPDATE rag_bge_chunks c SET
            chunk_hash=encode(sha256(convert_to(d.title || chr(10) || c.content, 'UTF8')), 'hex'),
            embedding_model=CASE WHEN c.source_hash=encode(sha256(convert_to(
                CAST(json_build_array(d.title, d.source_type, d.content) AS text), 'UTF8')), 'hex')
                THEN '@cf/baai/bge-m3' ELSE 'unknown' END
        FROM rag_documents d WHERE c.document_id=d.id
    """)
    for column in ("chunk_hash", "embedding_model"):
        op.alter_column("rag_bge_chunks", column, nullable=False)
    op.create_index("ix_rag_bge_chunks_chunk_hash", "rag_bge_chunks", ["chunk_hash"])


def downgrade():
    op.drop_column("rag_bge_chunks", "chunk_hash")
    op.drop_column("rag_bge_chunks", "embedding_model")
    op.drop_column("rag_documents", "catalog_product_id")
