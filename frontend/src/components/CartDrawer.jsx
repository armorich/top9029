import { useState } from 'react';
import axios from 'axios';
import { X, Trash2, ShoppingBag, CheckCircle2, FileText } from 'lucide-react';

export default function CartDrawer({ isOpen, onClose, cart, onUpdateQty, onClearCart, apiUrl, userEmail, onOrderSuccess }) {
  const [loading, setLoading] = useState(false);
  const [createdDoc, setCreatedDoc] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleCheckout = async () => {
    setLoading(true);
    setError('');
    try {
      const payload = {
        customer_email: userEmail || 'guest@autoparts.ru',
        items: cart.map((i) => ({ part_id: i.id, quantity: i.quantity })),
      };
      const res = await axios.post(`${apiUrl}/orders`, payload);
      setCreatedDoc(res.data);
      onClearCart();
      if (onOrderSuccess) onOrderSuccess();
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка при оформлении заказа');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex justify-end">
      <div className="bg-white w-full max-w-md h-full p-6 sm:p-8 flex flex-col justify-between shadow-2xl animate-fade-up">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <h2 className="text-xl font-semibold text-apple-text flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-apple-blue" /> Корзина
            </h2>
            <button
              onClick={() => {
                setCreatedDoc(null);
                onClose();
              }}
              className="p-2 text-apple-gray hover:text-apple-text rounded-full hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {createdDoc ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-apple-text mb-1">Заказ успешно оформлен!</h3>
              <p className="text-xs text-apple-gray mb-4">
                Сформирован первичный документ для склада и бухгалтерии:
              </p>
              <div className="inline-flex items-center gap-2 bg-blue-50 text-apple-blue font-mono text-sm px-4 py-2 rounded-xl font-semibold">
                <FileText className="w-4 h-4" /> {createdDoc.doc_number}
              </div>
              <p className="text-xs text-apple-gray mt-4">
                Остатки на складе автоматически обновлены.
              </p>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-20 text-center text-sm text-apple-gray">
              В корзине пока нет запчастей.
            </div>
          ) : (
            <div className="mt-4 space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.id} className="p-4 rounded-2xl bg-apple-bg flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-apple-blue">{item.article}</div>
                    <div className="text-sm font-medium text-apple-text line-clamp-1">{item.name}</div>
                    <div className="text-xs text-apple-gray mt-0.5">
                      {(item.price * item.quantity).toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                      className="w-7 h-7 rounded-full bg-white text-apple-text font-semibold shadow-sm hover:bg-gray-50"
                    >
                      -
                    </button>
                    <span className="text-sm font-semibold w-5 text-center">{item.quantity}</span>
                    <button
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                      className="w-7 h-7 rounded-full bg-white text-apple-text font-semibold shadow-sm hover:bg-gray-50 disabled:opacity-40"
                    >
                      +
                    </button>
                    <button
                      onClick={() => onUpdateQty(item.id, 0)}
                      className="p-1.5 text-apple-gray hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && !createdDoc && (
          <div className="pt-4 border-t border-gray-100">
            {error && <div className="text-xs text-red-600 mb-3">{error}</div>}
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-apple-gray">Итого к оплате:</span>
              <span className="text-2xl font-semibold text-apple-text">
                {totalAmount.toLocaleString('ru-RU')} ₽
              </span>
            </div>
            <button
              onClick={handleCheckout}
              disabled={loading}
              className="w-full bg-apple-blue hover:bg-apple-blueHover text-white font-medium py-3.5 rounded-full transition"
            >
              {loading ? 'Формируем заказ...' : 'Оформить заказ и накладную'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}