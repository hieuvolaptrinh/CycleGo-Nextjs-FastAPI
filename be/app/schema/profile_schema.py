"""Self-service account input. Ownership always comes from the login session."""
import re
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator

from app.schema.auth_schema import EmailCodeResponse, NewPassword, Password, UserResponse

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=32, pattern=r"^\+?[0-9 ().-]+$")]


def valid_phone(value: str) -> str:
    if not re.fullmatch(r"\+?[0-9 ().-]+", value) or not 8 <= sum("0" <= c <= "9" for c in value) <= 15:
        raise ValueError("Enter a valid phone number with 8 to 15 digits")
    return value


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    full_name: Name = None
    phone_number: Phone = None
    email: EmailStr = None

    @field_validator("phone_number")
    @classmethod
    def phone(cls, value):
        return valid_phone(value)

    @model_validator(mode="after")
    def nonempty(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one profile field")
        return self


class AddressCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    label: Annotated[str, Field(min_length=1, max_length=60)]
    recipient_name: Name
    recipient_phone: Phone
    address_text: Annotated[str, Field(min_length=5, max_length=180)]
    city: Annotated[str, Field(min_length=2, max_length=100)]
    postal_code: Annotated[str, Field(max_length=20)] | None = None
    is_default: bool = False

    @field_validator("recipient_phone")
    @classmethod
    def phone(cls, value):
        return valid_phone(value)


class AddressUpdate(AddressCreate):
    label: Annotated[str, Field(min_length=1, max_length=60)] = None
    recipient_name: Name = None
    recipient_phone: Phone = None
    address_text: Annotated[str, Field(min_length=5, max_length=180)] = None
    city: Annotated[str, Field(min_length=2, max_length=100)] = None
    is_default: bool = None

    @model_validator(mode="after")
    def nonempty(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one address field")
        return self


class AddressResponse(AddressCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    # Existing addresses may predate the structured city field.
    city: str



class ProfileUpdateResponse(UserResponse):
    email_verification: EmailCodeResponse | None = None


class PasswordChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    current_password: Password
    new_password: NewPassword


class PendingEmailChangeResponse(BaseModel):
    pending: EmailCodeResponse | None = None
