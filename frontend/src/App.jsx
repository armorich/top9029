import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Search, ShoppingBag, User, LogOut, CheckCircle2 } from 'lucide-react';
import AuthModal from './components/AuthModal';
import GarageSection from './components/GarageSection';
import ManagementPanel from './components/ManagementPanel';
import CartDrawer from './components/CartDrawer';

const API_URL = 'http://127.0.0.1:8000/api';

const FALLBACK_PARTS = [
  {
    id: 1,
    article: '06L115562B',
    crosses: ['OC977/1', 'HU6013z'],
    brand: 'VAG Original',
    name: 'Фильтр масляный двигателя 1.8 / 2.0 TSI',
    price: 1850,
    stock: 14,
    compatibility: 'Audi A4, VW Tiguan, Skoda Octavia A7',
  }
];

export default function App() {
  const [parts, setParts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCar, setSelectedCar] = useState('');
  const [loading, setLoading] = useState(true);
  const [apiConnected, setApiConnected] = useState(false);

  // Корзина
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Авторизация и роли
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState('guest');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const loadCurrentUser = useCallback(async (currentToken) => {
    if (!currentToken) {
      setUserEmail('');
      setUserRole('guest');
      return;
    }
    try {
      const res = await axios.get(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${currentToken}` },
      });
      setUserEmail(res.data.email);
      setUserRole(res.data.role);
    } catch {
      localStorage.removeItem('token');
      setToken('');
      setUserEmail('');
      setUserRole('guest');
    }
  }, []);

  useEffect(() => {
    loadCurrentUser(token);
  }, [token, loadCurrentUser]);

  const fetchParts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (selectedCar.trim()) params.car = selectedCar.trim();

      const response = await axios.get(`${API_URL}/parts`, { params });
      setParts(response.data);
      setApiConnected(true);
    } catch {
      setParts(FALLBACK_PARTS);
      setApiConnected(false);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCar]);

  useEffect(() => {
    const timer = setTimeout(fetchParts, 200);
    return () => clearTimeout(timer);
  }, [fetchParts]);

  const handleAddToCart = (part) => {
    if (part.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === part.id);
      if (existing) {
        if (existing.quantity >= part.stock) return prev;
        return prev.map((item) =>
          item.id === part.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...part, quantity: 1 }];
    });
  };

  const handleUpdateQty = (partId, qty) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.id !== partId));
    } else {
      setCart((prev) =>
        prev.map((item) => (item.id === partId ? { ...item, quantity: qty } : item))
      );
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUserEmail('');
    setUserRole('guest');
  };

  const totalCartItems = cart.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Плавные фоновые синие элементы (выплывают с разных сторон при открытии) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="animate-blob-left absolute -top-24 -left-24 w-96 h-96 rounded-full bg-apple-blue/20 blur-3xl" />
        <div className="animate-blob-right absolute top-1/3 -right-32 w-[28rem] h-[28rem] rounded-full bg-sky-400/20 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xl font-semibold tracking-tight text-apple-text">
              AutoParts<span className="text-apple-blue">.</span>
            </span>
            <span
              className={`hidden sm:inline-block text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                apiConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {apiConnected ? 'API подключен' : 'Офлайн-режим'}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-apple-gray">
            <a href="#catalog" className="text-apple-text">Каталог</a>
            <a href="#garage" className="hover:text-apple-text">Мой гараж</a>
            {(userRole === 'admin' || userRole === 'warehouse') && (
              <a href="#admin" className="text-apple-blue font-semibold">
                {userRole === 'admin' ? 'CRM / Админ-панель' : 'Склад'}
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {token ? (
              <div className="flex items-center gap-2">
                <span className="hidden lg:inline text-xs text-apple-gray">
                  {userEmail} · <strong className="text-apple-text uppercase">{userRole}</strong>
                </span>
                <button
                  onClick={handleLogout}
                  className="p-2 text-apple-gray hover:text-apple-text hover:bg-gray-100 rounded-full"
                  title="Выйти"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-1.5 text-xs sm:text-sm font-medium bg-apple-bg hover:bg-gray-200/70 text-apple-text px-3.5 py-2 rounded-full transition"
              >
                <User className="w-4 h-4" /> Войти
              </button>
            )}

            <button
              onClick={() => setCartOpen(true)}
              className="relative p-2 text-apple-text hover:bg-gray-100 rounded-full transition"
            >
              <ShoppingBag className="w-5 h-5" />
              {totalCartItems > 0 && (
                <span className="absolute top-1 right-1 bg-apple-blue text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {totalCartItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div id="catalog" className="text-center max-w-2xl mx-auto mb-12 animate-fade-up">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-apple-text mb-4">
            Точный подбор деталей.
          </h1>
          <p className="text-base sm:text-lg text-apple-gray mb-8">
            Поиск по оригинальному артикулу или кросс-номеру аналога.
          </p>

          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-apple-gray w-5 h-5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Например: 06L115562B или OC977/1..."
              className="w-full pl-12 pr-4 py-4 bg-white/95 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-200/80 text-apple-text placeholder-apple-gray focus:outline-none focus:ring-2 focus:ring-apple-blue text-base"
            />
          </div>
        </div>

        {/* CRM / Админ-панель показывается сверху для админа и склада */}
        <ManagementPanel
          apiUrl={API_URL}
          token={token}
          userRole={userRole}
          parts={parts}
          onRefreshCatalog={fetchParts}
        />

        <GarageSection
          apiUrl={API_URL}
          token={token}
          selectedCar={selectedCar}
          onSelectCar={setSelectedCar}
          onOpenAuth={() => setAuthModalOpen(true)}
        />

        {loading ? (
          <div className="text-center text-apple-gray py-12">Загрузка запчастей...</div>
        ) : parts.length === 0 ? (
          <div className="text-center text-apple-gray py-12">
            По заданным параметрам ничего не найдено.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {parts.map((part, idx) => (
              <div
                key={part.id}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="animate-fade-up bg-white/95 backdrop-blur-sm rounded-3xl p-6 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between border border-gray-100"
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
                    Подходит для: {part.compatibility || 'Универсально'}
                  </p>

                  <div className="mb-6">
                    <span className="text-[11px] text-apple-gray block mb-1">Кросс-номера (аналоги):</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(part.crosses || []).map((cross) => (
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
                      {Number(part.price).toLocaleString('ru-RU')} ₽
                    </span>
                    <span className="text-xs text-emerald-600 flex items-center gap-1 mt-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> В наличии: {part.stock} шт.
                    </span>
                  </div>

                  <button
                    onClick={() => handleAddToCart(part)}
                    disabled={part.stock <= 0}
                    className="bg-apple-blue hover:bg-apple-blueHover disabled:bg-gray-300 text-white text-sm font-medium px-5 py-2.5 rounded-full transition active:scale-95"
                  >
                    {part.stock > 0 ? 'Купить' : 'Нет'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        apiUrl={API_URL}
        onLoginSuccess={(data) => {
          setToken(data.access_token);
          setUserEmail(data.email);
          setUserRole(data.role);
        }}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        apiUrl={API_URL}
        userEmail={userEmail}
        onOrderSuccess={fetchParts}
      />
    </div>
  );
}