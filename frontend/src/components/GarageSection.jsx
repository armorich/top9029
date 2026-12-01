import { useState, useEffect } from 'react';
import axios from 'axios';
import { Car, Plus, Check } from 'lucide-react';

export default function GarageSection({ apiUrl, token, selectedCar, onSelectCar, onOpenAuth }) {
  const [cars, setCars] = useState([]);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2020');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!token) return;
    axios
      .get(`${apiUrl}/garage`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setCars(res.data))
      .catch(() => {});
  }, [apiUrl, token]);

  const handleAddCar = async (e) => {
    e.preventDefault();
    setMsg('');
    if (!token) {
      onOpenAuth();
      return;
    }
    try {
      const res = await axios.post(
        `${apiUrl}/garage`,
        { brand, model, year: Number(year) },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setCars([...cars, res.data]);
      setBrand('');
      setModel('');
      setMsg('Автомобиль добавлен в гараж');
    } catch (err) {
      setMsg(err.response?.data?.detail || 'Не удалось добавить авто');
    }
  };

  return (
    <section id="garage" className="mb-14 bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-apple-text flex items-center gap-2">
            <Car className="w-6 h-6 text-apple-blue" /> Мой гараж и подбор по авто
          </h2>
          <p className="text-sm text-apple-gray mt-1">
            Выберите авто, чтобы отфильтровать каталог только под совместимые детали.
          </p>
        </div>

        {selectedCar && (
          <button
            onClick={() => onSelectCar('')}
            className="text-xs font-medium text-apple-blue bg-blue-50 px-4 py-2 rounded-full hover:bg-blue-100 transition self-start"
          >
            Сбросить фильтр ({selectedCar})
          </button>
        )}
      </div>

      {/* Быстрый выбор популярных моделей даже без входа */}
      <div className="flex flex-wrap gap-2 mb-6">
        {['Audi A4', 'VW Tiguan', 'Skoda Octavia A7', 'VW Golf 7', 'VW Polo'].map((preset) => (
          <button
            key={preset}
            onClick={() => onSelectCar(selectedCar === preset ? '' : preset)}
            className={`text-xs px-3.5 py-1.5 rounded-full font-medium transition ${
              selectedCar === preset
                ? 'bg-apple-blue text-white'
                : 'bg-apple-bg text-apple-text hover:bg-gray-200/70'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      {token ? (
        <>
          <form onSubmit={handleAddCar} className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-6">
            <input
              type="text"
              required
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Марка (например, Audi)"
              className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue"
            />
            <input
              type="text"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Модель (например, A4)"
              className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue"
            />
            <input
              type="number"
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="Год"
              className="px-4 py-2.5 rounded-2xl bg-apple-bg text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue"
            />
            <button
              type="submit"
              className="bg-apple-blue hover:bg-apple-blueHover text-white text-sm font-medium rounded-2xl py-2.5 px-4 flex items-center justify-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" /> В гараж
            </button>
          </form>

          {msg && <p className="text-xs text-emerald-600 mb-4">{msg}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {cars.map((c) => {
              const label = `${c.brand} ${c.model}`;
              const active = selectedCar === label;
              return (
                <button
                  key={c.id}
                  onClick={() => onSelectCar(active ? '' : label)}
                  className={`p-4 rounded-2xl border text-left transition flex items-center justify-between ${
                    active
                      ? 'border-apple-blue bg-blue-50/50'
                      : 'border-gray-200/70 hover:border-gray-300'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm text-apple-text">
                      {c.brand} {c.model}
                    </div>
                    <div className="text-xs text-apple-gray">Год выпуска: {c.year}</div>
                  </div>
                  {active && <Check className="w-4 h-4 text-apple-blue" />}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="p-4 rounded-2xl bg-apple-bg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs text-apple-gray">
            Войдите в личный кабинет, чтобы сохранять свои авто в базу данных.
          </span>
          <button
            onClick={onOpenAuth}
            className="text-xs font-medium bg-white text-apple-text px-4 py-2 rounded-full shadow-sm hover:bg-gray-50 self-start sm:self-auto"
          >
            Войти в кабинет
          </button>
        </div>
      )}
    </section>
  );
}