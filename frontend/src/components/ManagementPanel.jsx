import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  BarChart3, Package, FileText, Users, Server, Plus, Printer, Cpu, HardDrive
} from 'lucide-react';

export default function ManagementPanel({ apiUrl, token, userRole, parts, onRefreshCatalog }) {
  const isAdmin = userRole === 'admin';
  const canManageWarehouse = userRole === 'warehouse' || userRole === 'admin';

  const [activeTab, setActiveTab] = useState(isAdmin ? 'dashboard' : 'warehouse');
  const [dashboard, setDashboard] = useState(null);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);

  // Поля добавления нового товара
  const [article, setArticle] = useState('');
  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [compatibility, setCompatibility] = useState('');
  const [crossesText, setCrossesText] = useState('');
  const [feedback, setFeedback] = useState('');

  // Параметры интерактивного калькулятора VPS
  const [dailyVisitors, setDailyVisitors] = useState(1500);
  const [catalogSize, setCatalogSize] = useState(5000);

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const loadCRMData = useCallback(async () => {
    if (!token || !canManageWarehouse) return;
    try {
      const ordersRes = await axios.get(`${apiUrl}/orders`, authHeaders);
      setOrders(ordersRes.data);

      if (isAdmin) {
        const [dashRes, usersRes] = await Promise.all([
          axios.get(`${apiUrl}/admin/dashboard`, authHeaders),
          axios.get(`${apiUrl}/admin/users`, authHeaders),
        ]);
        setDashboard(dashRes.data);
        setUsers(usersRes.data);
      }
    } catch {
      // Игнорируем при офлайн-режиме
    }
  }, [apiUrl, token, isAdmin, canManageWarehouse]);

  useEffect(() => {
    loadCRMData();
  }, [loadCRMData]);

  if (!canManageWarehouse) return null;

  const handleCreatePart = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const crosses = crossesText.split(',').map((s) => s.trim()).filter(Boolean);
      await axios.post(
        `${apiUrl}/parts`,
        {
          article,
          brand,
          name,
          price: Number(price),
          stock: Number(stock),
          compatibility,
          crosses,
        },
        authHeaders
      );
      setFeedback('Позиция оприходована на склад');
      setArticle('');
      setBrand('');
      setName('');
      setPrice('');
      setCompatibility('');
      setCrossesText('');
      if (onRefreshCatalog) onRefreshCatalog();
      loadCRMData();
    } catch (err) {
      setFeedback(err.response?.data?.detail || 'Ошибка при добавлении позиции');
    }
  };

  const handleUpdateStock = async (partId, newStock) => {
    try {
      await axios.patch(`${apiUrl}/parts/${partId}/stock`, { stock: Math.max(0, newStock) }, authHeaders);
      if (onRefreshCatalog) onRefreshCatalog();
      loadCRMData();
    } catch {
  
  };}

  const handleStatusChange = async (orderId, status) => {
    try {
      await axios.patch(`${apiUrl}/orders/${orderId}/status`, { status }, authHeaders);
      loadCRMData();
    } catch {}
  };

  const handleRoleChange = async (userId, role) => {
    try {
      await axios.patch(`${apiUrl}/admin/users/${userId}/role`, { role }, authHeaders);
      loadCRMData();
    } catch {}
  };

  // Печать товарной накладной (УПД) в новом окне
  const handlePrintInvoice = (order) => {
    const win = window.open('', '_blank', 'width=800,height=600');
    if (!win) return;
    const rowsHtml = order.items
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
      <p>Дата: ${order.created_at} | Покупатель: ${order.customer_email}</p>
      <table><thead><tr><th>№</th><th>Артикул</th><th>Наименование</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead>
      <tbody>${rowsHtml}</tbody></table>
      <h3>Итого к оплате: ${order.total_amount.toLocaleString('ru-RU')} ₽</h3>
      <script>window.print();</script></body></html>
    `);
    win.document.close();
  };

  // Расчет параметров VPS под нагрузку
  const calculateVPS = () => {
    const rps = Math.max(1, Math.ceil((dailyVisitors * 12) / 86400));
    if (dailyVisitors <= 2000 && catalogSize <= 20000) {
      return {
        tier: 'Start MVP (Базовый)',
        vcpu: '2 vCPU (AMD EPYC / Xeon)',
        ram: '2 GB DDR4',
        disk: '30 GB NVMe SSD',
        dbConfig: 'PostgreSQL 16 (shared_buffers = 512MB, max_connections = 50)',
        rps,
        estCost: '~450 – 650 ₽ / мес',
      };
    }
    if (dailyVisitors <= 15000 && catalogSize <= 200000) {
      return {
        tier: 'Business Growth (Оптимальный)',
        vcpu: '4 vCPU',
        ram: '8 GB DDR4',
        disk: '80 GB NVMe SSD + Daily Backup',
        dbConfig: 'PostgreSQL 16 + PgBouncer + GIN-индексы на кросс-номера',
        rps,
        estCost: '~1 400 – 2 100 ₽ / мес',
      };
    }
    return {
      tier: 'HighLoad Enterprise (Кластер)',
      vcpu: '8+ vCPU',
      ram: '16–32 GB DDR4',
      disk: '200 GB NVMe RAID-10',
      dbConfig: 'PostgreSQL Primary + Read Replica + Redis кэш артикулов',
      rps,
      estCost: 'от 4 500 ₽ / мес',
    };
  };

  const vpsSpec = calculateVPS();

  return (
    <section id="admin" className="mb-14 bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-apple-blue">
            {isAdmin ? 'AutoParts CRM & ERP' : 'Складской терминал'}
          </span>
          <h2 className="text-2xl font-semibold text-apple-text mt-0.5">
            {isAdmin ? 'Центр управления бизнесом' : 'Учет товаров и сборка заказов'}
          </h2>
        </div>

        {/* Навигация по вкладкам CRM */}
        <div className="flex flex-wrap gap-1.5 bg-apple-bg p-1.5 rounded-2xl">
          {isAdmin && (
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                activeTab === 'dashboard' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray hover:text-apple-text'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> Бухгалтерия
            </button>
          )}
          <button
            onClick={() => setActiveTab('warehouse')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
              activeTab === 'warehouse' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray hover:text-apple-text'
            }`}
          >
            <Package className="w-3.5 h-3.5" /> Склад ({parts.length})
          </button>
          <button
            onClick={() => setActiveTab('docs')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
              activeTab === 'docs' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray hover:text-apple-text'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Документы ({orders.length})
          </button>
          {isAdmin && (
            <>
              <button
                onClick={() => setActiveTab('crm')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'crm' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray hover:text-apple-text'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> Клиенты и роли
              </button>
              <button
                onClick={() => setActiveTab('vps')}
                className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
                  activeTab === 'vps' ? 'bg-white text-apple-text shadow-sm' : 'text-apple-gray hover:text-apple-text'
                }`}
              >
                <Server className="w-3.5 h-3.5" /> Нагрузка и VPS
              </button>
            </>
          )}
        </div>
      </div>

      {/* ВКЛАДКА 1: БУХГАЛТЕРИЯ И ДАШБОРД */}
      {activeTab === 'dashboard' && isAdmin && dashboard && (
        <div className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="p-5 rounded-2xl bg-apple-bg">
              <div className="text-xs text-apple-gray mb-1">Валовая выручка (по УПД)</div>
              <div className="text-2xl font-semibold text-apple-text">
                {Number(dashboard.accounting.revenue).toLocaleString('ru-RU')} ₽
              </div>
              <div className="text-[11px] text-emerald-600 mt-1">
                Заказов закрыто: {dashboard.accounting.orders_count}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-apple-bg">
              <div className="text-xs text-apple-gray mb-1">Расчетная прибыль (маржа 28%)</div>
              <div className="text-2xl font-semibold text-emerald-600">
                {Number(dashboard.accounting.estimated_profit).toLocaleString('ru-RU')} ₽
              </div>
              <div className="text-[11px] text-apple-gray mt-1">
                Средний чек: {Number(dashboard.accounting.avg_check).toLocaleString('ru-RU')} ₽
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-apple-bg">
              <div className="text-xs text-apple-gray mb-1">Товарный запас на складе</div>
              <div className="text-2xl font-semibold text-apple-text">
                {Number(dashboard.accounting.inventory_value).toLocaleString('ru-RU')} ₽
              </div>
              <div className="text-[11px] text-apple-gray mt-1">
                Уникальных SKU: {dashboard.accounting.parts_count}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-apple-bg">
              <div className="text-xs text-apple-gray mb-1">Клиентская база CRM</div>
              <div className="text-2xl font-semibold text-apple-text">
                {dashboard.accounting.users_count} чел.
              </div>
              <div className="text-[11px] text-apple-blue mt-1">Защита БД: UUID + RBAC</div>
            </div>
          </div>
        </div>
      )}

      {/* ВКЛАДКА 2: СКЛАД И ТОВАРЫ */}
      {activeTab === 'warehouse' && (
        <div className="pt-6 space-y-8">
          <div>
            <h3 className="text-sm font-semibold text-apple-text flex items-center gap-1.5 mb-3">
              <Plus className="w-4 h-4 text-apple-blue" /> Приход новой позиции на склад
            </h3>
            {feedback && (
              <div className="mb-3 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-medium">
                {feedback}
              </div>
            )}
            <form onSubmit={handleCreatePart} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={article}
                onChange={(e) => setArticle(e.target.value)}
                placeholder="Артикул"
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
              />
              <input
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Бренд"
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
              />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Наименование запчасти"
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm sm:col-span-2"
              />
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Цена, ₽"
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
              />
              <input
                type="number"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="Кол-во, шт."
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
              />
              <input
                type="text"
                value={compatibility}
                onChange={(e) => setCompatibility(e.target.value)}
                placeholder="Авто (Audi A4, VW Tiguan)"
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
              />
              <input
                type="text"
                value={crossesText}
                onChange={(e) => setCrossesText(e.target.value)}
                placeholder="Кроссы (OC977/1, HU6013z)"
                className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
              />
              <button
                type="submit"
                className="bg-apple-blue hover:bg-apple-blueHover text-white text-sm font-medium rounded-2xl py-2.5 px-5 transition sm:col-span-2 lg:col-span-4"
              >
                Оприходовать позицию
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-apple-gray">
                  <th className="py-3 font-medium">Артикул</th>
                  <th className="py-3 font-medium">Бренд / Название</th>
                  <th className="py-3 font-medium">Цена</th>
                  <th className="py-3 font-medium">Остаток на складе</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {parts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 font-mono text-xs text-apple-blue">{p.article}</td>
                    <td className="py-3">
                      <span className="font-medium text-apple-text">{p.brand}</span> — {p.name}
                    </td>
                    <td className="py-3 font-medium">{Number(p.price).toLocaleString('ru-RU')} ₽</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleUpdateStock(p.id, p.stock - 1)}
                          className="w-7 h-7 rounded-full bg-apple-bg hover:bg-gray-200 font-semibold"
                        >
                          -
                        </button>
                        <span className="w-8 text-center font-semibold">{p.stock}</span>
                        <button
                          onClick={() => handleUpdateStock(p.id, p.stock + 1)}
                          className="w-7 h-7 rounded-full bg-apple-bg hover:bg-gray-200 font-semibold"
                        >
                          +
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ВКЛАДКА 3: ДОКУМЕНТООБОРОТ И ЗАКАЗЫ */}
      {activeTab === 'docs' && (
        <div className="pt-6 overflow-x-auto">
          {orders.length === 0 ? (
            <p className="text-sm text-apple-gray py-6">Пока нет оформленных заказов и накладных.</p>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-apple-gray">
                  <th className="py-3 font-medium">Документ</th>
                  <th className="py-3 font-medium">Дата</th>
                  <th className="py-3 font-medium">Клиент</th>
                  <th className="py-3 font-medium">Сумма</th>
                  <th className="py-3 font-medium">Статус сборки</th>
                  <th className="py-3 font-medium text-right">Печать УПД</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 font-mono text-xs font-semibold text-apple-text">{o.doc_number}</td>
                    <td className="py-3 text-xs text-apple-gray">{o.created_at}</td>
                    <td className="py-3 text-xs">{o.customer_email}</td>
                    <td className="py-3 font-semibold">{Number(o.total_amount).toLocaleString('ru-RU')} ₽</td>
                    <td className="py-3">
                      <select
                        value={o.status}
                        onChange={(e) => handleStatusChange(o.id, e.target.value)}
                        className="bg-apple-bg text-xs font-medium px-3 py-1.5 rounded-xl focus:outline-none"
                      >
                        <option value="new">Новый заказ</option>
                        <option value="packed">Собран складом</option>
                        <option value="completed">Выдан / Закрыт</option>
                      </select>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => handlePrintInvoice(o)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-apple-blue bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full transition"
                      >
                        <Printer className="w-3.5 h-3.5" /> Накладная
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ВКЛАДКА 4: CRM И УПРАВЛЕНИЕ РОЛЯМИ */}
      {activeTab === 'crm' && isAdmin && (
        <div className="pt-6 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-apple-gray">
                <th className="py-3 font-medium">Email пользователя</th>
                <th className="py-3 font-medium">Дата регистрации</th>
                <th className="py-3 font-medium">Авто в гараже</th>
                <th className="py-3 font-medium">Уровень доступа (RBAC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 font-medium text-apple-text">{u.email}</td>
                  <td className="py-3 text-xs text-apple-gray">{u.created_at}</td>
                  <td className="py-3 text-xs">{u.cars_count} шт.</td>
                  <td className="py-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="bg-apple-bg text-xs font-medium px-3 py-1.5 rounded-xl"
                    >
                      <option value="customer">Покупатель (Customer)</option>
                      <option value="warehouse">Складской отдел (Warehouse)</option>
                      <option value="admin">Администратор (Admin)</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ВКЛАДКА 5: ЗАГРУЖЕННОСТЬ СИСТЕМЫ И КАЛЬКУЛЯТОР VPS */}
      {activeTab === 'vps' && isAdmin && (
        <div className="pt-6 space-y-6">
          {/* Живая телеметрия текущего сервера */}
          {dashboard && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-apple-bg">
                <div className="text-[11px] text-apple-gray">Запросов к API</div>
                <div className="text-xl font-semibold text-apple-text mt-1">
                  {dashboard.telemetry.total_requests}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-apple-bg">
                <div className="text-[11px] text-apple-gray">Уникальных сессий</div>
                <div className="text-xl font-semibold text-apple-text mt-1">
                  {dashboard.telemetry.unique_visitors}
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-apple-bg">
                <div className="text-[11px] text-apple-gray">Средний отклик БД</div>
                <div className="text-xl font-semibold text-emerald-600 mt-1">
                  {dashboard.telemetry.avg_response_ms} мс
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-apple-bg">
                <div className="text-[11px] text-apple-gray">Аптайм сервера</div>
                <div className="text-xl font-semibold text-apple-text mt-1">
                  {dashboard.telemetry.uptime_seconds} сек.
                </div>
              </div>
            </div>
          )}

          {/* Интерактивный калькулятор конфигурации VPS */}
          <div className="p-6 rounded-3xl bg-apple-bg border border-gray-200/70">
            <h3 className="text-base font-semibold text-apple-text mb-1">
              Калькулятор конфигурации VPS под поток магазина
            </h3>
            <p className="text-xs text-apple-gray mb-6">
              Двигайте ползунки, чтобы рассчитать требования к серверу для PostgreSQL и FastAPI.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <div className="flex justify-between text-xs font-medium mb-2">
                  <span>Посетителей в сутки (DAU):</span>
                  <span className="text-apple-blue font-semibold">{dailyVisitors.toLocaleString('ru-RU')} чел.</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="50000"
                  step="200"
                  value={dailyVisitors}
                  onChange={(e) => setDailyVisitors(Number(e.target.value))}
                  className="w-full accent-apple-blue"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium mb-2">
                  <span>Объем базы артикулов и кроссов:</span>
                  <span className="text-apple-blue font-semibold">{catalogSize.toLocaleString('ru-RU')} SKU</span>
                </div>
                <input
                  type="range"
                  min="1000"
                  max="500000"
                  step="1000"
                  value={catalogSize}
                  onChange={(e) => setCatalogSize(Number(e.target.value))}
                  className="w-full accent-apple-blue"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <div className="text-[11px] text-apple-gray flex items-center gap-1">
                  <Cpu className="w-3.5 h-3.5 text-apple-blue" /> Конфигурация ({vpsSpec.tier})
                </div>
                <div className="text-sm font-semibold text-apple-text mt-1">
                  {vpsSpec.vcpu} / {vpsSpec.ram}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-apple-gray flex items-center gap-1">
                  <HardDrive className="w-3.5 h-3.5 text-apple-blue" /> Дисковая подсистема
                </div>
                <div className="text-sm font-semibold text-apple-text mt-1">{vpsSpec.disk}</div>
              </div>
              <div>
                <div className="text-[11px] text-apple-gray">Архитектура БД (пик ~{vpsSpec.rps} RPS)</div>
                <div className="text-xs font-medium text-apple-text mt-1">{vpsSpec.dbConfig}</div>
              </div>
              <div>
                <div className="text-[11px] text-apple-gray">Бюджет инфраструктуры</div>
                <div className="text-sm font-semibold text-emerald-600 mt-1">{vpsSpec.estCost}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}