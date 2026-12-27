from datetime import datetime
from typing import Annotated, Literal

from fastapi import Form
from pydantic import AfterValidator, BaseModel, EmailStr, Field


def validate_password(value: str) -> str:
    if len(value.encode("utf-8")) > 72:
        raise ValueError("Password must not exceed 72 UTF-8 bytes")
    return value


Password = Annotated[str, Field(min_length=6, max_length=72), AfterValidator(validate_password)]
NewPassword = Annotated[str, Field(min_length=8, max_length=72), AfterValidator(validate_password)]


class SignIn(BaseModel):
    email: EmailStr
    password: Password
    remember_me: bool = False


class SignUp(BaseModel):
    full_name: str | None = Field(default=None, max_length=100)
    email: EmailStr
    password: Password
    phone_number: str = Field(min_length=1, max_length=30)
    address: str | None = None
    secondary_address: str | None = None
    third_address: str | None = None
    business_name: str | None = None
    company_size: int | None = Field(default=None, ge=0)
    website_url: str | None = None
    business_owner_name: str | None = None
    mobile_number: str | None = None
    region: str | None = None
    tax_number: str | None = None

    @classmethod
    def as_form(
        cls,
        email: Annotated[EmailStr, Form()],
        password: Annotated[Password, Form()],
        phone_number: Annotated[str, Form(min_length=1, max_length=30)],
        full_name: Annotated[str | None, Form(max_length=100)] = None,
        address: Annotated[str | None, Form()] = None,
        secondary_address: Annotated[str | None, Form()] = None,
        third_address: Annotated[str | None, Form()] = None,
        business_name: Annotated[str | None, Form()] = None,
        company_size: Annotated[int | None, Form(ge=0)] = None,
        website_url: Annotated[str | None, Form()] = None,
        business_owner_name: Annotated[str | None, Form()] = None,
        mobile_number: Annotated[str | None, Form()] = None,
        region: Annotated[str | None, Form()] = None,
        tax_number: Annotated[str | None, Form()] = None,
    ) -> "SignUp":
        return cls(
            full_name=full_name,
            email=email,
            password=password,
            phone_number=phone_number,
            address=address,
            secondary_address=secondary_address,
            third_address=third_address,
            business_name=business_name,
            company_size=company_size,
            website_url=website_url,
            business_owner_name=business_owner_name,
            mobile_number=mobile_number,
            region=region,
            tax_number=tax_number,
        )


class UpdateUser(BaseModel):
    email: EmailStr | None = None
    phone_number: str | None = Field(default=None, min_length=1, max_length=30)
    address: str | None = None
    secondary_address: str | None = None
    third_address: str | None = None
    business_name: str | None = None
    company_size: int | None = Field(default=None, ge=0)
    website_url: str | None = None
    business_owner_name: str | None = None
    mobile_number: str | None = None
    region: str | None = Field(default=None, max_length=100)
    tax_number: str | None = Field(default=None, max_length=100)

    @classmethod
    def as_form(
        cls,
        email: Annotated[EmailStr | None, Form()] = None,
        phone_number: Annotated[str | None, Form(min_length=1, max_length=30)] = None,
        address: Annotated[str | None, Form()] = None,
        secondary_address: Annotated[str | None, Form()] = None,
        third_address: Annotated[str | None, Form()] = None,
        business_name: Annotated[str | None, Form()] = None,
        company_size: Annotated[int | None, Form(ge=0)] = None,
        website_url: Annotated[str | None, Form()] = None,
        business_owner_name: Annotated[str | None, Form()] = None,
        mobile_number: Annotated[str | None, Form()] = None,
        region: Annotated[str | None, Form(max_length=100)] = None,
        tax_number: Annotated[str | None, Form(max_length=100)] = None,
    ) -> "UpdateUser":
        values = {
            "email": email,
            "phone_number": phone_number,
            "address": address,
            "secondary_address": secondary_address,
            "third_address": third_address,
            "business_name": business_name,
            "company_size": company_size,
            "website_url": website_url,
            "business_owner_name": business_owner_name,
            "mobile_number": mobile_number,
            "region": region,
            "tax_number": tax_number,
        }
        return cls(**{key: value for key, value in values.items() if value is not None})


class EmailCodeRequest(BaseModel):
    email: EmailStr


class EmailCodeProof(EmailCodeRequest):
    code: str = Field(pattern=r"^[0-9]{6}$")


class VerifyEmailRequest(EmailCodeProof):
    remember_me: bool = False


class ResetPasswordRequest(EmailCodeProof):
    new_password: NewPassword


class EmailCodeResponse(BaseModel):
    email: str
    expires_in: int
    resend_after: int


class PasswordResetResponse(BaseModel):
    password_reset: bool


class Payload(BaseModel):
    sid: str
    id: int
    email: str | None
    purpose: Literal["access"]


class UserResponse(BaseModel):
    id: int
    role: str
    auth_provider: str
    full_name: str | None = None
    created_at: datetime | None
    updated_at: datetime | None
    address: str | None
    secondary_address: str | None
    third_address: str | None
    email: str | None
    business_name: str | None
    company_size: int | None
    logo_img_url: str | None
    website_url: str | None
    business_owner_name: str | None
    mobile_number: str | None
    phone_number: str | None
    region: str | None
    tax_number: str | None


class SignInResponse(BaseModel):
    access_token: str
    expiration: str
    user_info: UserResponse
    session_id: str
