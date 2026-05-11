from pydantic import BaseModel, ConfigDict, Field


class LabelPresetBase(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    color: str = Field(min_length=1, max_length=32)


class LabelPresetCreate(LabelPresetBase):
    pass


class LabelPresetUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=64)
    color: str | None = Field(default=None, min_length=1, max_length=32)


class LabelPresetRead(LabelPresetBase):
    model_config = ConfigDict(from_attributes=True)
    id: int


class ColorPresetBase(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    color: str = Field(min_length=1, max_length=32)


class ColorPresetCreate(ColorPresetBase):
    pass


class ColorPresetUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=64)
    color: str | None = Field(default=None, min_length=1, max_length=32)


class ColorPresetRead(ColorPresetBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
