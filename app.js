const fmt = (num, dec = 2) =>
  Number(num).toLocaleString('id-ID', { minimumFractionDigits: dec, maximumFractionDigits: dec });

let activeData = [];
let TOTAL_PDRB = 0;
let TOTAL_REM = 0;
let rankMap = { pdrb: {}, remitansi: {}, ratio: {} };
let dataByCode = {};
let dataByName = {};

const normName = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '');

function rebuildDataIndex(dataset) {
  activeData = dataset.map(item => ({
    ...item,
    ratio: item.pdrb > 0 ? (item.remitansi / item.pdrb) * 100 : 0
  }));

  TOTAL_PDRB = activeData.reduce((s, d) => s + d.pdrb, 0);
  TOTAL_REM = activeData.reduce((s, d) => s + d.remitansi, 0);

  rankMap = { pdrb: {}, remitansi: {}, ratio: {} };
  ['pdrb', 'remitansi', 'ratio'].forEach(key => {
    [...activeData]
      .sort((a, b) => b[key] - a[key])
      .forEach((d, idx) => { rankMap[key][d.code] = idx + 1; });
  });

  dataByCode = Object.fromEntries(activeData.map(d => [d.code, d]));
  dataByName = Object.fromEntries(activeData.map(d => [normName(d.province), d]));
}

rebuildDataIndex(FALLBACK_PROVINCE_DATA);

function matchProvince(props) {
  const codes = [props.KODE_PROV, props.kode_prov, props.ID_1, props.id, props.code, props.KDPPUM]
    .map(c => String(c || '').trim().padStart(2, '0'));
  for (const c of codes) if (dataByCode[c]) return dataByCode[c];

  const names = [props.PROVINSI, props.provinsi, props.WADMPR, props.NAME_1, props.name, props.Propinsi];
  for (const n of names) {
    const k = normName(n);
    if (dataByName[k]) return dataByName[k];
  }
  return null;
}

const METRICS = {
  pdrb: {
    label: 'PDRB Konstan 2024',
    unit: 'Milyar Rp',
    grades: [0, 50000, 150000, 300000, 600000, 1500000],
    colors: ['#dbeafe', '#93c5fd', '#60a5fa', '#2563eb', '#1d4ed8', '#1e3a8a'],
    heightFactor: 0.16,
    formatVal: v => `Rp ${fmt(v)} M`
  },
  remitansi: {
    label: 'Remitansi 2024',
    unit: 'Milyar Rp',
    grades: [0, 1, 25, 100, 400, 1000],
    colors: ['#d1fae5', '#6ee7b7', '#34d399', '#059669', '#047857', '#064e3b'],
    heightFactor: 140,
    formatVal: v => `Rp ${fmt(v)} M`
  },
  ratio: {
    label: 'Rasio Remitansi / PDRB',
    unit: '%',
    grades: [0, 0.005, 0.02, 0.06, 0.15, 0.30],
    colors: ['#fef3c7', '#fde68a', '#fbbf24', '#d97706', '#b45309', '#78350f'],
    heightFactor: 600000,
    formatVal: v => `${fmt(v, 4)}%`
  }
};

function getColor(val, metricKey) {
  const { grades, colors } = METRICS[metricKey];
  for (let i = grades.length - 1; i >= 0; i--) {
    if (val >= grades[i]) return colors[i];
  }
  return colors[0];
}

let currentMetric = 'pdrb';
let selectedCode = '35';
let is3D = true;
let rawGeojson = null;
let hoveredId = null;
let detailChart = null;

const INITIAL_CAMERA = { center: [118.0, -2.5], zoom: 4.35, pitch: 48, bearing: -8 };
const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: {
      basemap: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        attribution: 'Tiles &copy; Esri'
      }
    },
    layers: [{ id: 'basemap-layer', type: 'raster', source: 'basemap' }]
  },
  ...INITIAL_CAMERA,
  maxPitch: 75
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

