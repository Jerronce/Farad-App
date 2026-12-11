from pydantic import BaseModel, EmailStr, Field


class CheckoutRequest(BaseModel):
    plan_id: str = Field(min_length=2, max_length=40)
    customer_email: EmailStr
    customer_name: str = Field(min_length=1, max_length=120)
    redirect_url: str | None = Field(default=None, max_length=500)
    public_key_present: bool = False


class CheckoutResponse(BaseModel):
    reference: str
    payment_link: str


class SubscriptionResponse(BaseModel):
    reference: str
    status: str
    plan_id: str
    plan_name: str
    requests_remaining: int
    rate_limit_per_minute: int
    api_key: str | None = None


class KeyActionRequest(BaseModel):
    api_key: str = Field(min_length=10, max_length=200)
    confirm: bool = Field(default=True)


class KeyRotateRequest(BaseModel):
    api_key: str = Field(min_length=10, max_length=200)


class UsageResponse(BaseModel):
    requests_last_24h: int
    requests_this_month: int
    monthly_limit: int
    rate_limit_per_minute: int
    remaining: int


class KeyMetadataResponse(BaseModel):
    status: str
    plan_id: str
    plan_name: str
    customer_email: str
    created_at: str
    revoked_at: str | None = None


class KeyRotateResponse(BaseModel):
    status: str
    plan_id: str
    api_key: str
    message: str


class AIRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=8000)


class WeatherRequest(BaseModel):
    location: str = Field(min_length=1, max_length=160)


class MapsRequest(BaseModel):
    origin: str = Field(min_length=1, max_length=200)
    destination: str = Field(min_length=1, max_length=200)


class GeocodeRequest(BaseModel):
    query: str = Field(min_length=1, max_length=200)


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=300)


class VisionRequest(BaseModel):
    image_url: str = Field(min_length=8, max_length=1000)


class TextStatsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
