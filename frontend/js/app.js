/**
 * ⚡ VoltNav - Core Application Logic & State Management
 * Connects Frontend UI to Backend REST API with real-time Kaggle dataset telemetry
 */

const AppState = {
  page: 1,
  limit: 18,
  totalStations: 0,
  totalPages: 1,
  filters: {
    q: '',
    city: 'all',
    state: 'all',
    charger_type: 'all',
    status: 'all',
    sort_by: 'default'
  },
  userLocation: null,
  activeView: 'cards', // 'cards' or 'table'
  selectedStationId: null
};

// 1. Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initFilterControls();
  initViewToggles();
  initModal();
  loadStats();
  loadFilterDropdowns();
  loadStations();
  initHeroSearch();
  initSlotMonitor();

  // Periodic polling for dynamic slot simulation updates
  setInterval(refreshDynamicSlots, 20000);
});

// 2. Navigation & Smooth Tab Scrolling
function initNavigation() {
  const navLinks = document.querySelectorAll('.nav-link');
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('href').substring(1);
      const targetSection = document.getElementById(targetId);

      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      if (targetSection) {
        targetSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Mobile menu toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
      const navLinksContainer = document.querySelector('.nav-links');
      if (navLinksContainer) {
        const isHidden = window.getComputedStyle(navLinksContainer).display === 'none';
        navLinksContainer.style.display = isHidden ? 'flex' : 'none';
        navLinksContainer.style.flexDirection = 'column';
        navLinksContainer.style.position = 'absolute';
        navLinksContainer.style.top = '70px';
        navLinksContainer.style.left = '20px';
        navLinksContainer.style.right = '20px';
        navLinksContainer.style.background = 'var(--bg-surface)';
        navLinksContainer.style.padding = '16px';
        navLinksContainer.style.borderRadius = 'var(--radius-md)';
        navLinksContainer.style.boxShadow = '0 10px 30px rgba(0,0,0,0.8)';
      }
    });
  }

  // Geolocation trigger in nav
  const geoBtn = document.getElementById('geo-btn');
  if (geoBtn) {
    geoBtn.addEventListener('click', () => {
      if (typeof handleUserLocation === 'function') {
        handleUserLocation();
      }
    });
  }

  // Geolocation callback
  window.onUserLocationFound = (lat, lon) => {
    AppState.userLocation = { lat, lon };
    const sortDistOpt = document.getElementById('sort-distance-opt');
    if (sortDistOpt) {
      sortDistOpt.disabled = false;
      sortDistOpt.textContent = "Nearest Distance (GPS Active)";
    }
    AppState.filters.sort_by = 'distance';
    const sortSelect = document.getElementById('filter-sort');
    if (sortSelect) sortSelect.value = 'distance';
    loadStations();
  };
}

let cachedStatsData = null;

// 3. Load Overview Dashboard Statistics
async function loadStats() {
  try {
    let data;
    if (window.VoltNavData) {
      data = await VoltNavData.getStats();
    } else {
      const res = await fetch('/api/stats');
      data = await res.json();
    }
    cachedStatsData = data;

    animateCounter('stat-total-stations', data.total_stations, 1200);
    animateCounter('stat-available-slots', data.available_slots, 1200);
    animateCounter('stat-total-slots', data.total_slots, 1200);
    
    const utilEl = document.getElementById('stat-utilization');
    if (utilEl) utilEl.textContent = `${data.utilization_rate}%`;

    initPastelDirectory(data);

  } catch (err) {
    console.error("Failed to load statistics:", err);
  }
}

