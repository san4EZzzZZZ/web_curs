from __future__ import annotations

from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=True,
    )

    owner: Mapped["User"] = relationship(back_populates="projects")
    parent: Mapped["Project | None"] = relationship(
        "Project",
        remote_side=[id],
        back_populates="children",
    )
    children: Mapped[list["Project"]] = relationship(
        "Project",
        back_populates="parent",
        cascade="all, delete-orphan",
        order_by="Project.created_at",
        single_parent=True,
    )
