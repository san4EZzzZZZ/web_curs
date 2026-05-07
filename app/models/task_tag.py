from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class TaskTag(Base):
    __tablename__ = "task_tags"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_task_tags_user_id_name"),)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(64), nullable=False)

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    owner: Mapped["User"] = relationship(back_populates="task_tags")

    task_links: Mapped[list["TaskTagLink"]] = relationship(
        back_populates="tag",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class TaskTagLink(Base):
    __tablename__ = "task_tag_links"
    __table_args__ = (UniqueConstraint("task_id", "tag_id", name="uq_task_tag_links_task_id_tag_id"),)

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    tag_id: Mapped[int] = mapped_column(ForeignKey("task_tags.id", ondelete="CASCADE"), nullable=False, index=True)

    tag: Mapped["TaskTag"] = relationship(back_populates="task_links")
    task: Mapped["Task"] = relationship(back_populates="tag_links")