// Crisp vector company emblems/symbols for each Indian EV operator
function getOperatorLogoSvg(operatorName) {
  const op = (operatorName || '').toLowerCase();

  if (op.includes('tata')) {
    // Tata Power EZ Charge emblem
    return `<svg viewBox="0 0 64 64" aria-label="Tata Power">
      <ellipse cx="32" cy="25" rx="22" ry="13" fill="none" stroke="#1d4ed8" stroke-width="4"/>
      <path d="M18 22 C24 17, 40 17, 46 22 M32 20 L32 37" stroke="#1d4ed8" stroke-width="4" stroke-linecap="round" fill="none"/>
      <text x="32" y="51" text-anchor="middle" font-family="Inter,sans-serif" font-size="11" font-weight="800" fill="#1d4ed8">TATA</text>
      <rect x="16" y="54" width="32" height="3" rx="1.5" fill="#10b981"/>
    </svg>`;
  }

  if (op.includes('iocl')) {
    // IndianOil circular orange & navy emblem
    return `<svg viewBox="0 0 64 64" aria-label="IOCL Green">
      <circle cx="32" cy="30" r="21" fill="none" stroke="#ea580c" stroke-width="5"/>
      <rect x="8" y="24" width="48" height="12" rx="2" fill="#1e3a8a"/>
      <text x="32" y="33" text-anchor="middle" font-family="Inter,sans-serif" font-size="9" font-weight="800" fill="#ffffff">IOCL</text>
      <circle cx="48" cy="48" r="5" fill="#16a34a"/>
    </svg>`;
  }

  if (op.includes('ather')) {
    // Ather Grid clean black & green geometric A-symbol
    return `<svg viewBox="0 0 64 64" aria-label="Ather Grid">
      <rect x="6" y="6" width="52" height="52" rx="10" fill="#0f172a"/>
      <path d="M32 15 L46 46 L39 46 L32 30 L25 46 L18 46 Z" fill="#ffffff"/>
      <rect x="24" y="38" width="16" height="4" rx="2" fill="#22c55e"/>
    </svg>`;
  }

  if (op.includes('hpcl') || op === 'hp') {
    // Hindustan Petroleum HP emblem
    return `<svg viewBox="0 0 64 64" aria-label="HPCL Energy">
      <circle cx="32" cy="30" r="21" fill="#1e3a8a"/>
      <circle cx="32" cy="30" r="17" fill="none" stroke="#ffffff" stroke-width="2"/>
      <rect x="14" y="20" width="36" height="19" rx="4" fill="#dc2626"/>
      <text x="32" y="34" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" font-weight="900" fill="#ffffff">HP</text>
      <rect x="18" y="54" width="28" height="3" rx="1.5" fill="#16a34a"/>
    </svg>`;
  }

  if (op.includes('mindra')) {
    // Mindra EV M + electric leaf bolt
    return `<svg viewBox="0 0 64 64" aria-label="Mindra EV">
      <path d="M12 44 L12 18 L24 33 L32 22 L40 33 L52 18 L52 44" fill="none" stroke="#0284c7" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M33 10 L27 21 L33 21 L29 30 L38 18 L32 18 Z" fill="#16a34a"/>
      <text x="32" y="56" text-anchor="middle" font-family="Inter,sans-serif" font-size="8.5" font-weight="800" fill="#0f172a">MINDRA</text>
    </svg>`;
  }

  if (op.includes('mescom')) {
    // MESCOM stylized blue M-pylon emblem
    return `<svg viewBox="0 0 64 64" aria-label="MESCOM EV">
      <path d="M12 42 L22 14 L32 32 L42 14 L52 42" fill="none" stroke="#0284c7" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M10 46 Q32 38 54 46" fill="none" stroke="#0369a1" stroke-width="3.5" stroke-linecap="round"/>
      <text x="32" y="57" text-anchor="middle" font-family="Inter,sans-serif" font-size="8.5" font-weight="800" fill="#0369a1">MESCOM</text>
    </svg>`;
  }

  if (op.includes('statiq')) {
    // Statiq navy & crimson lightning bolt emblem
    return `<svg viewBox="0 0 64 64" aria-label="Statiq">
      <rect x="6" y="6" width="52" height="52" rx="10" fill="#1e293b"/>
      <path d="M36 12 L20 34 L31 34 L27 50 L45 27 L34 27 Z" fill="#ef4444"/>
      <text x="32" y="54" text-anchor="middle" font-family="Inter,sans-serif" font-size="9" font-weight="800" fill="#ffffff">statiq</text>
    </svg>`;
  }

  if (op.includes('veev')) {
    // VEEV green electric V wing emblem
    return `<svg viewBox="0 0 64 64" aria-label="VEEV Network">
      <path d="M14 16 L32 46 L50 16" fill="none" stroke="#059669" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M33 13 L28 24 L34 24 L30 33 L38 22 L33 22 Z" fill="#0284c7"/>
      <text x="32" y="57" text-anchor="middle" font-family="Inter,sans-serif" font-size="9" font-weight="800" fill="#059669">VEEV</text>
    </svg>`;
  }

  // Public EV Network / General EV Plug Symbol
  return `<svg viewBox="0 0 64 64" aria-label="Public EV Network">
    <circle cx="32" cy="32" r="24" fill="#eff6ff" stroke="#2563eb" stroke-width="3"/>
    <path d="M25 18 L25 26 M39 18 L39 26 M20 26 L44 26 L44 33 C44 40 38 45 32 45 C26 45 20 40 20 33 Z" fill="#2563eb"/>
    <path d="M34 28 L28 35 L33 35 L30 42 L37 34 L32 34 Z" fill="#facc15"/>
    <path d="M32 45 L32 53" stroke="#16a34a" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

// 3b. Pastel Network & City Selection Directory (Screenshot 1 Grid)
function initPastelDirectory(statsData) {
  const grid = document.getElementById('pastel-directory-grid');
  const tabOps = document.getElementById('tab-operators');
  const tabCities = document.getElementById('tab-cities');
  if (!grid || !statsData) return;

  const pastelClasses = [
    'pastel-pink', 'pastel-cream', 'pastel-gold',
    'pastel-lavender', 'pastel-sky', 'pastel-peach',
    'pastel-purple', 'pastel-blue', 'pastel-mint'
  ];

  function renderGrid(mode) {
    let items = [];
    if (mode === 'operators' && statsData.operators) {
      items = Object.entries(statsData.operators)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 9)
        .map(([name, count]) => ({
          name,
          count,
          short: name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase(),
          svg: getOperatorLogoSvg(name),
          mode: 'operator'
        }));
    } else if (statsData.top_cities) {
      items = statsData.top_cities
        .slice(0, 9)
        .map(c => ({
          name: c.city,
          count: c.count,
          short: c.city.slice(0, 2).toUpperCase(),
          svg: null,
          mode: 'city'
        }));
    }

    grid.innerHTML = items.map((item, idx) => `
      <div class="pastel-brand-card ${pastelClasses[idx % pastelClasses.length]}" data-mode="${item.mode}" data-value="${item.name}">
        <div class="pastel-brand-icon">${item.svg ? item.svg : item.short}</div>
        <div class="pastel-brand-name">${item.name}</div>
        <div class="pastel-brand-count">(${item.count} Stations)</div>
      </div>
    `).join('');

    grid.querySelectorAll('.pastel-brand-card').forEach(card => {
      card.addEventListener('click', () => {
        const cardMode = card.getAttribute('data-mode');
        const val = card.getAttribute('data-value');

        if (cardMode === 'operator') {
          AppState.filters.q = val === 'Public EV Network' ? '' : val;
          AppState.filters.city = 'all';
          const searchEl = document.getElementById('filter-search');
          const citySelect = document.getElementById('filter-city');
          if (searchEl) searchEl.value = AppState.filters.q;
          if (citySelect) citySelect.value = 'all';
        } else {
          AppState.filters.q = '';
          AppState.filters.city = val.toLowerCase();
          const searchEl = document.getElementById('filter-search');
          const citySelect = document.getElementById('filter-city');
          if (searchEl) searchEl.value = '';
          if (citySelect) citySelect.value = AppState.filters.city;
          if (typeof loadMapMarkers === 'function') {
            loadMapMarkers(AppState.filters.city, AppState.filters.charger_type);
          }
        }

        AppState.page = 1;
        loadStations();
        document.getElementById('stations')?.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  tabOps?.addEventListener('click', () => {
    tabOps.classList.add('active');
    tabCities?.classList.remove('active');
    renderGrid('operators');
  });

  tabCities?.addEventListener('click', () => {
    tabCities.classList.add('active');
    tabOps?.classList.remove('active');
    renderGrid('cities');
  });

  renderGrid('operators');
}

// 4. Load Cities and States Dropdowns
async function loadFilterDropdowns() {
  try {
    let cities, states;
    if (window.VoltNavData) {
      [cities, states] = await Promise.all([
        VoltNavData.getCities(),
        VoltNavData.getStates()
      ]);
    } else {
      const [citiesRes, statesRes] = await Promise.all([
        fetch('/api/cities'),
        fetch('/api/states')
      ]);
      cities = await citiesRes.json();
      states = await statesRes.json();
    }

    // Populate Cities
    const citySelect = document.getElementById('filter-city');
    if (citySelect) {
      citySelect.innerHTML = `<option value="all">All Cities (${cities.length}+)</option>`;
      cities.forEach(c => {
        citySelect.innerHTML += `<option value="${c.name.toLowerCase()}">${c.name} (${c.count})</option>`;
      });
    }

    // Populate States
    const stateSelect = document.getElementById('filter-state');
    if (stateSelect) {
      stateSelect.innerHTML = `<option value="all">All States / UTs (${states.length})</option>`;
      states.forEach(s => {
        stateSelect.innerHTML += `<option value="${s.toLowerCase()}">${s}</option>`;
      });
    }

    // Monitor station select in Availability section
    populateMonitorSelect(cities);

  } catch (err) {
    console.error("Failed to load dropdown options:", err);
  }
}

// 5. Hero Quick Search & Chips
function initHeroSearch() {
  const quickInput = document.getElementById('hero-quick-search');
  const searchBtn = document.getElementById('hero-search-btn');

  function executeSearch() {
    const val = quickInput.value.trim();
    if (!val) return;

    AppState.filters.q = val;
    const mainInput = document.getElementById('filter-search');
    if (mainInput) mainInput.value = val;

    document.getElementById('stations').scrollIntoView({ behavior: 'smooth' });
    loadStations();
  }

  if (searchBtn) searchBtn.addEventListener('click', executeSearch);
  if (quickInput) {
    quickInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') executeSearch();
    });
  }

  // Quick city chips in hero
  document.querySelectorAll('.quick-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const city = chip.getAttribute('data-city');
      AppState.filters.city = city.toLowerCase();
      
      const citySelect = document.getElementById('filter-city');
      if (citySelect) citySelect.value = city.toLowerCase();

      document.getElementById('stations').scrollIntoView({ behavior: 'smooth' });
      loadStations();

      // Update map pins
      if (typeof loadMapMarkers === 'function') {
        loadMapMarkers(city.toLowerCase(), AppState.filters.charger_type);
      }
    });
  });

  // Demo modal button in hero
  const demoModalBtn = document.getElementById('demo-modal-btn');
  if (demoModalBtn) {
    demoModalBtn.addEventListener('click', () => {
      openStationModal('STN-IND-0001');
    });
  }
}

// 6. Filter Controls & Event Handlers
function initFilterControls() {
  const searchInput = document.getElementById('filter-search');
  const clearBtn = document.getElementById('clear-search');
  const citySelect = document.getElementById('filter-city');
  const stateSelect = document.getElementById('filter-state');
  const sortSelect = document.getElementById('filter-sort');

  // Debounced Search Input
  let debounceTimeout;
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimeout);
      const val = e.target.value.trim();
      if (clearBtn) clearBtn.style.display = val ? 'block' : 'none';

      debounceTimeout = setTimeout(() => {
        AppState.filters.q = val;
        AppState.page = 1;
        loadStations();
      }, 350);
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      AppState.filters.q = '';
      AppState.page = 1;
      loadStations();
    });
  }

  // City dropdown
  if (citySelect) {
    citySelect.addEventListener('change', (e) => {
      AppState.filters.city = e.target.value;
      AppState.page = 1;
      loadStations();
      if (typeof loadMapMarkers === 'function') {
        loadMapMarkers(AppState.filters.city, AppState.filters.charger_type);
      }
    });
  }

  // State dropdown
  if (stateSelect) {
    stateSelect.addEventListener('change', (e) => {
      AppState.filters.state = e.target.value;
      AppState.page = 1;
      loadStations();
    });
  }

  // Charger Type filter chips
  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.filters.charger_type = chip.getAttribute('data-type');
      AppState.page = 1;
      loadStations();
      if (typeof loadMapMarkers === 'function') {
        loadMapMarkers(AppState.filters.city, AppState.filters.charger_type);
      }
    });
  });

  // Slot status chips
  document.querySelectorAll('.status-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.status-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.filters.status = chip.getAttribute('data-status');
      AppState.page = 1;
      loadStations();
    });
  });

  // Sort dropdown
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      AppState.filters.sort_by = e.target.value;
      loadStations();
    });
  }

  // Pagination buttons
  const prevBtn = document.getElementById('prev-page-btn');
  const nextBtn = document.getElementById('next-page-btn');

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      if (AppState.page > 1) {
        AppState.page--;
        loadStations();
        document.getElementById('stations').scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (AppState.page < AppState.totalPages) {
        AppState.page++;
        loadStations();
        document.getElementById('stations').scrollIntoView({ behavior: 'smooth' });
      }
    });
  }
}

// 7. View Toggles (Cards vs Table)
function initViewToggles() {
  const cardsBtn = document.getElementById('btn-view-cards');
  const tableBtn = document.getElementById('btn-view-table');
  const cardsContainer = document.getElementById('station-cards-container');
  const tableContainer = document.getElementById('station-table-container');

  if (cardsBtn && tableBtn) {
    cardsBtn.addEventListener('click', () => {
      cardsBtn.classList.add('active');
      tableBtn.classList.remove('active');
      cardsContainer.style.display = 'grid';
      tableContainer.style.display = 'none';
      AppState.activeView = 'cards';
    });

    tableBtn.addEventListener('click', () => {
      tableBtn.classList.add('active');
      cardsBtn.classList.remove('active');
      cardsContainer.style.display = 'none';
      tableContainer.style.display = 'block';
      AppState.activeView = 'table';
    });
  }
}

// 8. Fetch Stations from REST API or Static Netlify Fallback
async function loadStations() {
  const cardsContainer = document.getElementById('station-cards-container');
  const tableBody = document.getElementById('station-table-body');

  try {
    let data;
    if (window.VoltNavData) {
      data = await VoltNavData.getStations(
        AppState.filters,
        AppState.page,
        AppState.limit,
        AppState.userLocation?.lat,
        AppState.userLocation?.lon
      );
    } else {
      let url = `/api/stations?page=${AppState.page}&limit=${AppState.limit}&sort_by=${AppState.filters.sort_by}`;

      if (AppState.filters.q) url += `&q=${encodeURIComponent(AppState.filters.q)}`;
      if (AppState.filters.city !== 'all') url += `&city=${encodeURIComponent(AppState.filters.city)}`;
      if (AppState.filters.state !== 'all') url += `&state=${encodeURIComponent(AppState.filters.state)}`;
      if (AppState.filters.charger_type !== 'all') url += `&charger_type=${encodeURIComponent(AppState.filters.charger_type)}`;
      if (AppState.filters.status !== 'all') url += `&status=${encodeURIComponent(AppState.filters.status)}`;

      if (AppState.userLocation) {
        url += `&lat=${AppState.userLocation.lat}&lon=${AppState.userLocation.lon}`;
      }

      const res = await fetch(url);
      data = await res.json();
    }

    AppState.totalStations = data.total;
    AppState.totalPages = data.total_pages;

    // Update Result Counters
    const dispEl = document.getElementById('displayed-count');
    const totEl = document.getElementById('total-count');
    if (dispEl) dispEl.textContent = data.stations.length;
    if (totEl) totEl.textContent = data.total.toLocaleString();

    // Render Views
    renderStationCards(data.stations);
    renderStationTable(data.stations);
    renderPagination();

    // Recreate Lucide Icons
    if (window.lucide) lucide.createIcons();

  } catch (err) {
    console.error("Failed to load stations:", err);
    if (cardsContainer) {
      cardsContainer.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #ff3366;">
          <h3>⚠️ Unable to load station records</h3>
          <p>Please ensure the backend server is running at http://localhost:5000</p>
        </div>
      `;
    }
  }
}

