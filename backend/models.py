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

class OrderStatus(str, enum.Enum):
    NEW = "new"             # Новый заказ
    PACKED = "packed"       # Собран складом
    COMPLETED = "completed" # Выдан / Закрыт по документам

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.CUSTOMER, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    garage = relationship("UserGarage", back_populates="owner", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="customer")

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

class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    doc_number = Column(String, unique=True, index=True, nullable=False) # Номер накладной, напр. УПД-2026-0001
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    customer_email = Column(String, nullable=False)
    total_amount = Column(Float, nullable=False)
    status = Column(Enum(OrderStatus), default=OrderStatus.NEW, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    customer = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")

class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    part_id = Column(Integer, ForeignKey("parts.id"), nullable=False)
    article = Column(String, nullable=False)
    name = Column(String, nullable=False)
    quantity = Column(Integer, nullable=False)
    price_at_purchase = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")