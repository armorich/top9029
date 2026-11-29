from fastapi import FastAPI, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional
import models
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="AutoParts API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/parts")
def get_parts(q: Optional[str] = Query(None), db: Session = Depends(get_db)):
    query = db.query(models.Part)
    if q:
        search_term = f"%{q.strip()}%"
        query = query.outerjoin(models.PartCross).filter(
            or_(
                models.Part.article.ilike(search_term),
                models.PartCross.cross_article.ilike(search_term)
            )
        ).distinct()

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
            "crosses": [c.cross_article for c in p.crosses]
        }
        for p in parts
    ]

@app.post("/api/seed")
def seed_database(db: Session = Depends(get_db)):
    if db.query(models.Part).first():
        return {"message": "База уже заполнена"}

    part1 = models.Part(
        article="06L115562B",
        brand="VAG Original",
        name="Фильтр масляный двигателя 1.8 / 2.0 TSI",
        price=1850,
        stock=14,
        compatibility="Audi A4, VW Tiguan, Skoda Octavia A7"
    )
    db.add(part1)
    db.flush()
    db.add_all([
        models.PartCross(part_id=part1.id, cross_article="OC977/1", cross_brand="MAHLE"),
        models.PartCross(part_id=part1.id, cross_article="HU6013z", cross_brand="MANN"),
    ])

    part2 = models.Part(
        article="13046072932",
        brand="ATE",
        name="Комплект передних тормозных колодок Ceramic",
        price=8900,
        stock=4,
        compatibility="VW Golf 7, Skoda Octavia A7, Audi A3"
    )
    db.add(part2)
    db.flush()
    db.add_all([
        models.PartCross(part_id=part2.id, cross_article="GDB1956", cross_brand="TRW"),
        models.PartCross(part_id=part2.id, cross_article="P85126", cross_brand="BREMBO"),
    ])

    db.commit()
    return {"message": "Тестовые данные добавлены"}