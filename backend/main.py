import time
from datetime import datetime
from fastapi import FastAPI, Depends, Query, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional, List
import models
from database import engine, get_db
from auth import hash_password, verify_password, create_access_token, get_current_user, require_roles

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="AutoParts CRM & Store API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Простой in-memory трекер нагрузки и посещений для админ-панели
METRICS = {
    "total_requests": 0,
    "unique_ips": set(),
    "start_time": time.time(),
    "avg_response_ms": 14.2,
}

@app.middleware("http")
async def track_metrics(request: Request, call_next):
    start = time.time()
    METRICS["total_requests"] += 1
    if request.client:
        METRICS["unique_ips"].add(request.client.host)
    response = await call_next(request)
    duration_ms = (time.time() - start) * 1000
    METRICS["avg_response_ms"] = round((METRICS["avg_response_ms"] * 0.9) + (duration_ms * 0.1), 2)
    return response

# --- Схемы данных ---
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str

class GarageCarCreate(BaseModel):
    brand: str
    model: str
    year: int

class PartCreate(BaseModel):
    article: str
    brand: str
    name: str
    price: float
    stock: int
    compatibility: Optional[str] = ""
    crosses: List[str] = []

class StockUpdate(BaseModel):
    stock: int

class OrderItemInput(BaseModel):
    part_id: int
    quantity: int

class OrderCreate(BaseModel):
    customer_email: Optional[str] = "guest@client.local"
    items: List[OrderItemInput]

class OrderStatusUpdate(BaseModel):
    status: models.OrderStatus

class UserRoleUpdate(BaseModel):
    role: models.UserRole

# --- Авторизация ---
@app.post("/api/auth/register")
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    if len(data.password) < 6:
        raise HTTPException(status_code=400, detail="Пароль должен быть не короче 6 символов")
    existing = db.query(models.User).filter(models.User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email уже зарегистрирован")

    # Первый зарегистрированный пользователь автоматически становится админом для удобства MVP
    is_first_user = db.query(models.User).count() == 0
    user = models.User(
        email=data.email,
        password_hash=hash_password(data.password),
        role=models.UserRole.ADMIN if is_first_user else models.UserRole.CUSTOMER,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"id": str(user.id), "email": user.email, "role": user.role.value}

@app.post("/api/auth/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверный email или пароль")

    token = create_access_token(data={"sub": str(user.id), "role": user.role.value})
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.role.value,
        "email": user.email,
    }

@app.get("/api/auth/me")
def me(current_user: models.User = Depends(get_current_user)):
    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "role": current_user.role.value,
    }

# --- Каталог ---
@app.get("/api/parts")
def get_parts(
    q: Optional[str] = Query(None),
    car: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Part)
    if q:
        search_term = f"%{q.strip()}%"
        query = query.outerjoin(models.PartCross).filter(
            or_(
                models.Part.article.ilike(search_term),
                models.PartCross.cross_article.ilike(search_term),
            )
        ).distinct()

    if car:
        car_term = f"%{car.strip()}%"
        query = query.filter(models.Part.compatibility.ilike(car_term))

    parts = query.order_by(models.Part.id.desc()).all()
    return [
        {
            "id": p.id,
            "article": p.article,
            "brand": p.brand,
            "name": p.name,
            "price": p.price,
            "stock": p.stock,
            "compatibility": p.compatibility,
            "crosses": [c.cross_article for c in p.crosses],
        }
        for p in parts
    ]