function renderSidebar() {
  document.getElementById('natPdrb').textContent = `Rp ${fmt(TOTAL_PDRB)} M`;
  document.getElementById('natRemitansi').textContent = `Rp ${fmt(TOTAL_REM)} M`;

  const m = METRICS[currentMetric];
  document.getElementById('top5Title').textContent = `Top 5 Provinsi · ${m.label}`;
  document.getElementById('dioramaSubtitle').textContent = `Diorama · 2024 · ${m.label}`;

  const top5 = [...activeData]
    .sort((a, b) => b[currentMetric] - a[currentMetric])
    .slice(0, 5);

  document.getElementById('top5List').innerHTML = top5.map((d, i) => `
    <li onclick="selectProvince('${d.code}')"
        class="cursor-pointer flex items-center justify-between p-2 rounded-lg border transition ${
          d.code === selectedCode ? 'bg-blue-50/80 border-blue-300' : 'bg-slate-50/70 border-slate-200/70 hover:bg-slate-100'
        }">
      <div class="flex items-center gap-2">
        <span class="w-4 h-4 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center">
          ${i + 1}
        </span>
        <div>
          <p class="text-[11px] font-bold text-slate-800 leading-tight">${d.province}</p>
          <p class="text-[10px] text-slate-500">Pangsa PDRB: ${fmt((d.pdrb / TOTAL_PDRB) * 100, 2)}%</p>
        </div>
      </div>
      <span class="text-[11px] font-bold text-slate-900">${m.formatVal(d[currentMetric])}</span>
    </li>
  `).join('');
}

function renderLegend() {
  const { grades, colors, label } = METRICS[currentMetric];
  const dec = currentMetric === 'ratio' ? 2 : 0;
  let html = `<div class="font-bold text-slate-800 mb-1">${label}</div>`;
  for (let i = 0; i < grades.length; i++) {
    const start = fmt(grades[i], dec);
    const end = grades[i + 1] !== undefined ? ` – ${fmt(grades[i + 1], dec)}` : '+';
    html += `<div class="flex items-center gap-1.5">
      <span class="w-3 h-3 rounded-sm inline-block" style="background:${colors[i]}"></span>
      <span>${start}${end}</span>
    </div>`;
  }
  document.getElementById('legendBox').innerHTML = html;
}

function selectProvince(code) {
  selectedCode = code;
  const d = dataByCode[code];
  if (!d) return;

  const pdrbShare = TOTAL_PDRB > 0 ? (d.pdrb / TOTAL_PDRB) * 100 : 0;
  const remShare = TOTAL_REM > 0 ? (d.remitansi / TOTAL_REM) * 100 : 0;

  document.getElementById('detailTitle').textContent = `${d.province} (Kode BPS: ${d.code})`;
  document.getElementById('detPdrb').textContent = `Rp ${fmt(d.pdrb)} M`;
  document.getElementById('detPdrbShare').textContent = `${fmt(pdrbShare, 2)}% dari Nasional (Peringkat #${rankMap.pdrb[code]})`;

  document.getElementById('detRem').textContent = `Rp ${fmt(d.remitansi)} M`;
  document.getElementById('detRemShare').textContent = `${fmt(remShare, 2)}% dari Nasional (Peringkat #${rankMap.remitansi[code]})`;

  document.getElementById('detRatio').textContent = `${fmt(d.ratio, 4)}%`;
  document.getElementById('detRankSummary').textContent = `Peringkat Rasio #${rankMap.ratio[code]} dari ${activeData.length} Provinsi`;

  renderSidebar();

  if (detailChart) detailChart.destroy();
  detailChart = new Chart(document.getElementById('detailChart'), {
    type: 'bar',
    data: {
      labels: ['Pangsa PDRB (%)', 'Pangsa Remitansi (%)'],
      datasets: [{
        label: d.province,
        data: [Number(pdrbShare.toFixed(2)), Number(remShare.toFixed(2))],
        backgroundColor: ['#2563eb', '#059669'],
        borderRadius: 5,
        barThickness: 22
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true } }
    }
  });
}

function buildGeoJSON() {
  const scale = METRICS[currentMetric].heightFactor;
  return {
    type: 'FeatureCollection',
    features: rawGeojson.features.map((f, i) => {
      const d = matchProvince(f.properties || {});
      const val = d ? d[currentMetric] : 0;
      return {
        type: 'Feature',
        id: i + 1,
        geometry: f.geometry,
        properties: {
          code: d ? d.code : '00',
          province: d ? d.province : 'Tidak Diketahui',
          pdrb: d ? d.pdrb : 0,
          remitansi: d ? d.remitansi : 0,
          ratio: d ? d.ratio : 0,
          fillColor: getColor(val, currentMetric),
          height: Math.max(4000, val * scale)
        }
      };
    })
  };
}

