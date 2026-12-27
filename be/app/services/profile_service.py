from app.core.exceptions_handler import AppError
from app.core.security import get_password_hash, verify_password
from app.model.user import User
from app.schema.profile_schema import AddressCreate, AddressUpdate, PasswordChange, ProfileUpdate
from app.services.auth_service import to_user_response


class ProfileService:
    def __init__(self, user_repository, address_repository, email_code_service):
        self.users = user_repository
        self.addresses = address_repository
        self.email_codes = email_code_service

    def update_profile(self, user_id: int, payload: ProfileUpdate):
        data = payload.model_dump(exclude_unset=True)
        if "email" in data:
            email = str(data.pop("email")).strip().lower()
            current = self.users.read_by_id(user_id)
            if email != (current.email or "").strip().lower():
                user, delivery = self.email_codes.request_email_change(user_id, email, data)
                return {**to_user_response(user), "email_verification": delivery}
        return to_user_response(self.users.update_profile(user_id, data))

    def change_password(self, user: User, session_id: str, payload: PasswordChange) -> None:
        if user.auth_provider != "local" or user.password is None:
            raise AppError(400, "PASSWORD_NOT_AVAILABLE", "This account signs in with a social provider")
        if not verify_password(payload.current_password, user.password):
            raise AppError(400, "INCORRECT_CURRENT_PASSWORD", "Incorrect current password")
        self.users.change_password(
            user.id, session_id, user.password, get_password_hash(payload.new_password)
        )

    def list_addresses(self, user_id: int):
        return self.addresses.list_for_user(user_id)

    def create_address(self, user_id: int, payload: AddressCreate):
        return self.addresses.save(user_id, payload.model_dump())

    def update_address(self, user_id: int, address_id: int, payload: AddressUpdate):
        return self.addresses.save(user_id, payload.model_dump(exclude_unset=True), address_id)

    def delete_address(self, user_id: int, address_id: int):
        self.addresses.delete(user_id, address_id)
