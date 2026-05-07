from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class BoardColumn(Base):
    __tablename__ = "board_columns"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    board_id: Mapped[int] = mapped_column(ForeignKey("boards.id", ondelete="CASCADE"), nullable=False)
    board: Mapped["Board"] = relationship(back_populates="columns")

    cards: Mapped[list["BoardCard"]] = relationship(
        back_populates="column",
        cascade="all, delete-orphan",
        order_by="BoardCard.position",
        lazy="selectin",
    )
