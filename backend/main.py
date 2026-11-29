from fastapi import FastAPI, Depends, Query, HTTPException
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

app = FastAPI(title="AutoParts Secure API", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://holp23.github.io",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic схемы ---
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

# --- Авторизация ---
@app.post("/api/auth/register")
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь с таким email уже существует")

    user = models.User(
        email=data.email,
        password_hash=hash_password(data.password),
        role=models.UserRole.CUSTOMER,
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

# --- Каталог и подбор под авто ---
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

    parts = query.all()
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

# --- Гараж пользователя ---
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

# --- Склад и Админ ---
@app.post("/api/parts")
def create_part(
    part_data: PartCreate,
    _=Depends(require_roles(models.UserRole.WAREHOUSE, models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    if db.query(models.Part).filter(models.Part.article == part_data.article).first():
        raise HTTPException(status_code=400, detail="Такой артикул уже есть")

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
    part.stock = data.stock
    db.commit()
    return {"id": part.id, "stock": part.stock}

@app.get("/api/admin/stats")
def admin_stats(
    _=Depends(require_roles(models.UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    total_parts = db.query(models.Part).count()
    total_users = db.query(models.User).count()
    parts = db.query(models.Part).all()
    total_inventory_value = sum(p.price * p.stock for p in parts)
    return {
        "total_parts": total_parts,
        "total_users": total_users,
        "total_inventory_value": total_inventory_value,
    }