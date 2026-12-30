"""Chỉ mục BGE-M3 song song và cấu hình AI."""
from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import VECTOR

revision = "c808ac001024"
down_revision = "b521ca7ce110"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "rag_bge_chunks",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("document_id", sa.Integer, sa.ForeignKey("rag_documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("chunk_index", sa.Integer, nullable=False),
        sa.Column("content", sa.String, nullable=False),
        sa.Column("topic", sa.String, nullable=False),
        sa.Column("source_hash", sa.String(64), nullable=False),
        sa.Column("embedding", VECTOR(1024), nullable=False),
        sa.UniqueConstraint("version", "document_id", "chunk_index"),
    )
    op.create_table(
        "rag_state",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("active", sa.Integer, nullable=False),
        sa.Column("previous", sa.Integer),
        sa.Column("candidate", sa.Integer),
        sa.Column("sequence", sa.Integer, nullable=False),
        sa.Column("mode", sa.String, nullable=False),
        sa.Column("chat_model", sa.String, nullable=False),
        sa.Column("analysis_model", sa.String, nullable=False),
    )
    op.execute("""INSERT INTO rag_state (id, active, sequence, mode, chat_model, analysis_model)
        SELECT 1, CASE WHEN EXISTS (SELECT 1 FROM rag_documents) THEN 0 ELSE 1 END, 1,
        'balanced', '@cf/mistralai/mistral-small-3.1-24b-instruct',
        '@cf/meta/llama-3.3-70b-instruct-fp8-fast'""")
    op.create_table(
        "rag_events",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("action", sa.String, nullable=False),
        sa.Column("topic", sa.String, nullable=False),
        sa.Column("chunks", sa.Integer, nullable=False),
        sa.Column("skus", sa.Integer, nullable=False),
        sa.Column("provider_calls", sa.Integer, nullable=False),
        sa.Column("cache_hit", sa.Boolean, nullable=False),
        sa.Column("elapsed_ms", sa.Integer, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade():
    op.drop_table("rag_events")
    op.drop_table("rag_state")
    op.drop_table("rag_bge_chunks")
