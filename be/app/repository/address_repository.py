from sqlalchemy import select

from app.core.exceptions_handler import NotFoundError, ValidationError
from app.model.user import User
from app.model.user_address import UserAddress
from app.schema.profile_schema import AddressResponse


class AddressRepository:
    def __init__(self, session_factory):
        self.session_factory = session_factory

    def list_for_user(self, user_id: int):
        with self.session_factory() as session:
            rows = session.scalars(select(UserAddress).where(UserAddress.user_id == user_id)
                .order_by(UserAddress.is_default.desc(), UserAddress.id)).all()
            return [AddressResponse.model_validate(row) for row in rows]

    def save(self, user_id: int, data: dict, address_id: int | None = None):
        with self.session_factory() as session:
            # Serialize all address mutations per user, including the first insert.
            session.execute(select(User.id).where(User.id == user_id).with_for_update()).one()
            rows = list(session.scalars(select(UserAddress).where(UserAddress.user_id == user_id)
                .order_by(UserAddress.id)).all())
            if address_id is None:
                row = UserAddress(user_id=user_id, **data)
                if not rows:
                    row.is_default = True
            else:
                row = next((item for item in rows if item.id == address_id), None)
                if row is None:
                    raise NotFoundError("Address not found")
                if row.is_default and data.get("is_default") is False:
                    raise ValidationError("Choose another default address first")
                for key, value in data.items():
                    setattr(row, key, value)
            if row.is_default:
                for other in rows:
                    if other.id != row.id:
                        other.is_default = False
                # Release the unique default slot before assigning the new one.
                with session.no_autoflush:
                    for other in rows:
                        if other is not row:
                            session.add(other)
                    if rows:
                        session.flush([other for other in rows if other is not row])
            session.add(row)
            session.commit()
            session.refresh(row)
            return AddressResponse.model_validate(row)

    def delete(self, user_id: int, address_id: int):
        with self.session_factory() as session:
            session.execute(select(User.id).where(User.id == user_id).with_for_update()).one()
            row = session.scalar(select(UserAddress).where(
                UserAddress.id == address_id, UserAddress.user_id == user_id))
            if row is None:
                raise NotFoundError("Address not found")
            was_default = row.is_default
            session.delete(row)
            session.flush()
            if was_default:
                replacement = session.scalar(select(UserAddress).where(UserAddress.user_id == user_id)
                    .order_by(UserAddress.id).limit(1))
                if replacement:
                    replacement.is_default = True
                    session.add(replacement)
            session.commit()