// Helper to select real company EV charger image by operator and station seed
function getOperatorImage(operatorName, seed = 0) {
  const op = (operatorName || '').toLowerCase();
  const s = Math.abs(seed);

  if (op.includes('tata')) {
    const imgs = ['images/companies/tata-power.jpg', 'images/companies/tata-power-fast.jpg', 'images/companies/tata-power-car.jpg'];
    return imgs[s % imgs.length];
  }
  if (op.includes('statiq')) {
    const imgs = ['images/companies/statiq-canopy.jpg', 'images/companies/statiq-kiosk.jpg', 'images/companies/statiq-highway.jpg'];
    return imgs[s % imgs.length];
  }
  if (op.includes('ather')) {
    const imgs = ['images/companies/ather-grid.jpg', 'images/companies/ather-grid-hub.jpg'];
    return imgs[s % imgs.length];
  }
  if (op.includes('hpcl') || op === 'hp') {
    const imgs = ['images/companies/hpcl-energy.jpg', 'images/companies/hpcl-kiosk.jpg'];
    return imgs[s % imgs.length];
  }
  if (op.includes('iocl')) {
    return 'images/companies/iocl-green.jpg';
  }
  if (op.includes('mindra')) {
    const imgs = ['images/companies/mindra-ev.jpg', 'images/companies/mindra-ev-hub.jpg'];
    return imgs[s % imgs.length];
  }
  if (op.includes('mescom')) {
    const imgs = ['images/companies/mescom-ev.jpg', 'images/companies/mescom-ev-bay.jpg'];
    return imgs[s % imgs.length];
  }

  const publicImgs = [
    'images/companies/public-jiobp.jpg',
    'images/companies/statiq-highway.jpg',
    'images/companies/statiq-canopy.jpg',
    'images/companies/tata-power-fast.jpg'
  ];
  return publicImgs[s % publicImgs.length];
}

