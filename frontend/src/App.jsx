import React, { useState } from 'react';
import { Search, ShoppingBag, Car, User, CheckCircle2 } from 'lucide-react';

const MOCK_PARTS = [
  {
    id: 1,
    article: '06L115562B',
    crosses: ['OC977/1', 'HU6013z', 'W719/45'],
    brand: 'VAG Original',
    name: 'Фильтр масляный двигателя 1.8 / 2.0 TSI',
    price: 1850,
    stock: 14,
    compatibility: 'Audi A4, VW Tiguan, Skoda Octavia A7',
  },
  {
    id: 2,
    article: '13046072932',
    crosses: ['GDB1956', 'P85126', '573411J'],
    brand: 'ATE',
    name: 'Комплект передних тормозных колодок Ceramic',
    price: 8900,
    stock: 4,
    compatibility: 'VW Golf 7, Skoda Octavia A7, Audi A3',
  },
  {
    id: 3,
    article: '04E905612C',
    crosses: ['0241145523', 'PKER7A8EGS', 'Z365'],
    brand: 'BOSCH',
    name: 'Свеча зажигания иридиевая Double Platinum',
    price: 1420,
    stock: 32,
    compatibility: 'VW Polo, Skoda Rapid, Jetta 1.4 TSI',
  },
  {
    id: 4,
    article: '5Q0129620B',
    crosses: ['LX3502', 'C30005', 'AP139/5'],
    brand: 'MANN-FILTER',
    name: 'Фильтр воздушный двигателя',
    price: 2150,
    stock: 9,
    compatibility: 'VW Tiguan II, Skoda Kodiaq, Audi Q3',
  }
];

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [cartCount, setCartCount] = useState(0);

  const filteredParts = MOCK_PARTS.filter((part) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const matchMain = part.article.toLowerCase().includes(q);
    const matchCross = part.crosses.some((cross) => cross.toLowerCase().includes(q));
    return matchMain || matchCross;
  });

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <span className="text-xl font-semibold tracking-tight text-apple-text">
            AutoParts<span className="text-apple-blue">.</span>
          </span>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-apple-gray">
            <a href="#catalog" className="text-apple-text">Каталог</a>
            <a href="#garage" className="hover:text-apple-text flex items-center gap-1.5">
              <Car className="w-4 h-4" /> Мой гараж
            </a>
            <a href="#admin" className="hover:text-apple-text">Админ-панель</a>
          </nav>

          <div className="flex items-center gap-3">
            <button className="p-2 text-apple-text hover:bg-gray-100 rounded-full">
              <User className="w-5 h-5" />
            </button>
            <button className="relative p-2 text-apple-text hover:bg-gray-100 rounded-full">
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 bg-apple-blue text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-apple-text mb-4">
            Точный подбор деталей.
          </h1>
          <p className="text-base sm:text-lg text-apple-gray mb-8">
            Введите оригинальный артикул или кросс-номер аналога.
          </p>

          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-apple-gray w-5 h-5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Например: 06L115562B или OC977/1..."
              className="w-full pl-12 pr-4 py-4 bg-white rounded-2xl shadow-sm border border-gray-200/80 text-apple-text placeholder-apple-gray focus:outline-none focus:ring-2 focus:ring-apple-blue text-base"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredParts.map((part) => (
            <div
              key={part.id}
              className="bg-white rounded-3xl p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between border border-gray-100"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase text-apple-blue bg-blue-50 px-3 py-1 rounded-full">
                    {part.brand}
                  </span>
                  <span className="text-xs font-mono text-apple-gray">
                    {part.article}
                  </span>
                </div>

                <h3 className="text-lg font-semibold text-apple-text leading-snug mb-2">
                  {part.name}
                </h3>

                <p className="text-xs text-apple-gray mb-4">
                  Подходит для: {part.compatibility}
                </p>

                <div className="mb-6">
                  <span className="text-[11px] text-apple-gray block mb-1">Кросс-номера (аналоги):</span>
                  <div className="flex flex-wrap gap-1.5">
                    {part.crosses.map((cross) => (
                      <span
                        key={cross}
                        className="text-[11px] bg-apple-bg text-apple-text px-2 py-0.5 rounded-md font-mono"
                      >
                        {cross}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <div>
                  <span className="text-xl font-semibold text-apple-text block">
                    {part.price.toLocaleString('ru-RU')} ₽
                  </span>
                  <span className="text-xs text-emerald-600 flex items-center gap-1 mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> В наличии: {part.stock} шт.
                  </span>
                </div>

                <button
                  onClick={() => setCartCount(cartCount + 1)}
                  className="bg-apple-blue hover:bg-apple-blueHover text-white text-sm font-medium px-5 py-2.5 rounded-full transition"
                >
                  Купить
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}