from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db_session
from app.models.user import User
from app.schemas.board import (
    BoardCardCreate,
    BoardCardRead,
    BoardCardUpdate,
    BoardColumnCreate,
    BoardColumnRead,
    BoardColumnUpdate,
    BoardCreate,
    BoardRead,
    BoardUpdate,
)
from app.services.board_service import BoardService

router = APIRouter(prefix="/boards", tags=["Boards"])


@router.get("", response_model=list[BoardRead])
async def list_boards(
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> list[BoardRead]:
    service = BoardService(session)
    boards = await service.list_boards(user_id=current_user.id)
    return [BoardRead.model_validate(board) for board in boards]


@router.post("", response_model=BoardRead, status_code=status.HTTP_201_CREATED)
async def create_board(
    payload: BoardCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardRead:
    service = BoardService(session)
    board = await service.create_board(payload=payload, user_id=current_user.id)
    return BoardRead.model_validate(board)


@router.get("/{board_id}", response_model=BoardRead)
async def get_board(
    board_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardRead:
    service = BoardService(session)
    board = await service.get_board(board_id=board_id, user_id=current_user.id)
    return BoardRead.model_validate(board)


@router.patch("/{board_id}", response_model=BoardRead)
async def update_board(
    board_id: int,
    payload: BoardUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardRead:
    service = BoardService(session)
    board = await service.update_board(board_id=board_id, payload=payload, user_id=current_user.id)
    return BoardRead.model_validate(board)


@router.delete("/{board_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_board(
    board_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = BoardService(session)
    await service.delete_board(board_id=board_id, user_id=current_user.id)


@router.post("/{board_id}/columns", response_model=BoardColumnRead, status_code=status.HTTP_201_CREATED)
async def create_column(
    board_id: int,
    payload: BoardColumnCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardColumnRead:
    service = BoardService(session)
    column = await service.create_column(board_id=board_id, payload=payload, user_id=current_user.id)
    return BoardColumnRead.model_validate(column)


@router.patch("/columns/{column_id}", response_model=BoardColumnRead)
async def update_column(
    column_id: int,
    payload: BoardColumnUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardColumnRead:
    service = BoardService(session)
    column = await service.update_column(column_id=column_id, payload=payload, user_id=current_user.id)
    return BoardColumnRead.model_validate(column)


@router.delete("/columns/{column_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_column(
    column_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = BoardService(session)
    await service.delete_column(column_id=column_id, user_id=current_user.id)


@router.post("/columns/{column_id}/cards", response_model=BoardCardRead, status_code=status.HTTP_201_CREATED)
async def create_card(
    column_id: int,
    payload: BoardCardCreate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardCardRead:
    service = BoardService(session)
    card = await service.create_card(column_id=column_id, payload=payload, user_id=current_user.id)
    return BoardCardRead.model_validate(card)


@router.patch("/cards/{card_id}", response_model=BoardCardRead)
async def update_card(
    card_id: int,
    payload: BoardCardUpdate,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> BoardCardRead:
    service = BoardService(session)
    card = await service.update_card(card_id=card_id, payload=payload, user_id=current_user.id)
    return BoardCardRead.model_validate(card)


@router.delete("/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_card(
    card_id: int,
    session: AsyncSession = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
) -> None:
    service = BoardService(session)
    await service.delete_card(card_id=card_id, user_id=current_user.id)

