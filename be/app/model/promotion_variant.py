from sqlmodel import Field, SQLModel


class PromotionVariant(SQLModel, table=True):
    __tablename__ = "promotion_variants"
    promotion_id: int = Field(primary_key=True, foreign_key="promotions.id", ondelete="CASCADE")
    variant_id: int = Field(primary_key=True, foreign_key="product_variants.id")
