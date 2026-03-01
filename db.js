const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, 'qeemat.json');

const hash = (v) => crypto.createHash('sha256').update(v).digest('hex');

const createSeed = () => {
  const cities = [
    { id: 1, name_en: 'Karachi', name_ur: 'کراچی', province: 'Sindh' },
    { id: 2, name_en: 'Lahore', name_ur: 'لاہور', province: 'Punjab' },
    { id: 3, name_en: 'Islamabad', name_ur: 'اسلام آباد', province: 'ICT' },
    { id: 4, name_en: 'Peshawar', name_ur: 'پشاور', province: 'KPK' },
    { id: 5, name_en: 'Quetta', name_ur: 'کوئٹہ', province: 'Balochistan' }
  ];

  const categories = [
    { id: 1, name_en: 'Vegetables', name_ur: 'سبزیاں' },
    { id: 2, name_en: 'Fruits', name_ur: 'پھل' },
    { id: 3, name_en: 'Grocery', name_ur: 'کریانہ' },
    { id: 4, name_en: 'Meat & Dairy', name_ur: 'گوشت اور ڈیری' },
    { id: 5, name_en: 'Fuel & Utilities', name_ur: 'ایندھن اور یوٹیلیٹی' },
    { id: 6, name_en: 'Medicines', name_ur: 'ادویات' },
    { id: 7, name_en: 'Transport', name_ur: 'ٹرانسپورٹ' },
    { id: 8, name_en: 'Mobile & Education', name_ur: 'موبائل اور تعلیم' },
    { id: 9, name_en: 'Services', name_ur: 'خدمات' }
  ];

  const items = [
    ['Potato', 'آلو', 'kg', 'کلو', 1], ['Onion', 'پیاز', 'kg', 'کلو', 1],
    ['Banana', 'کیلا', 'dozen', 'درجن', 2], ['Wheat Flour (Atta)', 'آٹا', 'kg', 'کلو', 3],
    ['Sugar (Cheeni)', 'چینی', 'kg', 'کلو', 3], ['Rice (Chawal)', 'چاول', 'kg', 'کلو', 3],
    ['Lentils (Daal)', 'دال', 'kg', 'کلو', 3], ['Chicken Meat', 'مرغی گوشت', 'kg', 'کلو', 4],
    ['Milk', 'دودھ', 'liter', 'لیٹر', 4], ['Eggs', 'انڈے', 'dozen', 'درجن', 4],
    ['Petrol', 'پیٹرول', 'liter', 'لیٹر', 5], ['Diesel', 'ڈیزل', 'liter', 'لیٹر', 5],
    ['Electricity', 'بجلی', 'unit', 'یونٹ', 5], ['Gas', 'گیس', 'unit', 'یونٹ', 5],
    ['Electrician Service', 'الیکٹریشن سروس', 'visit', 'وزٹ', 9],
    ['Plumber Service', 'پلمبر سروس', 'visit', 'وزٹ', 9], ['Barber Haircut', 'حجامت', 'service', 'سروس', 9]
  ].map((it, i) => ({ id: i + 1, name_en: it[0], name_ur: it[1], unit_en: it[2], unit_ur: it[3], category_id: it[4] }));

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const fmt = (d) => d.toISOString().slice(0, 10);

  const prices = [];
  let pid = 1;
  for (const city of cities) {
    for (const item of items) {
      const base = 100 + (item.id * 25) + (city.id * 3);
      prices.push({ id: pid++, city_id: city.id, item_id: item.id, price: base - 3, source_label: 'DC Office / Government Rate List', source_url: 'https://example.gov.pk/rates', effective_date: fmt(yesterday) });
      prices.push({ id: pid++, city_id: city.id, item_id: item.id, price: base, source_label: 'DC Office / Government Rate List', source_url: 'https://example.gov.pk/rates', effective_date: fmt(today) });
    }
  }

  return {
    counters: { report: 1 },
    admins: [{ id: 1, username: 'admin', password_hash: hash('admin123'), role: 'admin' }],
    cities,
    categories,
    items,
    prices,
    searches: [],
    reports: []
  };
};

const readDb = () => {
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeed();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
};

const writeDb = (db) => fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));

module.exports = { DB_PATH, readDb, writeDb, hash };
