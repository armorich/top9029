import { useState } from 'react';
import axios from 'axios';
import { X, Lock, Mail } from 'lucide-react';

export default function AuthModal({ isOpen, onClose, apiUrl, onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        await axios.post(`${apiUrl}/auth/register`, { email, password });
        setIsRegister(false);
        setError('Аккаунт создан! Теперь войдите с этими данными.');
      } else {
        const formData = new URLSearchParams();
        formData.append('username', email);
        formData.append('password', password);

        const res = await axios.post(`${apiUrl}/auth/login`, formData, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
        localStorage.setItem('token', res.data.access_token);
        onLoginSuccess(res.data);
        onClose();
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка авторизации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-xl border border-gray-100 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-apple-gray hover:text-apple-text rounded-full hover:bg-gray-100"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-2xl font-semibold text-apple-text mb-2">
          {isRegister ? 'Создать аккаунт' : 'Вход в аккаунт'}
        </h2>
        <p className="text-sm text-apple-gray mb-6">
          {isRegister
            ? 'Сохраняйте автомобили в гараж и быстро подбирайте запчасти.'
            : 'Войдите, чтобы открыть личный кабинет или панель управления.'}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-blue-50 text-apple-blue text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-apple-gray mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-apple-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-apple-bg text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-apple-gray mb-1">Пароль</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-apple-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-apple-bg text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-apple-blue hover:bg-apple-blueHover text-white font-medium py-3 rounded-full transition disabled:opacity-50"
          >
            {loading ? 'Подождите...' : isRegister ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="text-xs text-apple-blue hover:underline"
          >
            {isRegister ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
          </button>
        </div>
      </div>
    </div>
  );
}