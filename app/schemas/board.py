from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class BoardCardBase(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    position: int = 0


class BoardCardCreate(BoardCardBase):
    pass


class BoardCardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    position: int | None = None
    column_id: int | None = None


class BoardCardRead(BoardCardBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    column_id: int


class BoardColumnBase(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    position: int = 0


class BoardColumnCreate(BoardColumnBase):
    pass


class BoardColumnUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    position: int | None = None


class BoardColumnRead(BoardColumnBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    cards: list[BoardCardRead] = []


class BoardBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class BoardCreate(BoardBase):
    with_default_columns: bool = True


class BoardUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)


class BoardRead(BoardBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    columns: list[BoardColumnRead] = []

