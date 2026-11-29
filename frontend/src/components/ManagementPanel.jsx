import { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart3, PackagePlus, Shield } from 'lucide-react';

export default function ManagementPanel({ apiUrl, token, userRole, onPartCreated }) {
  const [stats, setStats] = useState(null);
  const [article, setArticle] = useState('');
  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [compatibility, setCompatibility] = useState('');
  const [crossesText, setCrossesText] = useState('');
  const [feedback, setFeedback] = useState('');

  const isAdmin = userRole === 'admin';
  const canManageWarehouse = userRole === 'warehouse' || userRole === 'admin';

  useEffect(() => {
    if (!token || !isAdmin) return;
    axios
      .get(`${apiUrl}/admin/stats`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, [apiUrl, token, isAdmin]);

  if (!canManageWarehouse) return null;

  const handleCreatePart = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const crosses = crossesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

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
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setFeedback('Запчасть и кросс-номера добавлены в БД');
      setArticle('');
      setBrand('');
      setName('');
      setPrice('');
      setCompatibility('');
      setCrossesText('');
      if (onPartCreated) onPartCreated();
    } catch (err) {
      setFeedback(err.response?.data?.detail || 'Ошибка при добавлении позиции');
    }
  };

  return (
    <section id="admin" className="mb-14 bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
      <div className="flex items-center gap-2 mb-6">
        <Shield className="w-6 h-6 text-apple-blue" />
        <h2 className="text-2xl font-semibold text-apple-text">
          {isAdmin ? 'Админ-панель и статистика' : 'Кабинет складского отдела'}
        </h2>
        <span className="text-xs uppercase font-semibold bg-blue-50 text-apple-blue px-3 py-1 rounded-full">
          {userRole}
        </span>
      </div>

      {/* Статистика только для роли admin */}
      {isAdmin && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="p-5 rounded-2xl bg-apple-bg">
            <div className="text-xs text-apple-gray flex items-center gap-1.5 mb-1">
              <BarChart3 className="w-4 h-4" /> Позиций в каталоге
            </div>
            <div className="text-2xl font-semibold text-apple-text">{stats.total_parts}</div>
          </div>
          <div className="p-5 rounded-2xl bg-apple-bg">
            <div className="text-xs text-apple-gray mb-1">Зарегистрировано пользователей</div>
            <div className="text-2xl font-semibold text-apple-text">{stats.total_users}</div>
          </div>
          <div className="p-5 rounded-2xl bg-apple-bg">
            <div className="text-xs text-apple-gray mb-1">Стоимость остатков на складе</div>
            <div className="text-2xl font-semibold text-apple-text">
              {Number(stats.total_inventory_value).toLocaleString('ru-RU')} ₽
            </div>
          </div>
        </div>
      )}

      {/* Форма добавления запчасти для склада и админа */}
      <h3 className="text-base font-semibold text-apple-text flex items-center gap-2 mb-4">
        <PackagePlus className="w-4 h-4 text-apple-blue" /> Добавить запчасть и кросс-номера
      </h3>

      {feedback && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-medium">
          {feedback}
        </div>
      )}

      <form onSubmit={handleCreatePart} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <input
          type="text"
          required
          value={article}
          onChange={(e) => setArticle(e.target.value)}
          placeholder="Артикул (например, 06L115562B)"
          className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
        />
        <input
          type="text"
          required
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          placeholder="Бренд (например, BOSCH)"
          className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
        />
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Название детали"
          className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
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
          placeholder="Остаток на складе, шт."
          className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
        />
        <input
          type="text"
          value={compatibility}
          onChange={(e) => setCompatibility(e.target.value)}
          placeholder="Совместимость (Audi A4, VW Tiguan)"
          className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm"
        />
        <input
          type="text"
          value={crossesText}
          onChange={(e) => setCrossesText(e.target.value)}
          placeholder="Кросс-номера через запятую (OC977/1, HU6013z)"
          className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm sm:col-span-2"
        />
        <button
          type="submit"
          className="bg-apple-blue hover:bg-apple-blueHover text-white text-sm font-medium rounded-2xl py-2.5 px-5 transition"
        >
          Сохранить в каталог
        </button>
      </form>
    </section>
  );
}