# --- Гараж ---
@app.get("/api/garage")
def get_garage(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    cars = db.query(models.UserGarage).filter(models.UserGarage.user_id == current_user.id).all()
    return [{"id": c.id, "brand": c.brand, "model": c.model, "year": c.year} for c in cars]

@app.post("/api/garage")
def add_car_to_garage(
    car_data: GarageCarCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = models.UserGarage(
        user_id=current_user.id,
        brand=car_data.brand,
        model=car_data.model,
        year=car_data.year,
    )
    db.add(car)
    db.commit()
    db.refresh(car)
    return {"id": car.id, "brand": car.brand, "model": car.model, "year": car.year}

# --- Заказы и Документооборот ---
@app.post("/api/orders")
def create_order(order_data: OrderCreate, db: Session = Depends(get_db)):
    if not order_data.items:
        raise HTTPException(status_code=400, detail="Корзина пуста")

    total = 0.0
    order_items = []

    for item in order_data.items:
        part = db.query(models.Part).filter(models.Part.id == item.part_id).first()
        if not part:
            raise HTTPException(status_code=404, detail=f"Деталь ID {item.part_id} не найдена")
        if part.stock < item.quantity:
            raise HTTPException(status_code=400, detail=f"Недостаточно товара {part.article} на складе")

        part.stock -= item.quantity
        total += part.price * item.quantity
        order_items.append(
            models.OrderItem(
                part_id=part.id,
                article=part.article,
                name=part.name,
                quantity=item.quantity,
                price_at_purchase=part.price,
            )
        )

    count = db.query(models.Order).count() + 1
    doc_number = f"УПД-{datetime.utcnow().year}-{count:04d}"

    new_order = models.Order(
        doc_number=doc_number,
        customer_email=order_data.customer_email or "guest@autoparts.ru",
        total_amount=total,
        status=models.OrderStatus.NEW,
        items=order_items,
    )
    db.add(new_order)
    db.commit()
    db.refresh(new_order)
    return {
        "id": new_order.id,
        "doc_number": new_order.doc_number,
        "total_amount": new_order.total_amount,
        "status": new_order.status.value,
    }

@app.get("/api/orders")
def list_orders(
    _=Depends(require_roles(models.UserRole.WAREHOUSE, models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    orders = db.query(models.Order).order_by(models.Order.id.desc()).all()
    return [
        {
            "id": o.id,
            "doc_number": o.doc_number,
            "customer_email": o.customer_email,
            "total_amount": o.total_amount,
            "status": o.status.value,
            "created_at": o.created_at.strftime("%d.%m.%Y %H:%M"),
            "items": [
                {
                    "article": i.article,
                    "name": i.name,
                    "quantity": i.quantity,
                    "price": i.price_at_purchase,
                }
                for i in o.items
            ],
        }
        for o in orders
    ]

@app.patch("/api/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    data: OrderStatusUpdate,
    _=Depends(require_roles(models.UserRole.WAREHOUSE, models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    order = db.query(models.Order).filter(models.Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Заказ не найден")
    order.status = data.status
    db.commit()
    return {"id": order.id, "status": order.status.value}

# --- Склад и CRM Админ-панель ---
@app.post("/api/parts")
def create_part(
    part_data: PartCreate,
    _=Depends(require_roles(models.UserRole.WAREHOUSE, models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    if part_data.price < 0 or part_data.stock < 0:
        raise HTTPException(status_code=400, detail="Цена и остаток не могут быть отрицательными")
    if db.query(models.Part).filter(models.Part.article == part_data.article).first():
        raise HTTPException(status_code=400, detail="Такой артикул уже есть в базе")

    part = models.Part(
        article=part_data.article,
        brand=part_data.brand,
        name=part_data.name,
        price=part_data.price,
        stock=part_data.stock,
        compatibility=part_data.compatibility,
    )
    db.add(part)
    db.flush()

    for cross in part_data.crosses:
        if cross.strip():
            db.add(models.PartCross(part_id=part.id, cross_article=cross.strip(), cross_brand="Аналог"))

    db.commit()
    db.refresh(part)
    return {"id": part.id, "article": part.article, "name": part.name}

@app.patch("/api/parts/{part_id}/stock")
def update_stock(
    part_id: int,
    data: StockUpdate,
    _=Depends(require_roles(models.UserRole.WAREHOUSE, models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    part = db.query(models.Part).filter(models.Part.id == part_id).first()
    if not part:
        raise HTTPException(status_code=404, detail="Запчасть не найдена")
    part.stock = max(0, data.stock)
    db.commit()
    return {"id": part.id, "stock": part.stock}

@app.get("/api/admin/users")
def list_users(
    _=Depends(require_roles(models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    users = db.query(models.User).order_by(models.User.created_at.desc()).all()
    return [
        {
            "id": str(u.id),
            "email": u.email,
            "role": u.role.value,
            "created_at": u.created_at.strftime("%d.%m.%Y"),
            "cars_count": len(u.garage),
        }
        for u in users
    ]

@app.patch("/api/admin/users/{user_id}/role")
def change_user_role(
    user_id: str,
    data: UserRoleUpdate,
    _=Depends(require_roles(models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    user.role = data.role
    db.commit()
    return {"id": str(user.id), "role": user.role.value}

@app.get("/api/admin/dashboard")
def admin_dashboard(
    _=Depends(require_roles(models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    parts = db.query(models.Part).all()
    orders = db.query(models.Order).all()
    users_count = db.query(models.User).count()

    inventory_value = sum(p.price * p.stock for p in parts)
    revenue = sum(o.total_amount for o in orders)
    estimated_profit = round(revenue * 0.28, 2) # Условная маржинальность 28%
    uptime_sec = int(time.time() - METRICS["start_time"])

    return {
        "accounting": {
            "revenue": revenue,
            "estimated_profit": estimated_profit,
            "inventory_value": inventory_value,
            "orders_count": len(orders),
            "avg_check": round(revenue / len(orders), 2) if orders else 0,
            "parts_count": len(parts),
            "users_count": users_count,
        },
        "telemetry": {
            "total_requests": METRICS["total_requests"],
            "unique_visitors": max(1, len(METRICS["unique_ips"])),
            "avg_response_ms": METRICS["avg_response_ms"],
            "uptime_seconds": uptime_sec,
        },
    }

@app.post("/api/seed")
def seed_database(db: Session = Depends(get_db)):
    if db.query(models.Part).first():
        return {"message": "База уже заполнена"}

    demo_data = [
        ("06L115562B", "VAG Original", "Фильтр масляный двигателя 1.8 / 2.0 TSI", 1850, 14, "Audi A4, VW Tiguan, Skoda Octavia A7", ["OC977/1", "HU6013z"]),
        ("13046072932", "ATE", "Комплект передних тормозных колодок Ceramic", 8900, 6, "VW Golf 7, Skoda Octavia A7, Audi A3", ["GDB1956", "P85126"]),
        ("04E905612C", "BOSCH", "Свеча зажигания иридиевая Double Platinum", 1420, 32, "VW Polo, Skoda Rapid, Jetta 1.4 TSI", ["0241145523", "PKER7A8EGS"]),
        ("5Q0129620B", "MANN-FILTER", "Фильтр воздушный двигателя", 2150, 9, "VW Tiguan II, Skoda Kodiaq, Audi Q3", ["LX3502", "C30005"]),
    ]

    for art, br, nm, pr, st, comp, cr_list in demo_data:
        p = models.Part(article=art, brand=br, name=nm, price=pr, stock=st, compatibility=comp)
        db.add(p)
        db.flush()
        for c in cr_list:
            db.add(models.PartCross(part_id=p.id, cross_article=c, cross_brand="Аналог"))

    db.commit()
    return {"message": "Демо-каталог успешно загружен"}