function updateMapLayer() {
  if (!rawGeojson || !map.isStyleLoaded()) return;
  const geo = buildGeoJSON();
  const src = map.getSource('indo-prov');

  if (src) {
    src.setData(geo);
  } else {
    map.addSource('indo-prov', { type: 'geojson', data: geo });
    map.addLayer({
      id: 'prov-extrusion',
      type: 'fill-extrusion',
      source: 'indo-prov',
      paint: {
        'fill-extrusion-color': [
          'case',
          ['boolean', ['feature-state', 'hover'], false],
          '#e11d48',
          ['get', 'fillColor']
        ],
        'fill-extrusion-height': is3D ? ['get', 'height'] : 0,
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.88
      }
    });

    map.addLayer({
      id: 'prov-border',
      type: 'line',
      source: 'indo-prov',
      paint: { 'line-color': '#475569', 'line-width': 0.9, 'line-opacity': 0.6 }
    });

    map.on('mousemove', 'prov-extrusion', e => {
      if (!e.features.length) return;
      map.getCanvas().style.cursor = 'pointer';
      const feat = e.features[0];
      if (hoveredId !== null) map.setFeatureState({ source: 'indo-prov', id: hoveredId }, { hover: false });
      hoveredId = feat.id;
      map.setFeatureState({ source: 'indo-prov', id: hoveredId }, { hover: true });

      const p = feat.properties;
      const m = METRICS[currentMetric];
      const tip = document.getElementById('hoverTooltip');
      tip.classList.remove('hidden');
      document.getElementById('ttName').textContent = `[${p.code}] ${p.province}`;
      document.getElementById('ttMetric').textContent = `${m.label}: ${m.formatVal(p[currentMetric])}`;
      document.getElementById('ttRank').textContent = `Peringkat Nasional: #${rankMap[currentMetric][p.code] || '-'} dari ${activeData.length} Provinsi`;
    });

    map.on('mouseleave', 'prov-extrusion', () => {
      map.getCanvas().style.cursor = '';
      if (hoveredId !== null) map.setFeatureState({ source: 'indo-prov', id: hoveredId }, { hover: false });
      hoveredId = null;
      document.getElementById('hoverTooltip').classList.add('hidden');
    });

    map.on('click', 'prov-extrusion', e => {
      if (!e.features.length) return;
      const code = e.features[0].properties.code;
      if (dataByCode[code]) selectProvince(code);
    });
  }
}

document.getElementById('metricSelect').addEventListener('change', e => {
  currentMetric = e.target.value;
  renderSidebar();
  renderLegend();
  updateMapLayer();
});

document.getElementById('mode3dBtn').addEventListener('click', () => {
  is3D = true;
  document.getElementById('mode3dBtn').className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white transition';
  document.getElementById('mode2dBtn').className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
  map.easeTo({ pitch: 48, bearing: -8, duration: 700 });
  if (map.getLayer('prov-extrusion')) map.setPaintProperty('prov-extrusion', 'fill-extrusion-height', ['get', 'height']);
});

document.getElementById('mode2dBtn').addEventListener('click', () => {
  is3D = false;
  document.getElementById('mode2dBtn').className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white transition';
  document.getElementById('mode3dBtn').className = 'px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition';
  map.easeTo({ pitch: 0, bearing: 0, duration: 700 });
  if (map.getLayer('prov-extrusion')) map.setPaintProperty('prov-extrusion', 'fill-extrusion-height', 0);
});

document.getElementById('resetCamBtn').addEventListener('click', () => {
  map.easeTo({ ...INITIAL_CAMERA, duration: 800 });
});

async function initDashboard() {
  renderSidebar();
  renderLegend();
  selectProvince(selectedCode);

  const { records, source, reason } = await loadProvinceDataFromCSV();
  rebuildDataIndex(records);
  renderSidebar();
  renderLegend();
  selectProvince(dataByCode[selectedCode] ? selectedCode : records[0].code);

  const badge = document.getElementById('loadingBadge');
  badge.textContent = source === 'csv'
    ? `Terhubung ke data.csv (${records.length} Provinsi)`
    : `Mode Cadangan (${reason || 'Gagal memuat data.csv'})`;

  updateMapLayer();
}

map.on('load', async () => {
  const urls = [
    'https://raw.githubusercontent.com/ardian28/GeoJson-Indonesia-38-Provinsi/main/Provinsi/38%20Provinsi%20Indonesia%20-%20Provinsi.json',
    'https://raw.githubusercontent.com/denyherianto/indonesia-geojson-topojson-maps-with-38-provinces/main/GeoJSON/indonesia-38-provinces.geojson'
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      rawGeojson = await res.json();
      updateMapLayer();
      return;
    } catch (err) {
      console.warn('Mencoba sumber GeoJSON cadangan...', err);
    }
  }
  document.getElementById('loadingBadge').textContent = 'Gagal memuat batas provinsi';
});

initDashboard();
window.addEventListener('resize', () => map.resize());
setTimeout(() => map.resize(), 150);
