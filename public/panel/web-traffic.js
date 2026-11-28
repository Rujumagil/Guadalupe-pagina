// Cloudflare Web Analytics: display only real, previously synchronized numbers.
// The Cloudflare API token is sent over HTTPS to the guarded Compás One endpoint;
// it is never saved to sessionStorage, a client database, or a query string.
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
);
const number = value => new Intl.NumberFormat("es-MX").format(Number(value || 0));
const total = (rows, key) => rows.reduce((sum, row) => sum + Number(row[key] || 0), 0);
const day = value => String(value || "").slice(0, 10);
const cutoff = days => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  today.setUTCDate(today.getUTCDate() - (days - 1));
  return today.toISOString().slice(0, 10);
};

const listing = (rows, metric = "pageviews", empty = "Aún no hay datos disponibles.") =>
  rows.length
    ? rows.map(r => '<div class="split-row"><span style="overflow-wrap:anywhere">' +
        escape(r.dimension_value || "Sin identificar") + '</span><strong>' +
        number(r[metric]) + '</strong></div>').join("")
    : '<p class="text-muted">' + escape(empty) + '</p>';

export function renderWebTraffic(state, { heading, panel, stat, niceDate }) {
  const connected = state.cloudflare?.status === "connected";
  const admin = ["owner", "admin"].includes(state.role);
  const range = state.trafficDays === 7 ? 7 : 30;
  const rows = connected
    ? state.traffic.filter(r => day(r.metric_date) >= cutoff(range))
    : [];
  const sumVisits = total(rows, "visits");
  const sumViews = total(rows, "pageviews");
  const ordered = [...rows].sort((a, b) => String(a.metric_date).localeCompare(String(b.metric_date)));
  const max = Math.max(1, ...ordered.map(r => Number(r.visits || 0)));
  const graph = ordered.map(r =>
    '<div class="bar-col" title="' + escape(r.metric_date) + ': ' +
    number(r.visits) + ' visitas"><div class="bar" style="height:' +
    Math.max(2, Math.min(100, Number(r.visits || 0) * 100 / max)) + '%"></div></div>',
  ).join("");
  const old = connected && state.cloudflare?.last_synced_at &&
    Date.now() - new Date(state.cloudflare.last_synced_at).getTime() > 24 * 3600 * 1000;
  const unavailable = state.warnings.some(w => w.startsWith("workspace_cloudflare_"));
  const last = state.cloudflare?.last_synced_at
    ? niceDate(state.cloudflare.last_synced_at) : "Sin sincronizar";
  const bar = '<div class="row-tools" style="justify-content:space-between">' +
    '<div><button class="btn ' + (range === 7 ? 'primary' : 'outline') +
    '" data-action="traffic-range" data-days="7" type="button">7 días</button> ' +
    '<button class="btn ' + (range === 30 ? 'primary' : 'outline') +
    '" data-action="traffic-range" data-days="30" type="button">30 días</button></div>' +
    (connected && admin
      ? '<button class="btn primary" data-action="traffic-sync" type="button">Actualizar estadísticas</button>'
      : '') + '</div>';

  let setup = "";
  if (!connected) {
    setup = '<div class="notice">La web tiene instalado Cloudflare Web Analytics. Falta vincular el sitio a este CRM para mostrar sus datos.</div>';
    if (admin) {
      setup += panel("Conectar Cloudflare de Guadalupe",
        '<p>Conecta únicamente la cuenta que administra <strong>guadalupegomezpezuela.com</strong>. El token se cifra en el servidor y nunca se muestra de nuevo.</p>' +
        '<form id="webTrafficConnectForm" autocomplete="off">' +
        '<label>Cloudflare Account ID<input name="accountId" pattern="[a-fA-F0-9]{32}" maxlength="32" required autocomplete="off" placeholder="32 caracteres hexadecimales"></label>' +
        '<label>API Token de Cloudflare<input name="apiToken" type="password" minlength="20" maxlength="500" required autocomplete="off" placeholder="Token con lectura de Web Analytics"></label>' +
        '<p class="small">El token debe tener permisos de lectura de Web Analytics de la cuenta correspondiente. No compartas el token por chat ni correo.</p>' +
        '<button type="submit" class="btn primary">Verificar y conectar</button></form>');
    } else {
      setup += '<p class="small">Solicita al propietario del CRM que complete la conexión de Cloudflare.</p>';
    }
  } else if (old) {
    setup = '<div class="notice">Las estadísticas necesitan actualizarse. Última sincronización: ' + escape(last) + '.</div>';
  }
  if (unavailable) {
    setup += '<div class="notice error">No se pudieron consultar todas las tablas de métricas. Revisa los permisos del espacio de Guadalupe.</div>';
  }

  return heading("Tráfico web", "Conoce cuántas personas llegan a la web de Guadalupe y qué contenidos consultan.") +
    setup +
    '<section class="stat-grid">' +
    stat("Visitas", connected && rows.length ? sumVisits : null, "Últimos " + range + " días") +
    stat("Páginas vistas", connected && rows.length ? sumViews : null, "Últimos " + range + " días") +
    stat("Páginas por visita", connected && sumVisits > 0 ? (sumViews / sumVisits).toFixed(2) : null, "Promedio del período") +
    stat("Última sincronización", connected ? last : "—", "Fuente: Cloudflare") +
    '</section>' + bar +
    panel("Evolución diaria", graph
      ? '<div class="bars" role="img" aria-label="Gráfico de visitas diarias de los últimos ' + range + ' días">' + graph + '</div>'
      : '<div class="empty">Cuando se sincronicen visitas reales aparecerá aquí el gráfico.</div>') +
    '<div class="grid-two" style="margin-top:20px">' +
      panel("Páginas más vistas · 30 días", listing(connected ? state.pages : [], "pageviews")) +
      panel("Origen del tráfico · 30 días", listing(connected ? state.sources : [], "pageviews")) +
      panel("Dispositivos · 30 días", listing(connected ? state.devices : [], "pageviews")) +
      panel("Países · 30 días", listing(connected ? state.countries : [], "pageviews")) +
    '</div>' +
    '<p class="small" style="margin-top:16px">Cloudflare mide visitas y páginas vistas del sitio. No son ventas ni prospectos; las conversiones se consultan por separado en Mi CRM, reservas y campañas.</p>';
}
