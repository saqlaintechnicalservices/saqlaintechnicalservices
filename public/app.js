const state = {
  lang: 'ur',
  cities: [],
  items: [],
  selectedCity: null,
  token: null
};

const i18n = {
  ur: {
    searchTitle: 'قیمت تلاش کریں',
    cityLabel: 'شہر منتخب کریں',
    searchLabel: 'آئٹم تلاش کریں',
    reportTitle: 'اوور پرائسنگ رپورٹ کریں',
    reportHint: 'لوکیشن براہِ راست شیئر کرنے کیلئے براؤزر اجازت دے تو lat/lng خود شامل ہو جائے گا۔'
  },
  en: {
    searchTitle: 'Search Official Prices',
    cityLabel: 'Select city',
    searchLabel: 'Search item',
    reportTitle: 'Report Overpricing',
    reportHint: 'If browser location is allowed, lat/lng is attached automatically.'
  }
};

const citySelect = document.getElementById('citySelect');
const searchInput = document.getElementById('searchInput');
const results = document.getElementById('results');
const reportForm = document.getElementById('reportForm');

const applyI18n = () => {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ur' ? 'rtl' : 'ltr';
  document.getElementById('langToggle').textContent = state.lang === 'ur' ? 'English' : 'اردو';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = i18n[state.lang][el.dataset.i18n] || el.textContent;
  });
};

const fetchJSON = async (url, options = {}) => {
  const r = await fetch(url, options);
  if (!r.ok) throw new Error(await r.text());
  return r.json();
};

const loadCities = async () => {
  state.cities = await fetchJSON('/api/cities');
  citySelect.innerHTML = state.cities.map((c) => `<option value="${c.id}">${state.lang === 'ur' ? c.name_ur : c.name_en}</option>`).join('');
  state.selectedCity = state.cities[0]?.id;
};

const searchItems = async () => {
  state.selectedCity = Number(citySelect.value);
  const q = encodeURIComponent(searchInput.value.trim());
  const data = await fetchJSON(`/api/items?q=${q}&cityId=${state.selectedCity}&lang=${state.lang}`);
  results.innerHTML = data.map((item) => {
    const change = item.yesterday_price ? item.latest_price - item.yesterday_price : null;
    const delta = change === null ? '' : `<div class="muted">${state.lang === 'ur' ? 'کل کے مقابلے میں' : 'vs yesterday'}: ${change > 0 ? '+' : ''}${change.toFixed(2)}</div>`;
    return `
      <article class="result-item">
        <strong>${item.display_name}</strong>
        <div>${state.lang === 'ur' ? 'سرکاری قیمت' : 'Official Price'}: Rs ${item.latest_price ?? 'N/A'} / ${item.display_unit}</div>
        <div>${state.lang === 'ur' ? 'ذریعہ' : 'Source'}: ${item.source_label || 'N/A'}</div>
        ${delta}
      </article>
    `;
  }).join('') || `<p class="muted">${state.lang === 'ur' ? 'کوئی نتیجہ نہیں ملا' : 'No results found'}</p>`;
};

const getLocation = () => new Promise((resolve) => {
  if (!navigator.geolocation) return resolve({});
  navigator.geolocation.getCurrentPosition(
    (pos) => resolve({ location_lat: pos.coords.latitude, location_lng: pos.coords.longitude }),
    () => resolve({})
  );
});

reportForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(reportForm);
  const body = Object.fromEntries(formData.entries());
  body.city_id = Number(citySelect.value);

  const location = await getLocation();
  Object.assign(body, location);

  try {
    await fetchJSON('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    alert(state.lang === 'ur' ? 'شکایت کامیابی سے جمع ہوگئی۔' : 'Complaint submitted successfully.');
    reportForm.reset();
  } catch {
    alert(state.lang === 'ur' ? 'شکایت جمع نہ ہوسکی۔' : 'Failed to submit complaint.');
  }
});

document.getElementById('searchBtn').addEventListener('click', searchItems);
document.getElementById('langToggle').addEventListener('click', async () => {
  state.lang = state.lang === 'ur' ? 'en' : 'ur';
  applyI18n();
  await loadCities();
  await searchItems();
});

const adminLogin = async () => {
  const username = document.getElementById('adminUser').value;
  const password = document.getElementById('adminPass').value;

  try {
    const data = await fetchJSON('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    state.token = data.token;
    document.getElementById('adminPanel').classList.remove('hidden');
    await loadAnalytics();
    await loadAdminReports();
  } catch {
    alert('Admin login failed');
  }
};

const adminFetch = (url, options = {}) => fetchJSON(url, {
  ...options,
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${state.token}`,
    ...(options.headers || {})
  }
});

const loadAnalytics = async () => {
  const data = await adminFetch('/api/admin/analytics');
  document.getElementById('analytics').textContent = JSON.stringify(data, null, 2);
};

const loadAdminReports = async () => {
  const rows = await adminFetch('/api/admin/reports');
  const wrap = document.getElementById('adminReports');
  wrap.innerHTML = rows.map((r) => `
    <div class="result-item">
      <strong>#${r.id}</strong> | ${r.city_ur} | ${r.item_ur || '-'}
      <div>${r.complaint_text}</div>
      <div class="muted">${r.area || 'Unknown'} | ${r.status}</div>
      <button class="btn" onclick="verifyReport(${r.id}, 'verified')">Verify</button>
      <button class="btn ghost" onclick="verifyReport(${r.id}, 'rejected')">Reject</button>
    </div>
  `).join('');
};

window.verifyReport = async (id, status) => {
  await adminFetch(`/api/admin/reports/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
  await loadAdminReports();
};

document.getElementById('adminLoginBtn').addEventListener('click', adminLogin);

(async () => {
  applyI18n();
  await loadCities();
  await searchItems();
})();
