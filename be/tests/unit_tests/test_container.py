from app.services.auth_service import AuthService
from app.services.catalog_service import CatalogService


def test_container_builds_api_services(container):
    assert isinstance(container.auth_service(), AuthService)
    assert isinstance(container.catalog_service(), CatalogService)
