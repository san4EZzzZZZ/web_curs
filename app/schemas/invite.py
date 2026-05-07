from pydantic import BaseModel, EmailStr, Field


class InviteResolveResponse(BaseModel):
    email: EmailStr
    full_name: str


class InviteRegisterRequest(BaseModel):
    token: str = Field(min_length=16, max_length=512)
    password: str = Field(min_length=8, max_length=128)
    marketing_consent: bool = False

