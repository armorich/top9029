import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search, ShoppingBag, User, LogOut, CheckCircle2, Car, Plus, Check,
  BarChart3, Package, FileText, Users, Server, Printer, Cpu, HardDrive,
  X, Trash2, RefreshCw
} from 'lucide-react';
import { supabase } from './lib/supabase';
import {
  fetchAllStoreData,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  signOutAuthUser,
  getCurrentAuthSessionUser,
  createPartInDb,
  updatePartStockInDb,
  addGarageCarInDb,
  updateOrderStatusInDb,
  updateUserRoleInDb,
  createOrderWithItemsInDb,
} from './lib/storeService';

const GUEST_USER = { email: 'Гость (без входа)', role: 'guest' };

export default function App() {
  const [db, setDb] = useState({
    parts: [],
    users: [],
    garage: [],
    orders: [],
  });
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState('');
  const [requestCount, setRequestCount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCar, setSelectedCar] = useState('');

  // Роли: 'guest' | 'customer' | 'warehouse' | 'admin'
  const [currentUser, setCurrentUser] = useState(GUEST_USER);

  // Корзина и модальное окно авторизации
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [createdDoc, setCreatedDoc] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Вкладки CRM / Склада
  const [activeTab, setActiveTab] = useState('dashboard');

  // Гараж
  const [carBrand, setCarBrand] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carYear, setCarYear] = useState('2021');

  // Добавление товара
  const [article, setArticle] = useState('');
  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [compatibility, setCompatibility] = useState('');
  const [crossesText, setCrossesText] = useState('');
  const [feedback, setFeedback] = useState('');

  // Калькулятор VPS
  const [dailyVisitors, setDailyVisitors] = useState(1500);
  const [catalogSize, setCatalogSize] = useState(5000);

  const syncSessionUser = useCallback(async () => {
    try {
      const sessionUser = await getCurrentAuthSessionUser();
      if (sessionUser) {
        setCurrentUser(sessionUser);
        if (sessionUser.role === 'warehouse') setActiveTab('warehouse');
        if (sessionUser.role === 'admin') setActiveTab('dashboard');
      } else {
        setCurrentUser(GUEST_USER);
      }
    } catch {
      setCurrentUser(GUEST_USER);
    }
  }, []);

  const loadFromSupabase = useCallback(async () => {
    setLoading(true);
    setDbError('');
    try {
      const [fresh] = await Promise.all([fetchAllStoreData(), syncSessionUser()]);
      setDb(fresh);
      setRequestCount((c) => c + 1);
    } catch (err) {
      setDbError(err?.message || 'Ошибка подключения к Supabase');
    } finally {
      setLoading(false);
    }
  }, [syncSessionUser]);

  useEffect(() => {
    loadFromSupabase();
    if (!supabase) return;

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      syncSessionUser();
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [loadFromSupabase, syncSessionUser]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthLoading(true);

    try {
      if (authMode === 'login') {
        const loggedUser = await signInWithEmailPassword(authEmail, authPassword);
        setCurrentUser(loggedUser);
        if (loggedUser.role === 'warehouse') setActiveTab('warehouse');
        if (loggedUser.role === 'admin') setActiveTab('dashboard');
        setAuthEmail('');
        setAuthPassword('');
        setAuthModalOpen(false);
        await loadFromSupabase();
      } else {
        const registered = await signUpWithEmailPassword(authEmail, authPassword);
        setAuthEmail('');
        setAuthPassword('');
        if (registered.needsEmailConfirmation) {
          setAuthNotice(
            'Аккаунт создан. Если в Supabase включено подтверждение почты, подтвердите её по ссылке из письма, затем войдите.'
          );
        } else {
          setCurrentUser({ id: registered.id, email: registered.email, role: registered.role });
          setAuthModalOpen(false);
          await loadFromSupabase();
        }
      }
    } catch (err) {
      setAuthError(err?.message || 'Ошибка авторизации');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOutAuthUser();
    } catch {}
    setCurrentUser(GUEST_USER);
    setActiveTab('warehouse');
  };

  // Фильтрация товаров по артикулу, кросс-номеру и выбранному авто
  const filteredParts = useMemo(() => {
    return db.parts.filter((part) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        part.article.toLowerCase().includes(q) ||
        part.name.toLowerCase().includes(q) ||
        (part.crosses || []).some((c) => c.toLowerCase().includes(q));

      const matchCar =
        !selectedCar ||
        (part.compatibility || '').toLowerCase().includes(selectedCar.toLowerCase());

      return matchQuery && matchCar;
    });
  }, [db.parts, searchQuery, selectedCar]);

  // Корзина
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

  const handleCheckout = async () => {
    if (cart.length === 0 || submittingOrder) return;
    setSubmittingOrder(true);
    setDbError('');
    try {
      const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const nextNum = db.orders.length + 1;
      const docNumber = `УПД-2026-${String(nextNum).padStart(4, '0')}-${Math.floor(10 + Math.random() * 89)}`;

      const updatedParts = db.parts.map((p) => {
        const bought = cart.find((c) => c.id === p.id);
        return bought ? { ...p, stock: Math.max(0, p.stock - bought.quantity) } : p;
      });

      const items = cart.map((i) => ({
        article: i.article,
        name: i.name,
        quantity: i.quantity,
        price: i.price,
      }));

      const newOrder = await createOrderWithItemsInDb({
        docNumber,
        customerEmail: currentUser.role === 'guest' ? 'guest@autoparts.demo' : currentUser.email,
        totalAmount: total,
        items,
        updatedParts: updatedParts.filter((p) => cart.some((c) => c.id === p.id)),
      });

      setDb((prev) => ({
        ...prev,
        parts: updatedParts,
        orders: [newOrder, ...prev.orders],
      }));
      setRequestCount((c) => c + 1);
      setCreatedDoc(newOrder);
      setCart([]);
    } catch (err) {
      setDbError(err?.message || 'Ошибка при оформлении заказа');
    } finally {
      setSubmittingOrder(false);
    }
  };

  // Гараж
  const handleAddCar = async (e) => {
    e.preventDefault();
    if (!carBrand.trim() || !carModel.trim()) return;
    try {
      const created = await addGarageCarInDb({
        brand: carBrand.trim(),
        model: carModel.trim(),
        year: Number(carYear) || 2020,
      });
      setDb((prev) => ({ ...prev, garage: [...prev.garage, created] }));
      setRequestCount((c) => c + 1);
      setCarBrand('');
      setCarModel('');
    } catch (err) {
      setDbError(err?.message || 'Ошибка при добавлении авто');
    }
  };

  // Склад и CRM
  const handleCreatePart = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const crosses = crossesText.split(',').map((s) => s.trim()).filter(Boolean);
      const created = await createPartInDb({
        article: article.trim(),
        brand: brand.trim(),
        name: name.trim(),
        price: Number(price) || 0,
        stock: Number(stock) || 0,
        compatibility: compatibility.trim() || 'Универсально',
        crosses,
      });
      setDb((prev) => ({ ...prev, parts: [created, ...prev.parts] }));
      setRequestCount((c) => c + 1);
      setFeedback(`Товар ${created.article} сохранён в Supabase`);
      setArticle('');
      setBrand('');
      setName('');
      setPrice('');
      setCompatibility('');
      setCrossesText('');
    } catch (err) {
      setFeedback(`Ошибка: ${err?.message || 'не удалось добавить позицию'}`);
    }
  };

  const handleUpdateStock = async (partId, delta) => {
    const target = db.parts.find((p) => p.id === partId);
    if (!target) return;
    const nextStock = Math.max(0, target.stock + delta);
    try {
      await updatePartStockInDb(partId, nextStock);
      setDb((prev) => ({
        ...prev,
        parts: prev.parts.map((p) => (p.id === partId ? { ...p, stock: nextStock } : p)),
      }));
      setRequestCount((c) => c + 1);
    } catch (err) {
      setDbError(err?.message || 'Не удалось обновить остаток');
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await updateOrderStatusInDb(orderId, status);
      setDb((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
      }));
      setRequestCount((c) => c + 1);
    } catch (err) {
      setDbError(err?.message || 'Не удалось обновить статус заказа');
    }
  };

  const handleUserRoleChange = async (userId, role) => {
    try {
      await updateUserRoleInDb(userId, role);
      setDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
      }));
      setRequestCount((c) => c + 1);
    } catch (err) {
      setDbError(err?.message || 'Не удалось изменить роль пользователя');
    }
  };

  const handlePrintInvoice = (order) => {
    const win = window.open('', '_blank', 'width=800,height=600');
    if (!win) return;
    const rows = (order.items || [])
      .map(
        (i, idx) =>
          `<tr><td>${idx + 1}</td><td>${i.article}</td><td>${i.name}</td><td>${i.quantity} шт.</td><td>${i.price} ₽</td><td>${i.price * i.quantity} ₽</td></tr>`
      )
      .join('');
    win.document.write(`
      <html><head><title>Накладная ${order.doc_number}</title>
      <style>body{font-family:sans-serif;padding:24px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #ccc;padding:8px;text-align:left}</style>
      </head><body>
      <h2>Товарная накладная № ${order.doc_number}</h2>
      <p>Дата: ${order.created_at} | Клиент: ${order.customer_email}</p>
      <table><thead><tr><th>№</th><th>Артикул</th><th>Наименование</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <h3>Итого: ${order.total_amount.toLocaleString('ru-RU')} ₽</h3>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  // Бухгалтерия
  const revenue = db.orders.reduce((sum, o) => sum + o.total_amount, 0);
  const profit = Math.round(revenue * 0.28);
  const inventoryValue = db.parts.reduce((sum, p) => sum + p.price * p.stock, 0);
  const avgCheck = db.orders.length ? Math.round(revenue / db.orders.length) : 0;

  // Калькулятор VPS
  const vpsSpec = useMemo(() => {
    const rps = Math.max(1, Math.ceil((dailyVisitors * 12) / 86400));
    if (dailyVisitors <= 2000 && catalogSize <= 20000) {
      return {
        tier: 'Start MVP',
        vcpu: '2 vCPU',
        ram: '2 GB DDR4',
        disk: '30 GB NVMe SSD',
        dbConfig: 'PostgreSQL 16 (50 conn)',
        rps,
        estCost: '~500 ₽ / мес',
      };
    }
    if (dailyVisitors <= 15000 && catalogSize <= 200000) {
      return {
        tier: 'Business Growth',
        vcpu: '4 vCPU',
        ram: '8 GB DDR4',
        disk: '80 GB NVMe SSD',
        dbConfig: 'PostgreSQL 16 + PgBouncer + Индексы',
        rps,
        estCost: '~1 800 ₽ / мес',
      };
    }
    return {
      tier: 'HighLoad',
      vcpu: '8+ vCPU',
      ram: '16–32 GB DDR4',
      disk: '200 GB NVMe RAID-10',
      dbConfig: 'Primary + Replica + Redis кэш',
      rps,
      estCost: 'от 4 500 ₽ / мес',
    };
  }, [dailyVisitors, catalogSize]);

  const isAdmin = currentUser.role === 'admin';
  const canManageWarehouse = currentUser.role === 'warehouse' || currentUser.role === 'admin';
  const totalCartItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Плавные фоновые синие элементы */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="animate-blob-left absolute -top-24 -left-24 w-96 h-96 rounded-full bg-apple-blue/20 blur-3xl" />
        <div className="animate-blob-right absolute top-1/3 -right-32 w-[28rem] h-[28rem] rounded-full bg-sky-400/20 blur-3xl" />
      </div>

      {/* Шапка в стиле Apple */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xl font-semibold tracking-tight text-apple-text">
              AutoParts<span className="text-apple-blue">.</span>
            </span>
            <span
              className={`hidden sm:inline-block text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                dbError
                  ? 'bg-red-50 text-red-600'
                  : loading
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {dbError ? 'Ошибка БД' : loading ? 'Синхронизация...' : 'Supabase PostgreSQL'}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-apple-gray">
            <a href="#catalog" className="text-apple-text">Каталог</a>
            <a href="#garage" className="hover:text-apple-text">Мой гараж</a>
            {canManageWarehouse && (
              <a href="#admin" className="text-apple-blue font-semibold">
                {isAdmin ? 'CRM / Админ-панель' : 'Склад'}
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={loadFromSupabase}
              className="p-2 text-apple-gray hover:text-apple-text hover:bg-gray-100 rounded-full"
              title="Обновить данные из Supabase"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {currentUser.role !== 'guest' ? (
              <div className="flex items-center gap-2">
                <span className="hidden lg:inline text-xs text-apple-gray">
                  {currentUser.email} · <strong className="text-apple-text uppercase">{currentUser.role}</strong>
                </span>
                <button
                  onClick={handleLogout}
                  className="p-2 text-apple-gray hover:text-apple-text hover:bg-gray-100 rounded-full"
                  title="Выйти из аккаунта"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setAuthError('');
                  setAuthNotice('');
                  setAuthModalOpen(true);
                }}
                className="flex items-center gap-1.5 text-xs sm:text-sm font-medium bg-apple-bg hover:bg-gray-200/70 text-apple-text px-3.5 py-2 rounded-full transition"
              >
                <User className="w-4 h-4" /> Войти
              </button>
            )}

            <button
              onClick={() => {
                setCreatedDoc(null);
                setCartOpen(true);
              }}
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

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {dbError && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-3">
            <span>{dbError}</span>
            <button
              onClick={loadFromSupabase}
              className="px-3 py-1.5 rounded-full bg-red-600 text-white font-medium shrink-0"
            >
              Повторить
            </button>
          </div>
        )}

        {/* Поиск по артикулу и кросс-номеру */}
        <div id="catalog" className="text-center max-w-2xl mx-auto mb-10 animate-fade-up">
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-apple-text mb-3">
            Точный подбор деталей.
          </h1>
          <p className="text-base sm:text-lg text-apple-gray mb-7">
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

        {/* CRM / Склад / Бухгалтерия / Документы / Калькулятор VPS */}
        {canManageWarehouse && (
          <section id="admin" className="mb-12 bg-white/95 backdrop-blur-sm rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm animate-fade-up">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-gray-100">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-apple-blue">
                  {isAdmin ? 'AutoParts CRM & ERP' : 'Складской отдел'}
                </span>
                <h2 className="text-2xl font-semibold text-apple-text mt-0.5">
                  {isAdmin ? 'Панель управления и бухгалтерия' : 'Учет остатков и сборка заказов'}
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5 bg-apple-bg p-1.5 rounded-2xl">
                {isAdmin && (
                  <button
                    onClick={() => setActiveTab('dashboard')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                      activeTab === 'dashboard' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" /> Бухгалтерия
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('warehouse')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                    activeTab === 'warehouse' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" /> Склад ({db.parts.length})
                </button>
                <button
                  onClick={() => setActiveTab('docs')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                    activeTab === 'docs' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" /> Документы ({db.orders.length})
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => setActiveTab('crm')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                        activeTab === 'crm' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" /> Пользователи ({db.users.length})
                    </button>
                    <button
                      onClick={() => setActiveTab('vps')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                        activeTab === 'vps' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                      }`}
                    >
                      <Server className="w-3.5 h-3.5" /> Нагрузка и VPS
                    </button>
                  </>
                )}
              </div>
            </div>

            {activeTab === 'dashboard' && isAdmin && (
              <div className="pt-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-2xl bg-apple-bg">
                    <div className="text-xs text-apple-gray mb-1">Выручка по документам</div>
                    <div className="text-2xl font-semibold text-apple-text">{revenue.toLocaleString('ru-RU')} ₽</div>
                    <div className="text-[11px] text-emerald-600 mt-1">Заказов: {db.orders.length}</div>
                  </div>
                  <div className="p-5 rounded-2xl bg-apple-bg">
                    <div className="text-xs text-apple-gray mb-1">Прибыль (маржа 28%)</div>
                    <div className="text-2xl font-semibold text-emerald-600">{profit.toLocaleString('ru-RU')} ₽</div>
                    <div className="text-[11px] text-apple-gray mt-1">Средний чек: {avgCheck.toLocaleString('ru-RU')} ₽</div>
                  </div>
                  <div className="p-5 rounded-2xl bg-apple-bg">
                    <div className="text-xs text-apple-gray mb-1">Стоимость остатков</div>
                    <div className="text-2xl font-semibold text-apple-text">{inventoryValue.toLocaleString('ru-RU')} ₽</div>
                    <div className="text-[11px] text-apple-gray mt-1">Позиций: {db.parts.length}</div>
                  </div>
                  <div className="p-5 rounded-2xl bg-apple-bg">
                    <div className="text-xs text-apple-gray mb-1">Пользователей в CRM</div>
                    <div className="text-2xl font-semibold text-apple-text">{db.users.length}</div>
                    <div className="text-[11px] text-apple-blue mt-1">Supabase Auth + RBAC</div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'warehouse' && (
              <div className="pt-6 space-y-6">
                {feedback && (
                  <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-medium">{feedback}</div>
                )}
                <form onSubmit={handleCreatePart} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input type="text" required value={article} onChange={(e) => setArticle(e.target.value)} placeholder="Артикул" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
                  <input type="text" required value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Бренд" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
                  <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Название запчасти" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm sm:col-span-2" />
                  <input type="number" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Цена, ₽" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
                  <input type="number" required value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Остаток, шт." className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
                  <input type="text" value={compatibility} onChange={(e) => setCompatibility(e.target.value)} placeholder="Авто (Audi A4, VW Tiguan)" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
                  <input type="text" value={crossesText} onChange={(e) => setCrossesText(e.target.value)} placeholder="Кроссы через запятую" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
                  <button type="submit" className="bg-apple-blue hover:bg-apple-blueHover text-white text-sm font-medium rounded-2xl py-2.5 px-5 sm:col-span-2 lg:col-span-4">
                    Добавить товар на склад
                  </button>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 text-xs text-apple-gray">
                        <th className="py-3">Артикул</th>
                        <th className="py-3">Наименование</th>
                        <th className="py-3">Цена</th>
                        <th className="py-3">Остаток</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {db.parts.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 font-mono text-xs text-apple-blue">{p.article}</td>
                          <td className="py-3">{p.brand} — {p.name}</td>
                          <td className="py-3 font-medium">{Number(p.price).toLocaleString('ru-RU')} ₽</td>
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              <button onClick={() => handleUpdateStock(p.id, -1)} className="w-7 h-7 rounded-full bg-apple-bg font-semibold">-</button>
                              <span className="w-8 text-center font-semibold">{p.stock}</span>
                              <button onClick={() => handleUpdateStock(p.id, 1)} className="w-7 h-7 rounded-full bg-apple-bg font-semibold">+</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'docs' && (
              <div className="pt-6 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs text-apple-gray">
                      <th className="py-3">Документ</th>
                      <th className="py-3">Дата</th>
                      <th className="py-3">Клиент</th>
                      <th className="py-3">Сумма</th>
                      <th className="py-3">Статус</th>
                      <th className="py-3 text-right">Накладная</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {db.orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 font-mono text-xs font-semibold">{o.doc_number}</td>
                        <td className="py-3 text-xs text-apple-gray">{o.created_at}</td>
                        <td className="py-3 text-xs">{o.customer_email}</td>
                        <td className="py-3 font-semibold">{Number(o.total_amount).toLocaleString('ru-RU')} ₽</td>
                        <td className="py-3">
                          <select
                            value={o.status}
                            onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                            className="bg-apple-bg text-xs font-medium px-3 py-1.5 rounded-xl"
                          >
                            <option value="new">Новый</option>
                            <option value="packed">Собран</option>
                            <option value="completed">Выдан</option>
                            <option value="cancelled">Отменён</option>
                          </select>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => handlePrintInvoice(o)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-apple-blue bg-blue-50 px-3 py-1.5 rounded-full"
                          >
                            <Printer className="w-3.5 h-3.5" /> Печать
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'crm' && isAdmin && (
              <div className="pt-6 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-xs text-apple-gray">
                      <th className="py-3">Email</th>
                      <th className="py-3">Дата</th>
                      <th className="py-3">Роль</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {db.users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 font-medium">{u.email}</td>
                        <td className="py-3 text-xs text-apple-gray">{u.created_at}</td>
                        <td className="py-3">
                          <select
                            value={u.role}
                            onChange={(e) => handleUserRoleChange(u.id, e.target.value)}
                            className="bg-apple-bg text-xs font-medium px-3 py-1.5 rounded-xl"
                          >
                            <option value="customer">customer</option>
                            <option value="warehouse">warehouse</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'vps' && isAdmin && (
              <div className="pt-6 space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-apple-bg">
                    <div className="text-[11px] text-apple-gray">Запросов за сессию</div>
                    <div className="text-xl font-semibold mt-1">{requestCount}</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-apple-bg">
                    <div className="text-[11px] text-apple-gray">База данных</div>
                    <div className="text-xl font-semibold mt-1">Supabase Cloud</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-apple-bg">
                    <div className="text-[11px] text-apple-gray">Статус API</div>
                    <div className="text-xl font-semibold text-emerald-600 mt-1">Online</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-apple-bg">
                    <div className="text-[11px] text-apple-gray">Рекомендуемый тариф</div>
                    <div className="text-xl font-semibold text-apple-blue mt-1">{vpsSpec.tier}</div>
                  </div>
                </div>

                <div className="p-6 rounded-3xl bg-apple-bg border border-gray-200/70">
                  <h3 className="text-base font-semibold mb-4">Калькулятор параметров VPS под поток</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                      <div className="flex justify-between text-xs font-medium mb-2">
                        <span>Посетителей в сутки:</span>
                        <span className="text-apple-blue font-semibold">{dailyVisitors.toLocaleString('ru-RU')}</span>
                      </div>
                      <input type="range" min="200" max="50000" step="200" value={dailyVisitors} onChange={(e) => setDailyVisitors(Number(e.target.value))} className="w-full accent-apple-blue" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-medium mb-2">
                        <span>Объем базы артикулов:</span>
                        <span className="text-apple-blue font-semibold">{catalogSize.toLocaleString('ru-RU')} SKU</span>
                      </div>
                      <input type="range" min="1000" max="500000" step="1000" value={catalogSize} onChange={(e) => setCatalogSize(Number(e.target.value))} className="w-full accent-apple-blue" />
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <div className="text-[11px] text-apple-gray flex items-center gap-1"><Cpu className="w-3.5 h-3.5 text-apple-blue" /> Ресурсы</div>
                      <div className="text-sm font-semibold mt-1">{vpsSpec.vcpu} / {vpsSpec.ram}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-apple-gray flex items-center gap-1"><HardDrive className="w-3.5 h-3.5 text-apple-blue" /> Диск</div>
                      <div className="text-sm font-semibold mt-1">{vpsSpec.disk}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-apple-gray">БД (~{vpsSpec.rps} RPS)</div>
                      <div className="text-xs font-medium mt-1">{vpsSpec.dbConfig}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-apple-gray">Оценка сервера</div>
                      <div className="text-sm font-semibold text-emerald-600 mt-1">{vpsSpec.estCost}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Личный кабинет и Мой гараж */}
        <section id="garage" className="mb-12 bg-white/95 backdrop-blur-sm rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-2xl font-semibold text-apple-text flex items-center gap-2">
                <Car className="w-6 h-6 text-apple-blue" /> Мой гараж и подбор по авто
              </h2>
              <p className="text-sm text-apple-gray mt-1">
                Выберите авто, чтобы отфильтровать совместимые запчасти.
              </p>
            </div>
            {selectedCar && (
              <button
                onClick={() => setSelectedCar('')}
                className="text-xs font-medium text-apple-blue bg-blue-50 px-4 py-2 rounded-full self-start"
              >
                Сбросить ({selectedCar})
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mb-5">
            {['Audi A4', 'VW Tiguan', 'Skoda Octavia A7', 'VW Golf 7', 'VW Polo'].map((preset) => (
              <button
                key={preset}
                onClick={() => setSelectedCar(selectedCar === preset ? '' : preset)}
                className={`text-xs px-3.5 py-1.5 rounded-full font-medium transition ${
                  selectedCar === preset ? 'bg-apple-blue text-white' : 'bg-apple-bg text-apple-text hover:bg-gray-200'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddCar} className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5">
            <input type="text" required value={carBrand} onChange={(e) => setCarBrand(e.target.value)} placeholder="Марка (Audi)" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
            <input type="text" required value={carModel} onChange={(e) => setCarModel(e.target.value)} placeholder="Модель (A4)" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
            <input type="number" required value={carYear} onChange={(e) => setCarYear(e.target.value)} placeholder="Год" className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm" />
            <button type="submit" className="bg-apple-blue hover:bg-apple-blueHover text-white text-sm font-medium rounded-2xl py-2.5 px-4 flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Добавить авто
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {db.garage.map((c) => {
              const label = `${c.brand} ${c.model}`;
              const active = selectedCar === label;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedCar(active ? '' : label)}
                  className={`p-4 rounded-2xl border text-left transition flex items-center justify-between ${
                    active ? 'border-apple-blue bg-blue-50/50' : 'border-gray-200/70'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm">{c.brand} {c.model}</div>
                    <div className="text-xs text-apple-gray">Год: {c.year}</div>
                  </div>
                  {active && <Check className="w-4 h-4 text-apple-blue" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Карточки товаров */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredParts.map((part, idx) => (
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
                  <span className="text-xs font-mono text-apple-gray">{part.article}</span>
                </div>

                <h3 className="text-lg font-semibold text-apple-text leading-snug mb-2">{part.name}</h3>
                <p className="text-xs text-apple-gray mb-4">Подходит для: {part.compatibility}</p>

                <div className="mb-6">
                  <span className="text-[11px] text-apple-gray block mb-1">Кросс-номера (аналоги):</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(part.crosses || []).map((cross) => (
                      <span key={cross} className="text-[11px] bg-apple-bg text-apple-text px-2 py-0.5 rounded-md font-mono">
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
      </main>

      {/* Модальное окно входа и регистрации через Supabase Auth */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-xl relative">
            <button onClick={() => setAuthModalOpen(false)} className="absolute top-5 right-5 p-2 text-apple-gray rounded-full hover:bg-gray-100">
              <X className="w-5 h-5" />
            </button>

            <div className="flex gap-2 bg-apple-bg p-1 rounded-2xl mb-5 w-fit">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                  setAuthNotice('');
                }}
                className={`px-4 py-1.5 rounded-xl text-xs font-medium ${
                  authMode === 'login' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                }`}
              >
                Вход
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                  setAuthNotice('');
                }}
                className={`px-4 py-1.5 rounded-xl text-xs font-medium ${
                  authMode === 'register' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray'
                }`}
              >
                Регистрация
              </button>
            </div>

            <h2 className="text-2xl font-semibold mb-1">
              {authMode === 'login' ? 'Вход в аккаунт' : 'Создать аккаунт'}
            </h2>
            <p className="text-xs text-apple-gray mb-5">
              Авторизация через Supabase Auth. Роль подтягивается из базы.
            </p>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-xs">{authError}</div>
            )}
            {authNotice && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs">{authNotice}</div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full px-4 py-3 rounded-2xl bg-apple-bg text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Пароль (минимум 6 символов)"
                className="w-full px-4 py-3 rounded-2xl bg-apple-bg text-sm"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-apple-blue hover:bg-apple-blueHover disabled:bg-gray-300 text-white font-medium py-3 rounded-full transition"
              >
                {authLoading
                  ? 'Подождите...'
                  : authMode === 'login'
                  ? 'Войти'
                  : 'Зарегистрироваться'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Корзина */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-6 sm:p-8 flex flex-col justify-between shadow-2xl animate-fade-up">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-apple-blue" /> Корзина
                </h2>
                <button onClick={() => setCartOpen(false)} className="p-2 text-apple-gray rounded-full hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {createdDoc ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                  <h3 className="text-lg font-semibold mb-1">Заказ оформлен!</h3>
                  <p className="text-xs text-apple-gray mb-4">Документ: <strong>{createdDoc.doc_number}</strong></p>
                  <button
                    onClick={() => handlePrintInvoice(createdDoc)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium bg-blue-50 text-apple-blue px-4 py-2 rounded-full"
                  >
                    <Printer className="w-4 h-4" /> Распечатать накладную
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-20 text-center text-sm text-apple-gray">Корзина пуста.</div>
              ) : (
                <div className="mt-4 space-y-3 max-h-[60vh] overflow-y-auto">
                  {cart.map((item) => (
                    <div key={item.id} className="p-4 rounded-2xl bg-apple-bg flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-mono text-apple-blue">{item.article}</div>
                        <div className="text-sm font-medium">{item.name}</div>
                        <div className="text-xs text-apple-gray">{(item.price * item.quantity).toLocaleString('ru-RU')} ₽</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleUpdateQty(item.id, item.quantity - 1)} className="w-7 h-7 rounded-full bg-white font-semibold">-</button>
                        <span className="text-sm font-semibold w-5 text-center">{item.quantity}</span>
                        <button onClick={() => handleUpdateQty(item.id, item.quantity + 1)} disabled={item.quantity >= item.stock} className="w-7 h-7 rounded-full bg-white font-semibold disabled:opacity-40">+</button>
                        <button onClick={() => handleUpdateQty(item.id, 0)} className="p-1.5 text-apple-gray hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && !createdDoc && (
              <div className="pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-apple-gray">Итого:</span>
                  <span className="text-2xl font-semibold">{cartTotal.toLocaleString('ru-RU')} ₽</span>
                </div>
                <button
                  onClick={handleCheckout}
                  disabled={submittingOrder}
                  className="w-full bg-apple-blue hover:bg-apple-blueHover disabled:bg-gray-300 text-white font-medium py-3.5 rounded-full transition"
                >
                  {submittingOrder ? 'Сохраняем заказ...' : 'Оформить заказ и накладную'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}