from app.commerce.category.repository import CategoryRepository
from app.commerce.category.schemas import CategoryInfo
from app.commerce.product.repository import ProductRepository
from app.commerce.product.schemas import CatalogFilters, ProductDetail, ProductPage


class CatalogService:
    def __init__(
        self,
        category_repository: CategoryRepository,
        product_repository: ProductRepository,
    ) -> None:
        self.category_repository = category_repository
        self.product_repository = product_repository

    def list_categories(self) -> list[CategoryInfo]:
        return self.category_repository.list_categories()

    def list_products(self, filters: CatalogFilters) -> ProductPage:
        return self.product_repository.list_products(filters)

    def get_product(self, slug: str, variant_id: int | None = None) -> ProductDetail:
        return self.product_repository.get_product(slug, variant_id)
