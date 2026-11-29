import uuid
import enum
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, ForeignKey, DateTime, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from database import Base

class UserRole(str, enum.Enum):
    CUSTOMER = "customer"
    WAREHOUSE = "warehouse"
    ADMIN = "admin"

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.CUSTOMER, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    garage = relationship("UserGarage", back_populates="owner", cascade="all, delete-orphan")

class UserGarage(Base):
    __tablename__ = "user_garage"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    brand = Column(String, nullable=False)
    model = Column(String, nullable=False)
    year = Column(Integer, nullable=False)

    owner = relationship("User", back_populates="garage")

class Part(Base):
    __tablename__ = "parts"

    id = Column(Integer, primary_key=True, index=True)
    article = Column(String, unique=True, index=True, nullable=False)
    brand = Column(String, nullable=False)
    name = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    stock = Column(Integer, default=0, nullable=False)
    compatibility = Column(String, nullable=True)

    crosses = relationship("PartCross", back_populates="part", cascade="all, delete-orphan")

class PartCross(Base):
    __tablename__ = "part_crosses"

    id = Column(Integer, primary_key=True, index=True)
    part_id = Column(Integer, ForeignKey("parts.id"), nullable=False)
    cross_article = Column(String, index=True, nullable=False)
    cross_brand = Column(String, nullable=False)

    part = relationship("Part", back_populates="crosses")