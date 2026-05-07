from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.board import Board
from app.models.board_card import BoardCard
from app.models.board_column import BoardColumn
from app.schemas.board import (
    BoardCardCreate,
    BoardCardUpdate,
    BoardColumnCreate,
    BoardColumnUpdate,
    BoardCreate,
    BoardUpdate,
)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class BoardService:
    DEFAULT_COLUMNS = ["Неразобранное", "Сделать", "В работе", "Готово"]

    def __init__(self, session: AsyncSession):
        self.session = session

    async def _get_column(self, *, column_id: int, user_id: int) -> BoardColumn:
        result = await self.session.execute(
            select(BoardColumn)
            .options(selectinload(BoardColumn.cards))
            .join(Board, Board.id == BoardColumn.board_id)
            .where(BoardColumn.id == column_id, Board.user_id == user_id)
        )
        column = result.scalar_one_or_none()
        if column is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Column not found")
        return column

    async def list_boards(self, *, user_id: int) -> list[Board]:
        result = await self.session.execute(
            select(Board)
            .options(selectinload(Board.columns).selectinload(BoardColumn.cards))
            .where(Board.user_id == user_id)
            .order_by(Board.id.desc())
        )
        return list(result.scalars().all())

    async def get_board(self, *, board_id: int, user_id: int) -> Board:
        result = await self.session.execute(
            select(Board)
            .options(selectinload(Board.columns).selectinload(BoardColumn.cards))
            .where(Board.id == board_id, Board.user_id == user_id)
        )
        board = result.scalar_one_or_none()
        if board is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
        return board

    async def create_board(self, *, payload: BoardCreate, user_id: int) -> Board:
        now = utcnow()
        board = Board(name=payload.name.strip(), user_id=user_id, created_at=now)
        self.session.add(board)
        await self.session.flush()

        if payload.with_default_columns:
            for idx, title in enumerate(self.DEFAULT_COLUMNS):
                self.session.add(BoardColumn(board_id=board.id, title=title, position=idx))

        await self.session.commit()
        # Re-load with relationships for response serialization.
        board = await self.get_board(board_id=board.id, user_id=user_id)
        return board

    async def update_board(self, *, board_id: int, payload: BoardUpdate, user_id: int) -> Board:
        board = await self.get_board(board_id=board_id, user_id=user_id)
        data = payload.model_dump(exclude_unset=True)
        if "name" in data and data["name"] is not None:
            board.name = data["name"].strip()
        await self.session.commit()
        await self.session.refresh(board)
        return board

    async def delete_board(self, *, board_id: int, user_id: int) -> None:
        board = await self.get_board(board_id=board_id, user_id=user_id)
        await self.session.delete(board)
        await self.session.commit()

    async def create_column(self, *, board_id: int, payload: BoardColumnCreate, user_id: int) -> BoardColumn:
        await self.get_board(board_id=board_id, user_id=user_id)
        # Append to end if not explicitly positioned
        pos = payload.position
        if pos == 0:
            res = await self.session.execute(
                select(func.coalesce(func.max(BoardColumn.position), -1)).where(BoardColumn.board_id == board_id)
            )
            pos = int(res.scalar_one()) + 1
        column = BoardColumn(board_id=board_id, title=payload.title.strip(), position=pos)
        self.session.add(column)
        await self.session.commit()
        return await self._get_column(column_id=column.id, user_id=user_id)

    async def update_column(self, *, column_id: int, payload: BoardColumnUpdate, user_id: int) -> BoardColumn:
        column = await self._get_column(column_id=column_id, user_id=user_id)

        data = payload.model_dump(exclude_unset=True)
        if "title" in data and data["title"] is not None:
            column.title = data["title"].strip()
        if "position" in data and data["position"] is not None:
            column.position = int(data["position"])

        await self.session.commit()
        return await self._get_column(column_id=column_id, user_id=user_id)

    async def delete_column(self, *, column_id: int, user_id: int) -> None:
        column = await self._get_column(column_id=column_id, user_id=user_id)
        await self.session.delete(column)
        await self.session.commit()

    async def create_card(self, *, column_id: int, payload: BoardCardCreate, user_id: int) -> BoardCard:
        # Ensure ownership via join
        result = await self.session.execute(
            select(BoardColumn).join(Board, Board.id == BoardColumn.board_id).where(
                BoardColumn.id == column_id, Board.user_id == user_id
            )
        )
        column = result.scalar_one_or_none()
        if column is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Column not found")

        res = await self.session.execute(
            select(func.coalesce(func.max(BoardCard.position), -1)).where(BoardCard.column_id == column_id)
        )
        pos = int(res.scalar_one()) + 1
        now = utcnow()
        card = BoardCard(
            column_id=column_id,
            title=payload.title.strip(),
            description=(payload.description.strip() if payload.description else None),
            position=pos if payload.position == 0 else payload.position,
            created_at=now,
            updated_at=now,
        )
        self.session.add(card)
        await self.session.commit()
        await self.session.refresh(card)
        return card

    async def update_card(self, *, card_id: int, payload: BoardCardUpdate, user_id: int) -> BoardCard:
        result = await self.session.execute(
            select(BoardCard)
            .join(BoardColumn, BoardColumn.id == BoardCard.column_id)
            .join(Board, Board.id == BoardColumn.board_id)
            .where(BoardCard.id == card_id, Board.user_id == user_id)
        )
        card = result.scalar_one_or_none()
        if card is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")

        data = payload.model_dump(exclude_unset=True)
        if "title" in data and data["title"] is not None:
            card.title = data["title"].strip()
        if "description" in data:
            card.description = data["description"].strip() if data["description"] else None
        if "position" in data and data["position"] is not None:
            card.position = int(data["position"])
        if "column_id" in data and data["column_id"] is not None:
            # Verify target column belongs to user as well
            result = await self.session.execute(
                select(BoardColumn)
                .join(Board, Board.id == BoardColumn.board_id)
                .where(BoardColumn.id == data["column_id"], Board.user_id == user_id)
            )
            target = result.scalar_one_or_none()
            if target is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target column not found")
            card.column_id = int(data["column_id"])

        card.updated_at = utcnow()
        await self.session.commit()
        await self.session.refresh(card)
        return card

    async def delete_card(self, *, card_id: int, user_id: int) -> None:
        result = await self.session.execute(
            select(BoardCard)
            .join(BoardColumn, BoardColumn.id == BoardCard.column_id)
            .join(Board, Board.id == BoardColumn.board_id)
            .where(BoardCard.id == card_id, Board.user_id == user_id)
        )
        card = result.scalar_one_or_none()
        if card is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")
        await self.session.delete(card)
        await self.session.commit()