// Helper to select the most appropriate company picture for a station
function getStationImage(stn) {
  const name = (stn.name || '').toLowerCase();
  const op = (stn.operator || '').toLowerCase();
  const idMatch = String(stn.id || '').match(/\d+/);
  const seed = idMatch ? parseInt(idMatch[0], 10) : 0;

  if (op.includes('tata') || name.includes('tata')) return getOperatorImage('tata', seed);
  if (op.includes('statiq') || name.includes('statiq')) return getOperatorImage('statiq', seed);
  if (op.includes('ather') || name.includes('ather')) return getOperatorImage('ather', seed);
  if (op.includes('hpcl') || name.startsWith('hp ') || name.includes('hpcl')) return getOperatorImage('hpcl', seed);
  if (op.includes('iocl') || name.includes('iocl') || name.includes('indian oil')) return getOperatorImage('iocl', seed);
  if (op.includes('mindra') || name.includes('mindra')) return getOperatorImage('mindra', seed);
  if (op.includes('mescom') || name.includes('mescom')) return getOperatorImage('mescom', seed);

  return getOperatorImage(stn.operator || 'public', seed);
}

// 9. Render Station Cards with Picture Banners
function renderStationCards(stations) {
  const container = document.getElementById('station-cards-container');
  if (!container) return;

  if (stations.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: #94a3b8;">
        <i data-lucide="search-x" style="width: 48px; height: 48px; color: #00f0ff; margin-bottom: 12px; opacity: 0.6;"></i>
        <h3>No Charging Stations Found</h3>
        <p>Try clearing your filters or searching for another city / landmark.</p>
      </div>
    `;
    return;
  }

  let html = '';
  stations.forEach(stn => {
    const isAvail = stn.available_slots > 0;
    const availPercent = Math.round((stn.available_slots / stn.total_slots) * 100);
    const imgSrc = getStationImage(stn);

    // Build mini slot pills
    let slotPillsHtml = '';
    (stn.slots || []).forEach(sl => {
      slotPillsHtml += `
        <span class="slot-pill-badge ${sl.color}" title="Slot ${sl.slot_number}: ${sl.status} (${sl.connector})">
          <span style="width: 6px; height: 6px; border-radius: 50%; background: currentColor;"></span>
          ${sl.status === 'Available' ? 'Free' : (sl.status === 'Occupied' ? 'In Use' : 'Maint')}
        </span>
      `;
    });

    // Distance badge if GPS active
    let distBadge = '';
    if (stn.distance_km !== null && stn.distance_km !== undefined) {
      distBadge = `<span class="badge badge-purple"><i data-lucide="navigation" style="width:10px;height:10px;"></i> ${stn.distance_km} km away</span>`;
    }

    html += `
      <div class="station-card">
        <div class="station-card-inner">
          <!-- Photo Banner with Overlay -->
          <div class="card-media-wrapper">
            <img src="${imgSrc}" alt="${stn.name}" class="card-media-img" loading="lazy">
            <div class="card-media-gradient"></div>
            <div class="card-media-top-tags">
              <span class="media-operator-pill">${stn.operator || 'Public Network'}</span>
              <span class="status-badge ${isAvail ? 'available' : 'occupied'}">
                <span class="dot"></span> ${stn.status}
              </span>
            </div>
            <div class="media-power-tag">
              <i data-lucide="zap" style="width:12px;height:12px;"></i>
              <span>${stn.power_kw} kW</span>
            </div>
          </div>

          <div class="station-card-top">
            <div>
              <h3 class="card-station-name">${stn.name}</h3>
            </div>
          </div>

          <div class="card-location-row">
            <i data-lucide="map-pin"></i>
            <span>${stn.city}, ${stn.state}</span>
            ${distBadge}
          </div>

          <div class="specs-strip">
            <div class="spec-cell">
              <span class="cell-label">Power</span>
              <span class="cell-value text-cyan">${stn.power_kw} kW</span>
            </div>
            <div class="spec-cell">
              <span class="cell-label">Charger Class</span>
              <span class="cell-value">${stn.speed_tier || 'Fast'}</span>
            </div>
            <div class="spec-cell">
              <span class="cell-label">Slots Free</span>
              <span class="cell-value ${isAvail ? 'text-emerald' : 'text-amber'}">${stn.available_slots}/${stn.total_slots}</span>
            </div>
          </div>

          <div class="slot-bar-wrapper">
            <div class="slot-bar-meta">
              <span style="color: #94a3b8; font-size: 0.75rem;">Slot Availability</span>
              <span style="font-weight: 700; font-size: 0.75rem; color: ${isAvail ? '#00ff87' : '#ffb703'};">${availPercent}% Free</span>
            </div>
            <div class="slot-progress-bar">
              <div class="slot-progress-fill" style="width: ${availPercent}%;"></div>
            </div>
          </div>

          <div class="card-slots-row">
            ${slotPillsHtml}
          </div>

          <div class="station-card-actions">
            <button class="btn btn-primary btn-sm" onclick="openStationModal('${stn.id}')">
              <i data-lucide="zap"></i> View Specs
            </button>
            <button class="btn btn-glass btn-sm" onclick="flyToStation(${stn.latitude}, ${stn.longitude}, '${stn.id}')" title="Center on Map">
              <i data-lucide="map"></i> Map
            </button>
            <a href="https://www.google.com/maps/dir/?api=1&destination=${stn.latitude},${stn.longitude}" target="_blank" class="btn btn-glass btn-sm" title="Directions">
              <i data-lucide="navigation"></i>
            </a>
          </div>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// 10. Render Station Table View
function renderStationTable(stations) {
  const tableBody = document.getElementById('station-table-body');
  if (!tableBody) return;

  let html = '';
  stations.forEach(stn => {
    const isAvail = stn.available_slots > 0;
    html += `
      <tr>
        <td style="font-weight: 700;">
          <div>${stn.name}</div>
          <small style="color: #00f0ff;">${stn.operator}</small>
        </td>
        <td>${stn.city}, ${stn.state}</td>
        <td><span class="badge badge-cyan">${stn.charger_type}</span></td>
        <td class="font-bold text-cyan">${stn.power_kw} kW</td>
        <td>${stn.total_slots} Ports</td>
        <td>
          <span class="status-badge ${isAvail ? 'available' : 'occupied'}">
            ${stn.available_slots} / ${stn.total_slots} Free
          </span>
        </td>
        <td>${stn.operating_hours || '24/7'}</td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-sm btn-primary" onclick="openStationModal('${stn.id}')">Details</button>
            <button class="btn btn-sm btn-glass" onclick="flyToStation(${stn.latitude}, ${stn.longitude}, '${stn.id}')">Map</button>
          </div>
        </td>
      </tr>
    `;
  });

  tableBody.innerHTML = html;
}

// 11. Pagination Rendering
function renderPagination() {
  const numbersContainer = document.getElementById('page-numbers');
  const prevBtn = document.getElementById('prev-page-btn');
  const nextBtn = document.getElementById('next-page-btn');

  if (prevBtn) prevBtn.disabled = AppState.page <= 1;
  if (nextBtn) nextBtn.disabled = AppState.page >= AppState.totalPages;

  if (!numbersContainer) return;

  let html = '';
  const current = AppState.page;
  const total = AppState.totalPages;

  // Window of 5 pages
  let start = Math.max(1, current - 2);
  let end = Math.min(total, start + 4);
  if (end - start < 4) start = Math.max(1, end - 4);

  for (let i = start; i <= end; i++) {
    html += `
      <button class="page-btn ${i === current ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>
    `;
  }

  numbersContainer.innerHTML = html;
}

function goToPage(pageNum) {
  AppState.page = pageNum;
  loadStations();
  document.getElementById('stations').scrollIntoView({ behavior: 'smooth' });
}

// 12. Station Modal Operations
function initModal() {
  const backdrop = document.getElementById('station-modal-backdrop');
  const closeBtn = document.getElementById('modal-close-btn');

  if (closeBtn) closeBtn.addEventListener('click', closeStationModal);
  if (backdrop) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeStationModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeStationModal();
  });

  // Modal Reserve Slot Button
  const bookBtn = document.getElementById('m-book-slot-btn');
  if (bookBtn) {
    bookBtn.addEventListener('click', () => {
      if (AppState.selectedStationId) {
        reserveSlot(AppState.selectedStationId);
      }
    });
  }
}

