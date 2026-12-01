const DB_KEY = 'autoparts_github_pages_db_v1';

export const INITIAL_DB = {
  parts: [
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
      stock: 6,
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
    },
  ],
  users: [
    {
      id: 'u-admin-1',
      email: 'admin@autoparts.demo',
      role: 'admin',
      created_at: '01.12.2026',
    },
    {
      id: 'u-warehouse-1',
      email: 'sklad@autoparts.demo',
      role: 'warehouse',
      created_at: '01.12.2026',
    },
    {
      id: 'u-client-1',
      email: 'client@autoparts.demo',
      role: 'customer',
      created_at: '01.12.2026',
    },
  ],
  garage: [
    { id: 1, brand: 'Audi', model: 'A4', year: 2020 },
  ],
  orders: [
    {
      id: 1,
      doc_number: 'УПД-2026-0001',
      customer_email: 'client@autoparts.demo',
      total_amount: 10750,
      status: 'packed',
      created_at: '01.12.2026 12:30',
      items: [
        { article: '06L115562B', name: 'Фильтр масляный двигателя 1.8 / 2.0 TSI', quantity: 1, price: 1850 },
        { article: '13046072932', name: 'Комплект передних тормозных колодок Ceramic', quantity: 1, price: 8900 },
      ],
    },
  ],
  metrics: {
    total_requests: 128,
    unique_visitors: 19,
    avg_response_ms: 11.4,
  },
};

export function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      localStorage.setItem(DB_KEY, JSON.stringify(INITIAL_DB));
      return structuredClone(INITIAL_DB);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

export function saveDb(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {}
}

export function resetDb() {
  localStorage.setItem(DB_KEY, JSON.stringify(INITIAL_DB));
  return structuredClone(INITIAL_DB);
}