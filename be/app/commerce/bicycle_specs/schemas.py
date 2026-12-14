from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class BicycleSpecsInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    wheel_size_inches: Decimal | None
    frame_material: str | None
    brake_type: str | None
    gear_count: int | None
