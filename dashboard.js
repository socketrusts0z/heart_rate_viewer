const SOURCE_ID = '1kPRFNvWHzfxCz1xtqy0LJxP-38O-Pgr57d1EaxnmsbM';
const TAB_ID = '2034520358';
const REFRESH_MS = 2 * 60 * 1000;
const MAX_READINGS = 24;
const QUERY = 'select A, B, C where C is not null order by A desc limit ' + MAX_READINGS;
const CALLBACK = '__heartRateDataResponse';
const bpm = document.getElementById('bpm');
const measuredAt = document.getElementById('measured-at');
const status = document.getElementById('status');
const refreshButton = document.getElementById('refresh');
const chartLine = document.getElementById('chart-line');
const chartArea = document.getElementById('chart-area');
const chartDot = document.getElementById('chart-dot');
const chartEmpty = document.getElementById('chart-empty');
const rangeLabel = document.getElementById('range-label');
let busy = false;
let latestCheck = null;

function parseNumber(cell) {
  if (!cell) return NaN;
  const value = cell.v === null || cell.v === undefined ? cell.f : cell.v;
  if (typeof value === 'number') return value;
  return Number.parseFloat(String(value).replace(/,/g, '').replace(/[^\d.+-]/g, ''));
}

function parseDate(cell) {
  if (!cell) return null;
  const value = cell.v;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (typeof cell.f === 'string') {
    const parsed = new Date(cell.f);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}


function parseTime(cell) {
  if (!cell) return null;
  const formatted = typeof cell.f === 'string' ? cell.f.trim() : '';
  const match = formatted.match(/^(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\s*(AM|PM)?$/i);
  if (match) {
    let hour = Number(match[1]);
    const meridiem = (match[4] || '').toUpperCase();
    if (meridiem === 'AM' && hour === 12) hour = 0;
    if (meridiem === 'PM' && hour !== 12) hour += 12;
    return { hour: hour, minute: Number(match[2]), second: Number(match[3] || 0) };
  }
  const value = cell.v;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const totalSeconds = Math.round((((value % 1) + 1) % 1) * 86400) % 86400;
    return {
      hour: Math.floor(totalSeconds / 3600),
      minute: Math.floor((totalSeconds % 3600) / 60),
      second: totalSeconds % 60
    };
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { hour: value.getHours(), minute: value.getMinutes(), second: value.getSeconds() };
  }
  const text = String(value === null || value === undefined ? '' : value).trim();
  const textMatch = text.match(/^(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\s*(AM|PM)?$/i);
  if (textMatch) {
    let hour = Number(textMatch[1]);
    const meridiem = (textMatch[4] || '').toUpperCase();
    if (meridiem === 'AM' && hour === 12) hour = 0;
    if (meridiem === 'PM' && hour !== 12) hour += 12;
    return { hour: hour, minute: Number(textMatch[2]), second: Number(textMatch[3] || 0) };
  }
  return null;
}

function measurementDate(timestampCell, timeCell) {
  const submittedAt = parseDate(timestampCell);
  const time = parseTime(timeCell);
  if (!submittedAt || !time) return null;
  return new Date(
    submittedAt.getFullYear(),
    submittedAt.getMonth(),
    submittedAt.getDate(),
    time.hour,
    time.minute,
    time.second
  );
}

function loadReadings() {
  return new Promise(function(resolve, reject) {
    const params = new URLSearchParams();
    params.set('gid', TAB_ID);
    params.set('headers', '1');
    params.set('tq', QUERY);
    params.set('tqx', 'out:json;responseHandler:' + CALLBACK);
    const script = document.createElement('script');
    const timeout = window.setTimeout(function() {
      cleanup();
      reject(new Error('Readings took too long to load.'));
    }, 15000);
    function cleanup() {
      window.clearTimeout(timeout);
      script.remove();
      delete window[CALLBACK];
    }
    window[CALLBACK] = function(payload) {
      cleanup();
      if (!payload || payload.status !== 'ok' || !payload.table) {
        reject(new Error('The readings source returned an unexpected response.'));
        return;
      }
      resolve(payload.table.rows || []);
    };
    script.onerror = function() {
      cleanup();
      reject(new Error('Could not reach the readings source.'));
    };
    script.src = 'https://docs.google.com/spreadsheets/d/' + SOURCE_ID + '/gviz/tq?' + params.toString();
    document.head.appendChild(script);
  });
}

function formatDate(date, options) {
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function renderChart(readings) {
  if (!readings.length) {
    chartLine.setAttribute('points', '');
    chartArea.setAttribute('d', '');
    chartEmpty.hidden = false;
    chartDot.setAttribute('r', '0');
    rangeLabel.textContent = 'Waiting for data';
    return;
  }
  chartEmpty.hidden = true;
  const ordered = readings.slice().reverse();
  const values = ordered.map(function(reading) { return reading.bpm; });
  const low = Math.min.apply(null, values);
  const high = Math.max.apply(null, values);
  const spread = Math.max(high - low, 8);
  const points = values.map(function(value, index) {
    const x = ordered.length === 1 ? 300 : 12 + index * (576 / (ordered.length - 1));
    const y = 160 - ((value - (low - (spread * 0.18))) / (spread * 1.36)) * 130;
    return [x, y];
  });
  const pointString = points.map(function(point) { return point[0] + ',' + point[1]; }).join(' ');
  chartLine.setAttribute('points', pointString);
  const first = points[0];
  const last = points[points.length - 1];
  chartArea.setAttribute('d', 'M ' + first[0] + ' 180 L ' + pointString.replace(/ /g, ' L ') + ' L ' + last[0] + ' 180 Z');
  chartDot.setAttribute('cx', String(last[0]));
  chartDot.setAttribute('cy', String(last[1]));
  chartDot.setAttribute('r', '5');
  rangeLabel.textContent = ordered.length + (ordered.length === 1 ? ' reading' : ' readings');
}

function render(readings) {
  const latest = readings[0];
  if (!latest) {
    bpm.textContent = '—';
    measuredAt.textContent = 'No readings yet';
    renderChart([]);
    return;
  }
  bpm.textContent = String(Math.round(latest.bpm));
  measuredAt.dateTime = latest.measuredAt.toISOString();
  measuredAt.textContent = formatDate(latest.measuredAt, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  renderChart(readings);
}

async function refresh() {
  if (busy) return;
  busy = true;
  refreshButton.disabled = true;
  refreshButton.setAttribute('aria-busy', 'true');
  status.textContent = 'Checking for new readings…';
  try {
    const rows = await loadReadings();
    const readings = rows.map(function(row) {
      const cells = row && row.c ? row.c : [];
      return { measuredAt: measurementDate(cells[0], cells[1]), bpm: parseNumber(cells[2]) };
    }).filter(function(reading) {
      return reading.measuredAt && Number.isFinite(reading.bpm);
    }).sort(function(a, b) {
      return b.measuredAt.getTime() - a.measuredAt.getTime();
    }).slice(0, MAX_READINGS);
    latestCheck = new Date();
    render(readings);
    status.textContent = readings.length
      ? 'Checked at ' + formatDate(latestCheck, { hour: 'numeric', minute: '2-digit' }) + ' · refreshes every 2 minutes'
      : 'No readings are available yet.';
  } catch (error) {
    status.textContent = latestCheck
      ? 'Could not refresh. Showing the last successful reading from ' + formatDate(latestCheck, { hour: 'numeric', minute: '2-digit' }) + '.'
      : 'Could not load readings. Try again in a moment.';
    if (!latestCheck) render([]);
  } finally {
    busy = false;
    refreshButton.disabled = false;
    refreshButton.setAttribute('aria-busy', 'false');
  }
}

refreshButton.addEventListener('click', refresh);
document.addEventListener('visibilitychange', function() {
  if (!document.hidden) refresh();
});
window.setInterval(function() {
  if (!document.hidden) refresh();
}, REFRESH_MS);
refresh();
