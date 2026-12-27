"""Log successful admin changes using identifiers only."""

from typing import Literal

from loguru import logger


def log_admin_change(
    admin_id: int,
    action: Literal["create", "update", "delete"],
    resource: Literal["category", "brand", "product", "variant", "inventory", "rag_document"],
    record_id: int,
) -> None:
    """Call after the owning transaction has committed successfully."""
    logger.bind(
        admin_id=admin_id,
        action=action,
        resource=resource,
        record_id=record_id,
    ).info(
        "Admin {admin_id} {action} {resource} {record_id}",
        admin_id=admin_id,
        action=action,
        resource=resource,
        record_id=record_id,
    )
