"""Exercise catalog contracts through their public HTTP entry points."""

import pytest
from sqlalchemy import create_engine, select, func

from app.core.config import configs
from app.main import db
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.seed_shop import seed_catalog


@pytest.fixture
def catalog(client):
    engine = create_engine(configs.DATABASE_URI)
    try:
        with engine.begin() as connection:
            seed_catalog(connection)
    finally:
        engine.dispose()
    return client


def products(client, **params):
    response = client.get('/api/v1/products', params=params)
    assert response.status_code == 200
    return response.json()['data']


@pytest.mark.parametrize('price', [4_500_000, 4_600_000])
def test_price_bounds_are_inclusive(catalog, price):
    result = products(catalog, min_price=price, max_price=price)
    assert result['total'] == 1
    assert result['items'][0]['min_price_minor'] == price
    assert result['items'][0]['max_price_minor'] == price


def test_stock_and_price_match_the_same_variant(catalog):
    filters = {'min_price': 4_550_000, 'max_price': 4_650_000}
    item = products(catalog, **filters)['items'][0]
    assert item['in_stock'] is True
    assert item['matching_in_stock'] is False
    assert products(catalog, **filters, in_stock=True)['items'] == []


def test_search_category_and_pagination(catalog):
    assert products(catalog, q='Trail')['total'] == 2
    assert products(catalog, q='no-such-product')['total'] == 0
    assert products(catalog, category='demo-mtb')['total'] == 1
    assert products(catalog, product_type='accessory')['total'] == 1
    first = products(catalog, page_size=1, page=1)
    last = products(catalog, page_size=1, page=2)
    assert first['total'] == last['total'] == 2
    assert first['items'][0]['id'] != last['items'][0]['id']
    assert products(catalog, page_size=1, page=3)['items'] == []


def test_sold_out_products_come_last_across_pages(catalog):
    newest_first = [item['slug'] for item in products(catalog)['items']]
    assert newest_first == ['demo-trail-helmet', 'demo-trail-x1']
    with db.session() as session:
        variant_id = session.scalar(
            select(ProductVariant.id).where(ProductVariant.sku == 'DEMO-HELMET')
        )
        stock = session.get(Inventory, variant_id)
        stock.on_hand = stock.reserved
        session.commit()
    items = products(catalog)['items']
    assert [(item['slug'], item['in_stock']) for item in items] == [
        ('demo-trail-x1', True), ('demo-trail-helmet', False),
    ]
    paged = [products(catalog, page_size=1, page=page)['items'][0]['slug'] for page in (1, 2)]
    assert paged == ['demo-trail-x1', 'demo-trail-helmet']


@pytest.mark.parametrize('params', [
    {'page': 0}, {'page_size': 101}, {'min_price': -1},
    {'min_price': 20, 'max_price': 10}, {'product_type': 'invalid'},
])
def test_invalid_filters_return_validation_errors(catalog, params):
    response = catalog.get('/api/v1/products', params=params)
    assert response.status_code == 422
    assert response.json()['errors']


def test_detail_selection_and_foreign_variant(catalog):
    detail = catalog.get('/api/v1/products/demo-trail-x1').json()['data']
    variants = {variant['sku']: variant for variant in detail['variants']}
    available = variants['DEMO-X1-M-BLK']
    sold_out = variants['DEMO-X1-L-RED']
    assert detail['selected_variant_id'] == available['id']
    assert available['available_quantity'] == 1
    assert sold_out['available_quantity'] == 0
    response = catalog.get('/api/v1/products/demo-trail-x1', params={'variant_id': sold_out['id']})
    assert response.status_code == 200
    assert response.json()['data']['selected_variant_id'] == sold_out['id']
    helmet = catalog.get('/api/v1/products/demo-trail-helmet').json()['data']
    response = catalog.get('/api/v1/products/demo-trail-x1', params={'variant_id': helmet['selected_variant_id']})
    assert response.status_code == 404
    assert catalog.get('/api/v1/products/no-such-product').status_code == 404


def test_hidden_variant_and_missing_inventory(catalog):
    with db.session() as session:
        variant = session.scalar(select(ProductVariant).where(ProductVariant.sku == 'DEMO-X1-M-BLK'))
        variant_id = variant.id
        variant.is_active = False
        other = session.scalar(select(ProductVariant).where(ProductVariant.sku == 'DEMO-X1-L-RED'))
        session.delete(session.get(Inventory, other.id))
        session.commit()
    assert catalog.get('/api/v1/products/demo-trail-x1', params={'variant_id': variant_id}).status_code == 404
    detail = catalog.get('/api/v1/products/demo-trail-x1').json()['data']
    assert len(detail['variants']) == 1
    assert detail['variants'][0]['available_quantity'] == 0
    assert products(catalog, product_type='bicycle', in_stock=True)['items'] == []


def test_seed_catalog_can_be_repeated(catalog):
    engine = create_engine(configs.DATABASE_URI)
    try:
        with engine.begin() as connection:
            seed_catalog(connection)
        with db.session() as session:
            assert session.scalar(select(func.count()).select_from(Product)) == 2
            assert session.scalar(select(func.count()).select_from(ProductVariant)) == 3
            variant_id = session.scalar(
                select(ProductVariant.id).where(ProductVariant.sku == 'DEMO-X1-M-BLK')
            )
            stock = session.get(Inventory, variant_id)
            stock.on_hand = 5
            session.commit()
        with engine.begin() as connection:
            seed_catalog(connection)
        detail = catalog.get('/api/v1/products/demo-trail-x1').json()['data']
        assert next(v for v in detail['variants'] if v['sku'] == 'DEMO-X1-M-BLK')['available_quantity'] == 5
    finally:
        engine.dispose()


def test_variant_images_fall_back_to_product_images(catalog):
    with db.session() as session:
        variant = session.scalar(
            select(ProductVariant).where(ProductVariant.sku == 'DEMO-X1-M-BLK')
        )
        session.add_all([
            ProductImage(product_id=variant.product_id, url='https://example.test/bike.jpg'),
            ProductImage(product_id=variant.product_id, variant_id=variant.id,
                         url='https://example.test/black.jpg'),
        ])
        session.commit()
    detail = catalog.get('/api/v1/products/demo-trail-x1').json()['data']
    variants = {variant['sku']: variant for variant in detail['variants']}
    assert detail['image_urls'] == ['https://example.test/bike.jpg']
    assert variants['DEMO-X1-M-BLK']['image_urls'] == ['https://example.test/black.jpg']
    assert variants['DEMO-X1-L-RED']['image_urls'] == ['https://example.test/bike.jpg']


def test_inactive_product_is_hidden_from_list_and_detail(catalog):
    with db.session() as session:
        product = session.scalar(select(Product).where(Product.slug == 'demo-trail-x1'))
        product.is_active = False
        session.commit()
    assert products(catalog, category='demo-mtb')['items'] == []
    assert catalog.get('/api/v1/products/demo-trail-x1').status_code == 404
