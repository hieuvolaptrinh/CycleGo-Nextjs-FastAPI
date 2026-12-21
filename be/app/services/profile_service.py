from app.schema.profile_schema import AddressCreate, AddressUpdate, ProfileUpdate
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

    def list_addresses(self, user_id: int):
        return self.addresses.list_for_user(user_id)

    def create_address(self, user_id: int, payload: AddressCreate):
        return self.addresses.save(user_id, payload.model_dump())

    def update_address(self, user_id: int, address_id: int, payload: AddressUpdate):
        return self.addresses.save(user_id, payload.model_dump(exclude_unset=True), address_id)

    def delete_address(self, user_id: int, address_id: int):
        self.addresses.delete(user_id, address_id)