async function openStationModal(stationId) {
  try {
    let stn;
    if (window.VoltNavData) {
      stn = await VoltNavData.getStationById(stationId);
      if (!stn) throw new Error("Station not found");
    } else {
      const res = await fetch(`/api/stations/${stationId}`);
      if (!res.ok) throw new Error("Station not found");
      stn = await res.json();
    }

    AppState.selectedStationId = stn.id;

    // Populate modal fields
    const modalImg = document.getElementById('m-photo-img');
    if (modalImg) modalImg.src = getStationImage(stn);

    document.getElementById('m-name').textContent = stn.name;
    document.getElementById('m-operator').textContent = stn.operator || 'Public Network';
    document.getElementById('m-status').textContent = stn.status;
    document.getElementById('m-status').className = `badge ${stn.available_slots > 0 ? 'badge-emerald' : 'badge-amber'}`;
    document.getElementById('m-speed').textContent = stn.speed_tier || 'Fast';

    document.getElementById('m-address').querySelector('span').textContent = stn.address || `${stn.city}, ${stn.state}`;
    document.getElementById('m-power').textContent = `${stn.power_kw} kW`;
    document.getElementById('m-pricing').textContent = stn.pricing || '₹18 / kWh';
    document.getElementById('m-hours').textContent = stn.operating_hours || '24/7 Always Open';
    document.getElementById('m-voltage').textContent = stn.voltage || '400V - 800V DC';

    // Directions link
    const dirBtn = document.getElementById('m-directions-btn');
    if (dirBtn) {
      dirBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${stn.latitude},${stn.longitude}`;
    }

    // Connectors
    const connContainer = document.getElementById('m-connectors');
    if (connContainer) {
      connContainer.innerHTML = (stn.connectors || []).map(c => `
        <span class="connector-chip">
          <i data-lucide="plug-2" style="width:14px;height:14px;color:#00f0ff;"></i>
          ${c}
        </span>
      `).join('');
    }

    // Slots Summary & Visual Grid
    document.getElementById('m-slots-summary').textContent = `${stn.available_slots} of ${stn.total_slots} Slots Free`;
    
    const slotsGrid = document.getElementById('m-slots-grid');
    if (slotsGrid) {
      slotsGrid.innerHTML = (stn.slots || []).map(sl => `
        <div class="modal-slot-box ${sl.color}">
          <div style="font-weight:700; font-size:0.86rem;">Slot #${sl.slot_number}</div>
          <div style="font-size:0.8rem; margin-top:2px;">${sl.status === 'Available' ? '🟢 Available' : (sl.status === 'Occupied' ? '🟠 Occupied' : '🔴 Maint')}</div>
          <div style="font-size: 0.72rem; color: #6b7280; margin-top: 4px;">${sl.connector}</div>
        </div>
      `).join('');
    }

    // Amenities
    const amenitiesContainer = document.getElementById('m-amenities');
    if (amenitiesContainer) {
      amenitiesContainer.innerHTML = (stn.amenities || []).map(a => `
        <span class="amenity-chip">${a}</span>
      `).join('');
    }

    // Show modal
    const backdrop = document.getElementById('station-modal-backdrop');
    if (backdrop) backdrop.classList.add('open');

    if (window.lucide) lucide.createIcons();

  } catch (err) {
    console.error("Error opening station modal:", err);
  }
}

function closeStationModal() {
  const backdrop = document.getElementById('station-modal-backdrop');
  if (backdrop) backdrop.classList.remove('open');
}

// 13. Interactive Slot Booking Simulation
async function reserveSlot(stationId, slotId = null) {
  try {
    let data;
    if (window.VoltNavData) {
      data = await VoltNavData.reserveSlot(stationId, slotId, 'Driver App Session');
    } else {
      const res = await fetch('/api/slots/reserve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          station_id: stationId,
          slot_id: slotId,
          user_name: 'Driver App Session'
        })
      });
      data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Slot reservation failed", "info");
        return;
      }
    }

    showToast(`⚡ ${data.message}`, 'success');

    // Refresh modal only if currently open
    const backdrop = document.getElementById('station-modal-backdrop');
    if (backdrop && backdrop.classList.contains('open')) {
      openStationModal(stationId);
    }

    // Refresh 3-column Station Inspector if showing this station
    const monitorSelect = document.getElementById('monitor-station-select');
    if (monitorSelect && monitorSelect.value === stationId) {
      const updatedStn = window.VoltNavData
        ? await VoltNavData.getStationById(stationId)
        : await (await fetch(`/api/stations/${stationId}`)).json();
      if (updatedStn) renderSlotMonitorContent(updatedStn);
    }

    // Refresh active cards & dashboard counters
    loadStations();
    loadStats();

  } catch (err) {
    console.error("Slot reservation error:", err);
    showToast("Network error reserving slot", "info");
  }
}

// 14. Availability Section: 3-Column Station Inspector (WheelScout India Layout)
async function populateMonitorSelect(cities) {
  const select = document.getElementById('monitor-station-select');
  if (!select) return;

  try {
    let data;
    if (window.VoltNavData) {
      data = await VoltNavData.getStations({}, 1, 30);
    } else {
      const r = await fetch('/api/stations?limit=30');
      data = await r.json();
    }

    select.innerHTML = '<option value="">Select an EV station to inspect...</option>';
    (data.stations || []).forEach(stn => {
      select.innerHTML += `<option value="${stn.id}">${stn.name} (${stn.city}) - ${stn.available_slots} Free</option>`;
    });

    // Default to first station
    if (data.stations && data.stations.length > 0) {
      select.value = data.stations[0].id;
      renderSlotMonitorContent(data.stations[0]);
    }
  } catch (err) {
    console.error("Error populating monitor stations:", err);
  }

  select.addEventListener('change', async (e) => {
    const id = e.target.value;
    if (!id) return;
    try {
      let stn;
      if (window.VoltNavData) {
        stn = await VoltNavData.getStationById(id);
      } else {
        const r = await fetch(`/api/stations/${id}`);
        stn = await r.json();
      }
      if (stn) renderSlotMonitorContent(stn);
    } catch (err) {
      console.error("Error loading monitor station details:", err);
    }
  });
}

function initSlotMonitor() {
  // handled in populateMonitorSelect
}

function renderSlotMonitorContent(stn) {
  const container = document.getElementById('slot-monitor-content');
  if (!container) return;

  const imgSrc = getStationImage(stn);
  const powerKw = stn.power_kw || 30;
  const estChargeCost = powerKw >= 50 ? '₹540 - ₹660' : '₹360 - ₹450';
  const connectors = stn.connectors && stn.connectors.length ? stn.connectors : ['CCS-2', 'Type 2 AC'];
  const amenities = stn.amenities && stn.amenities.length ? stn.amenities : ['24/7 Access', 'Surveillance', 'Covered Bay', 'Digital Pay'];

  const slotsHtml = (stn.slots || []).map(sl => {
    const isAvail = sl.status === 'Available';
    return `
      <div class="variant-slot-box ${isAvail ? 'is-free' : ''}">
        <div class="variant-slot-top">
          <span class="variant-slot-name">Slot #${sl.slot_number} ${isAvail ? '✓' : ''}</span>
          <span class="badge ${isAvail ? 'badge-green' : 'badge-amber'}">${sl.status}</span>
        </div>
        <div class="variant-slot-rate">${sl.power_kw} kW Output</div>
        <div class="variant-slot-meta">${sl.connector}</div>
        ${isAvail ? `
          <button class="btn btn-royal btn-sm" onclick="reserveSlot('${stn.id}', '${sl.slot_id}')" style="width: 100%;">
            <i data-lucide="zap"></i> Reserve Slot #${sl.slot_number}
          </button>
        ` : `
          <button class="btn btn-white btn-sm" disabled style="width: 100%;">
            In Use / Occupied
          </button>
        `}
      </div>
    `;
  }).join('');

  const prosList = [
    `${powerKw} kW ${stn.speed_tier || 'Fast'} output`,
    `${stn.available_slots} free bay(s) ready`,
    `${stn.operating_hours || '24/7'} operational`,
    `Verified ${stn.operator || 'Public'} hub`
  ];

  const consList = [
    powerKw < 30 ? 'Slower AC top-up rate' : 'High demand during peak hrs',
    stn.occupied_slots > 0 ? `${stn.occupied_slots} port(s) currently occupied` : 'Advance slot booking advised',
    'Bring network RFID or app'
  ];

  container.innerHTML = `
    <!-- Left Column: Selected Station, Charging Slots, Map Link -->
    <div class="inspector-left-col">
      <div class="inspector-card">
        <div class="inspector-card-title">
          <i data-lucide="zap"></i>
          <span>Selected Station</span>
        </div>
        <div class="selected-station-box">
          <div class="selected-station-name">${stn.name}</div>
          <div class="selected-station-type">${stn.charger_type || 'EV Charger'}</div>
          <div class="selected-station-price">${stn.available_slots} of ${stn.total_slots} Slots Free</div>
        </div>
      </div>

      <div class="inspector-card">
        <div class="inspector-card-title">
          <i data-lucide="sliders"></i>
          <span>Charging Bays (${stn.total_slots})</span>
        </div>
        <div class="variant-slot-list">
          ${slotsHtml}
        </div>
      </div>

      <div class="inspector-card" style="text-align:center;">
        <h4 style="font-size:0.95rem; font-weight:700; margin-bottom:12px;">Locate &amp; Navigate</h4>
        <button class="btn btn-royal" onclick="flyToStation(${stn.latitude}, ${stn.longitude}, '${stn.id}')" style="width:100%;">
          <i data-lucide="map"></i> View on Google Map
        </button>
      </div>
    </div>

    <!-- Center Column: Specifications Breakdown (Screenshot 2 & 4 Center Card) -->
    <div class="inspector-card">
      <div class="inspector-card-title">
        <i data-lucide="clipboard-check"></i>
        <span>${stn.name} Specifications</span>
      </div>

      <!-- Tariff Breakdown -->
      <div class="spec-section-row">
        <div class="spec-badge-square badge-sq-green">₹</div>
        <div class="spec-section-body">
          <div class="spec-section-heading">Tariff &amp; Pricing Breakdown</div>
          <div class="spec-subtiles-grid">
            <div class="spec-subtile">
              <div class="spec-subtile-val">${stn.pricing || '₹18 / kWh'}</div>
              <div class="spec-subtile-lbl">Energy Tariff</div>
            </div>
            <div class="spec-subtile">
              <div class="spec-subtile-val">Free</div>
              <div class="spec-subtile-lbl">Bay Parking</div>
            </div>
            <div class="spec-subtile highlight-blue">
              <div class="spec-subtile-val">${estChargeCost}</div>
              <div class="spec-subtile-lbl">Est. 30 kWh Top-Up</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Slot Capacity -->
      <div class="spec-section-row">
        <div class="spec-badge-square badge-sq-mint"><i data-lucide="battery-charging"></i></div>
        <div class="spec-section-body">
          <div class="spec-section-heading">Live Slot Capacity</div>
          <div class="spec-subtiles-grid">
            <div class="spec-subtile">
              <div class="spec-subtile-val">${stn.total_slots} Ports</div>
              <div class="spec-subtile-lbl">Total Bays</div>
            </div>
            <div class="spec-subtile">
              <div class="spec-subtile-val">${stn.occupied_slots} In Use</div>
              <div class="spec-subtile-lbl">Occupied Now</div>
            </div>
            <div class="spec-subtile highlight-blue">
              <div class="spec-subtile-val">${stn.available_slots} Free</div>
              <div class="spec-subtile-lbl">Available Slots</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Charger Hardware -->
      <div class="spec-section-row">
        <div class="spec-badge-square badge-sq-red"><i data-lucide="settings"></i></div>
        <div class="spec-section-body">
          <div class="spec-section-heading">Charger Hardware</div>
          <div class="spec-kv-grid">
            <div class="spec-kv-item">
              <span class="spec-kv-label">Operator Network:</span>
              <span class="spec-kv-value">${stn.operator || 'Public EV Network'}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Charger Type:</span>
              <span class="spec-kv-value">${stn.charger_type || 'DC Fast'}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Power Rating:</span>
              <span class="spec-kv-value">${powerKw} kW</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Voltage Range:</span>
              <span class="spec-kv-value">${stn.voltage || '400V - 800V DC'}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Speed Tier:</span>
              <span class="spec-kv-value">${stn.speed_tier || 'Fast'}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Station Status:</span>
              <span class="spec-kv-value">${stn.status}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Location & Coordinates -->
      <div class="spec-section-row">
        <div class="spec-badge-square badge-sq-purple"><i data-lucide="map-pin"></i></div>
        <div class="spec-section-body">
          <div class="spec-section-heading">Location &amp; GPS Telemetry</div>
          <div class="spec-kv-grid">
            <div class="spec-kv-item">
              <span class="spec-kv-label">City:</span>
              <span class="spec-kv-value">${stn.city}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">State / UT:</span>
              <span class="spec-kv-value">${stn.state}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Latitude:</span>
              <span class="spec-kv-value">${stn.latitude}</span>
            </div>
            <div class="spec-kv-item">
              <span class="spec-kv-label">Longitude:</span>
              <span class="spec-kv-value">${stn.longitude}</span>
            </div>
            <div class="spec-kv-item" style="grid-column: 1 / -1;">
              <span class="spec-kv-label">Verified Address:</span>
              <span class="spec-kv-value">${stn.address || `${stn.city}, ${stn.state}`}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Access & Safety -->
      <div class="spec-section-row">
        <div class="spec-badge-square badge-sq-orange"><i data-lucide="shield-check"></i></div>
        <div class="spec-section-body">
          <div class="spec-section-heading">Amenities &amp; Safety</div>
          <div class="safety-stars">⭐⭐⭐⭐⭐ <span>5/5 Verified Kaggle Record</span></div>
          <ul class="safety-list">
            ${amenities.map(a => `<li>${a}</li>`).join('')}
          </ul>
        </div>
      </div>

      <!-- Supported Connectors -->
      <div class="spec-section-row">
        <div class="spec-badge-square badge-sq-blue"><i data-lucide="plug"></i></div>
        <div class="spec-section-body">
          <div class="spec-section-heading">Supported Connectors</div>
          <div class="connector-pill-row">
            ${connectors.map(c => `<span class="connector-pill-chip">${c}</span>`).join('')}
          </div>
        </div>
      </div>
    </div>

    <!-- Right Column: About Station, Pros/Cons, Quick Facts -->
    <div class="inspector-right-col">
      <div class="inspector-card">
        <div class="inspector-card-title">
          <i data-lucide="info"></i>
          <span>About ${stn.name}</span>
        </div>

        <img src="${imgSrc}" alt="${stn.name}" class="about-station-photo">
        <p class="about-station-desc">
          Located in ${stn.city}, ${stn.state}, this ${stn.operator || 'public'} EV station delivers ${powerKw} kW ${stn.charger_type || ''} charging with ${stn.total_slots} total bays.
        </p>

        <div class="pros-cons-grid">
          <div class="pros-col">
            <h5><i data-lucide="thumbs-up" style="width:14px;height:14px;"></i> Highlights</h5>
            <ul>
              ${prosList.map(p => `<li>${p}</li>`).join('')}
            </ul>
          </div>
          <div class="cons-col">
            <h5><i data-lucide="thumbs-down" style="width:14px;height:14px;"></i> Notes</h5>
            <ul>
              ${consList.map(c => `<li>${c}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="quick-facts-box">
          <h4>Quick Facts</h4>
          <div class="quick-fact-row">
            <span class="qf-label">Category:</span>
            <span class="qf-value">${stn.charger_type || 'EV Charging Hub'}</span>
          </div>
          <div class="quick-fact-row">
            <span class="qf-label">Operator:</span>
            <span class="qf-value">${stn.operator || 'Public EV Network'}</span>
          </div>
          <div class="quick-fact-row">
            <span class="qf-label">Operating Hours:</span>
            <span class="qf-value">${stn.operating_hours || '24/7 Always Open'}</span>
          </div>
          <div class="quick-fact-row">
            <span class="qf-label">Station ID:</span>
            <span class="qf-value">${stn.id}</span>
          </div>
        </div>
      </div>
    </div>
  `;

  if (window.lucide) lucide.createIcons();
}

// 15. Periodic Dynamic Slot Refresher
async function refreshDynamicSlots() {
  try {
    let data;
    if (window.VoltNavData) {
      data = await VoltNavData.getStats();
    } else {
      const r = await fetch('/api/stats');
      data = await r.json();
    }
    const availEl = document.getElementById('stat-available-slots');
    if (availEl && data.available_slots) availEl.textContent = data.available_slots.toLocaleString();
  } catch (e) {}
}
