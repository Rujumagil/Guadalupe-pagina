import { commercialDirectionPage } from "./commercial-direction.js";
import { commercialIntelligenceSection } from "./commercial-intelligence.js";
import { commercialMeasurementsSection, latestProjectMeasurement } from "./commercial-measurements.js";
import { commercialWebinarsSection } from "./commercial-webinars.js";
import { metaCampaignsPage } from "./meta-analytics.js";
import { API_URL, PUBLISHABLE_KEY, WORKSPACE_ID } from "./config.js";

/**
 * Portal independiente de Guadalupe. Autenticación Supabase Auth y datos
 * del mismo PostgreSQL de Compás One bajo RLS del workspace de Guadalupe.
 * Únicamente se emplea la clave pública; no se incluye ninguna clave privilegiada.
 */
const $ = (selector) => document.querySelector(selector);
const html = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));
const urlParam = (value) => encodeURIComponent(String(value));
const nowISO = () => new Date().toISOString();
const fmt = (n) => n == null ? "—" : (typeof n === "string" && !Number.isFinite(Number(n)) ? n : new Intl.NumberFormat("es-MX").format(Number(n)));
const niceDate = (input) => {
  if (!input) return "Por definir";
  const d = new Date(input);
  if (Number.isNaN(d.valueOf())) return "Por definir";
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City",
  }).format(d);
};
const stages = [
  ["lead", "Nuevo"], ["contacted", "Contactado"], ["qualifying", "En evaluación"],
  ["qualified", "Calificado"], ["appointment", "Cita"], ["proposal", "Propuesta"],
  ["negotiation", "Negociación"], ["customer", "Cliente"], ["lost", "No convertido"],
];
const bookingStatus = {
  requested: "Por confirmar", confirmed: "Confirmada", completed: "Atendida",
  cancelled: "Cancelada", no_show: "No asistió",
};
const sessionKey = "guadalupe-compas-session-v1";
const state = {
  session: null, user: null, role: null, page: "inicio",
  contacts: [], conversations: [], appointments: [], surveys: [],
  traffic: [], sources: [], devices: [], cloudflare: null, agent: null, paymentConnection: null,
  selectedConversation: null, messages: [], warnings: [], rights: null,
  monthOffset: 0, search: "", commercialDrafts: [], draftsError: false, commercialProjects: [], projectsError: false, commercialTasks: [], tasksError: false, tasksLimited: false, commercialMeasurements: [], measurementsError: false, measurementsLimited: false, commercialWebinarLinks: [], commercialWebinarEvents: [], commercialWebinarSessions: [], commercialWebinarRegistrations: [], webinarsError: false, webinarsLimited: false,
};

function stateMessage(message, type="notice") {
  const node = document.createElement("div");
  node.className = "notice" + (type === "error" ? " error" : type === "success" ? " success" : "");
  node.textContent = message;
  const view = $("#view");
  if (view) view.prepend(node);
  setTimeout(() => node.remove(), 7000);
}

function restore() {
  try { state.session = JSON.parse(sessionStorage.getItem(sessionKey) || "null"); }
  catch { state.session = null; }
}
function persist() {
  if (state.session) sessionStorage.setItem(sessionKey, JSON.stringify(state.session));
  else sessionStorage.removeItem(sessionKey);
}
async function authFetch(path, method = "GET", body = undefined) {
  const headers = { apikey: PUBLISHABLE_KEY };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (state.session?.access_token) headers.Authorization = "Bearer " + state.session.access_token;
  const response = await fetch(API_URL + "/auth/v1/" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error_description || data.msg || data.message || "Error de autenticación.");
  return data;
}
async function token() {
  if (!state.session?.access_token) throw new Error("Debes iniciar sesión.");
  const expires = Number(state.session.expires_at || 0) * 1000;
  if (expires > Date.now() + 60_000) return state.session.access_token;
  if (!state.session.refresh_token) throw new Error("Tu sesión ha terminado. Inicia sesión nuevamente.");
  const refreshed = await authFetch("token?grant_type=refresh_token", "POST", {
    refresh_token: state.session.refresh_token,
  });
  state.session = refreshed;
  persist();
  return refreshed.access_token;
}
async function db(table, options={}) {
  const bearer = await token();
  const query = options.query ? "?" + options.query : "";
  const headers = {
    apikey: PUBLISHABLE_KEY, Authorization: "Bearer " + bearer,
    Accept: "application/json", "Content-Type": "application/json",
  };
  if (options.prefer) headers.Prefer = options.prefer;
  const response = await fetch(API_URL + "/rest/v1/" + table + query, {
    method: options.method || "GET",
    headers, cache: "no-store",
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const raw = await response.text();
  let result = raw ? JSON.parse(raw) : null;
  if (!response.ok) {
    const message = result?.message || result?.details || "No fue posible guardar los datos.";
    throw new Error(message);
  }
  return result;
}
function workspaceQuery(columns, more="") {
  return "select=" + urlParam(columns) + "&workspace_id=eq." + WORKSPACE_ID + (more ? "&" + more : "");
}
async function verifyMember() {
  const user = await authFetch("user");
  state.user = user;
  const members = await db("workspace_members", {
    query: "select=role&workspace_id=eq." + WORKSPACE_ID + "&user_id=eq." + urlParam(user.id) + "&status=eq.active&limit=1",
  });
  if (!members?.length || !["owner","admin","manager","agent"].includes(members[0].role)) {
    throw new Error("Esta cuenta no está autorizada para administrar el CRM de Guadalupe.");
  }
  state.role = members[0].role;
  try { state.rights = await db("rpc/get_workspace_access", {
    method:"POST", body: { target_workspace_id: WORKSPACE_ID },
  }); } catch { state.rights = null; }
}
function needsActivation() {
  return state.rights && (state.rights.access_enabled === false ||
    (state.rights.plan?.features?.crm === false));
}

async function load() {
  state.warnings = [];
  const qs = [
    ["contacts", "contacts", workspaceQuery("id,display_name,email,phone,company_name,stage,status,created_at,ai_lead_score,ai_lead_temperature,ai_service_interest,ai_last_analyzed_at,ai_next_action,owner_user_id", "order=created_at.desc&limit=200")],
    ["conversations", "conversations", workspaceQuery("id,contact_id,channel,status,unread_count,last_message_preview,last_message_at,subject", "order=last_message_at.desc.nullslast&limit=100")],
    ["andyAlerts", "notifications", workspaceQuery("id,title,body,event_type,entity_id,created_at,read_at", "event_type=in.(human_attention_required,hot_lead_detected,purchase_intent_detected)&order=created_at.desc&limit=30")],
    ["appointments", "appointments", workspaceQuery("id,contact_id,title,status,source,start_at,end_at,requested_time_text,created_at", "order=created_at.desc&limit=200")],
    ["surveys", "guadalupe_survey_responses", workspaceQuery("id,contact_id,areas,support,desired_start,information_interest,submitted_name,submitted_contact,consent,created_at", "order=created_at.desc&limit=200")],
    ["traffic", "workspace_cloudflare_daily_metrics", workspaceQuery("metric_date,visits,pageviews", "order=metric_date.asc&limit=60")],
    ["sources", "workspace_cloudflare_dimension_metrics", workspaceQuery("dimension_value,visits", "dimension=eq.referrer&order=visits.desc&limit=5")],
    ["devices", "workspace_cloudflare_dimension_metrics", workspaceQuery("dimension_value,visits", "dimension=eq.device&order=visits.desc&limit=5")],
    ["cloudflare", "workspace_cloudflare_connections", workspaceQuery("status,hostname,last_synced_at", "limit=1")],
    ["agent", "ai_agent_profiles", workspaceQuery("enabled,agent_name,operating_mode", "limit=1")],
    ["paymentConnection", "workspace_payment_connections", workspaceQuery("status,charges_enabled,payouts_enabled,livemode,business_name,last_synced_at", "provider=eq.stripe&limit=1")],
  ];
  const outcomes = await Promise.allSettled(qs.map(item=>db(item[1], {query:item[2]})));
  outcomes.forEach((outcome, i) => {
    const key = qs[i][0];
    if (outcome.status === "fulfilled") {
      state[key] = ["cloudflare","agent","paymentConnection"].includes(key) ? (outcome.value?.[0] || null) : (outcome.value || []);
    } else {
      state[key] = ["cloudflare","agent","paymentConnection"].includes(key) ? null : [];
      state.warnings.push(qs[i][1] + ": no disponible");
    }
  });
  await Promise.all([loadCommercialDrafts(),loadCommercialProjects()]);
  await Promise.all([loadCommercialTasks(),loadCommercialMeasurements(),loadCommercialWebinars()]);
}
function nav(page) {
  state.page = page;
  document.querySelectorAll("[data-page]").forEach(el=>{
    el.classList.toggle("active", el.dataset.page === page);
  });
  render();
}
function heading(title,description,actions="") {
  return '<div class="headline"><div><span class="eyebrow">GUADALUPE · CENTRO DE GESTIÓN</span>'+
    "<h1>"+html(title)+"</h1><p>"+html(description)+"</p></div>"+actions+"</div>";
}
function stat(title,value,note) {
  return '<div class="stat"><span>'+html(title)+'</span><strong>'+fmt(value)+'</strong><small>'+html(note)+'</small></div>';
}
function panel(title,content,extra="") {
  return '<section class="panel"><div class="panel-head"><h2>'+html(title)+'</h2>'+extra+'</div>'+content+'</section>';
}

function commercialOverview(){
  const unavailable=table=>state.warnings.some(w=>w.startsWith(table+":"));
  const leads=state.contacts.filter(c=>c.stage==="lead").sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  const inbox=state.conversations.filter(c=>Number(c.unread_count)>0).sort((a,b)=>new Date(a.last_message_at||0)-new Date(b.last_message_at||0));
  const reservations=state.appointments.filter(a=>a.status==="requested");
  const names=new Map(state.contacts.map(c=>[c.id,c.display_name]));
  const queue=(title,count,description,target,missing)=>'<button type="button" class="follow-card" data-action="goto" data-target="'+target+'"><span>'+html(title)+'</span><strong>'+ (missing?"—":fmt(count))+'</strong><small>'+html(missing?"Datos no disponibles":description)+'</small><span class="follow-link">Revisar →</span></button>';
  const leadRows=leads.slice(0,5).map(c=>'<div class="follow-row"><div><strong>'+html(c.display_name||"Contacto")+'</strong><small>Registrado: '+html(niceDate(c.created_at))+'</small></div><button class="btn light" data-action="find-contact" data-name="'+html(c.display_name||"")+'">Ver CRM</button></div>').join("");
  const messageRows=inbox.slice(0,5).map(c=>'<div class="follow-row"><div><strong>'+html(names.get(c.contact_id)||c.subject||"Conversación")+'</strong><small>'+html(c.channel||"Canal no indicado")+' · '+html(c.unread_count)+' sin leer</small><small>'+html((c.last_message_preview||"Sin vista previa").slice(0,100))+'</small></div><button class="btn light" data-action="open-conversation" data-id="'+html(c.id)+'">Abrir</button></div>').join("");
  const agentStatus=unavailable("ai_agent_profiles")?"Estado no disponible":state.agent?(state.agent.enabled?"Activo":"Desactivado"):"Sin perfil disponible";
  const agentName=state.agent?.agent_name||"Agente de atención";
  return '<section class="panel follow-panel"><div class="panel-head"><div><span class="eyebrow">SEGUIMIENTO COMERCIAL</span><h2>Prioridades de atención</h2></div><button class="btn outline" data-action="refresh-dashboard">Actualizar</button></div><p class="text-muted">Revisa primero los registros pendientes. Los conteos corresponden a los datos cargados.</p><div class="follow-grid">'+queue("Prospectos nuevos",leads.length,"Etapa Nuevo","clientes",unavailable("contacts"))+queue("Conversaciones sin leer",inbox.length,"Revisar bandeja","mensajes",unavailable("conversations"))+queue("Reservas pendientes",reservations.length,"Confirmar horarios","reservas",unavailable("appointments"))+'</div><div class="follow-agent"><div><strong>'+html(agentName)+'</strong><small>'+html(agentStatus)+' · Bandeja general del equipo; no distingue respuestas del agente.</small></div><button class="btn light" data-action="goto" data-target="agentes">Ver agentes</button></div></section>'+
  '<div class="grid-two follow-lists">'+panel("Prospectos por revisar",unavailable("contacts")?'<div class="empty">Datos no disponibles.</div>':leadRows||'<div class="empty">No hay prospectos en etapa Nuevo.</div>','<button class="btn light" data-action="goto" data-target="clientes">Ver CRM</button>')+panel("Conversaciones pendientes",unavailable("conversations")?'<div class="empty">Datos no disponibles.</div>':messageRows||'<div class="empty">No hay conversaciones sin leer.</div>','<button class="btn light" data-action="goto" data-target="mensajes">Ver bandeja</button>')+'</div>';
}



/* Reference catalog only: historical prices are not checkout prices. */
const migrationCatalog = [
  ["Audiolibro Cuentos para Sanar",150,"Pago único","Biblioteca de audio pendiente"],
  ["Cuentos para Sanar",150,"Pago único","Libro pendiente"],
  ["Comunidad IXCHEL",650,"Mensual","Renovación y vencimiento pendientes"],
  ["Libro La Mujer del Faro",250,"Pago único","Libro pendiente"],
  ["Taller La Mujer del Faro · Grupo 1",1199,"Pago único","Curso en borrador"],
  ["Taller La Mujer del Faro · Grupo 2",1499,"Pago único","Curso en borrador"],
  ["Taller La Mujer del Faro · Grupo 3",1799,"Pago único","Curso en borrador"],
  ["Relato de Legado",3000,"Pago único","Validar derechos del paquete 1"],
  ["Mi Libro de Legado",6800,"Pago único","Validar derechos del paquete 2"],
  ["Webinar La Mujer del Faro",450,"Pago único","Oferta histórica desactivada"]
];
function catalogPageSection(){
  const rows=migrationCatalog.map(([name,price,mode,blocker])=>'<tr><td><strong>'+html(name)+'</strong></td><td>'+html(new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN",currencyDisplay:"code"}).format(price))+'</td><td>'+html(mode)+'</td><td><span class="pill">Por validar</span><br><small>'+html(blocker)+'</small></td></tr>').join("");
  return '<section class="panel catalog-panel"><div class="panel-head"><div><span class="eyebrow">CATÁLOGO COMERCIAL</span><h2>Productos y precios</h2></div><span class="pill">10 referencias históricas</span></div><p class="text-muted">Inventario comercial de referencia recuperado el 26 de noviembre de 2026. Los precios son referencias históricas, no ofertas vigentes. Este catálogo es de solo lectura y no genera enlaces de pago.</p><div class="table-wrap"><table><thead><tr><th>Producto</th><th>Precio histórico</th><th>Modalidad</th><th>Disponibilidad</th></tr></thead><tbody>'+rows+'</tbody></table></div></section>';
}


const canManageDrafts=()=>["owner","admin"].includes(state.role);
const moneyDraft=(n,currency)=>new Intl.NumberFormat("es-MX",{style:"currency",currency,currencyDisplay:"code"}).format(Number(n)/100);
async function loadCommercialDrafts(){
  state.commercialDrafts=[];state.draftsError=false;
  if(!canManageDrafts())return;
  try{state.commercialDrafts=await db("ggp_commercial_drafts",{query:workspaceQuery("id,name,currency,regular_minor,total_minor,deposit_minor,mode,starts_on,ends_on,delivery,status","order=created_at.desc&limit=200")});}
  catch{state.draftsError=true;}
}
function draftSection(){
  if(!canManageDrafts())return "";
  const rows=state.commercialDrafts.map(d=>'<tr><td><strong>'+html(d.name)+'</strong><br><small>'+html(d.starts_on||"Sin inicio")+' · '+html(d.ends_on||"Sin vencimiento")+'</small></td><td>'+html(moneyDraft(d.regular_minor,d.currency))+'</td><td>'+html(moneyDraft(d.total_minor,d.currency))+'</td><td>'+html(d.mode==="deposit"?moneyDraft(d.deposit_minor,d.currency):d.mode==="monthly"?"Mensual":"Completo")+'</td><td>'+html(moneyDraft(d.total_minor-d.deposit_minor,d.currency))+'</td><td>'+html(d.status==="archived"?"Archivado":"Borrador")+'</td><td><button class="btn light" data-action="edit-draft" data-id="'+html(d.id)+'">Editar</button></td></tr>').join("");
  return '<section class="panel catalog-panel"><div class="panel-head"><h2>Mis ofertas comerciales</h2><button class="btn primary" data-action="new-draft">+ Nueva oferta</button></div><p class="text-muted">Borradores privados: no publican precios ni crean cobros en Stripe. El saldo mostrado es el importe restante después del anticipo; en pago completo o mensual representa el total.</p>'+(state.draftsError?'<div class="notice error">No fue posible consultar las ofertas.</div>':rows?'<div class="table-wrap"><table><thead><tr><th>Producto</th><th>Habitual</th><th>Total</th><th>Modalidad / anticipo</th><th>Saldo / total</th><th>Estado</th><th>Acción</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">Aún no hay ofertas preparadas.</div>')+'</section>';
}
async function loadCommercialProjects(){
  state.commercialProjects=[];state.projectsError=false;
  if(!canManageDrafts())return;
  try{state.commercialProjects=await db("workspace_commercial_projects",{query:workspaceQuery("id,name,description,status,target_min,target_stretch,unit_price_minor,revenue_currency,budget_minor,budget_currency,starts_on,ends_on","order=created_at.desc&limit=200")});}
  catch{state.projectsError=true;}
}
async function loadCommercialTasks(){
  state.commercialTasks=[];state.tasksError=state.projectsError;state.tasksLimited=false;
  if(!canManageDrafts()||state.projectsError||!state.commercialProjects.length)return;
  try{
    const ids=state.commercialProjects.map(p=>p.id).join(",");
    const rows=await db("workspace_commercial_tasks",{query:"select=id,project_id,title,description,responsible,due_on,priority,status&project_id=in.("+urlParam(ids)+")&order=due_on.asc,id.asc&limit=501"});
    state.tasksLimited=rows.length>=501;
    state.commercialTasks=rows.slice(0,500);
  }catch{state.tasksError=true;}
}
async function loadCommercialMeasurements(){
  state.commercialMeasurements=[];state.measurementsError=state.projectsError;state.measurementsLimited=false;
  if(!canManageDrafts()||state.projectsError||!state.commercialProjects.length)return;
  try{
    const ids=state.commercialProjects.map(p=>p.id).join(",");
    const rows=await db("workspace_commercial_measurements",{query:"select=id,project_id,period_start,cutoff_on,leads,registrations,attendees,paid_enrollments,paid_ad_enrollments,net_collected_minor,ad_spend_minor,ad_attributed_collected_minor,revenue_currency,ad_currency,crm_evidence,payment_evidence,ad_evidence,created_at&project_id=in.("+urlParam(ids)+")&order=cutoff_on.desc,created_at.desc,id.desc&limit=501"});
    state.measurementsLimited=rows.length>=501;state.commercialMeasurements=rows.slice(0,500);
  }catch{state.measurementsError=true;}
}
async function loadCommercialWebinars(){
  state.commercialWebinarLinks=[];state.commercialWebinarEvents=[];state.commercialWebinarSessions=[];state.commercialWebinarRegistrations=[];state.webinarsError=state.projectsError;state.webinarsLimited=false;
  if(!canManageDrafts()||state.projectsError||!state.commercialProjects.length)return;
  try{
    const projects=state.commercialProjects.map(p=>p.id).join(",");
    const links=await db("workspace_commercial_webinars",{query:"select=project_id,webinar_event_id&project_id=in.("+urlParam(projects)+")&limit=501"});
    if(links.length>=501){state.webinarsLimited=true;return;}
    state.commercialWebinarLinks=links;
    if(!links.length)return;
    const ids=urlParam(links.map(l=>l.webinar_event_id).join(","));
    const scope="&workspace_id=eq."+urlParam(WORKSPACE_ID);
    const [events,sessions,registrations]=await Promise.all([
      db("webinar_events",{query:"select=id,name,status&id=in.("+ids+")"+scope+"&limit=501"}),
      db("webinar_sessions",{query:"select=webinar_event_id,starts_at,status&webinar_event_id=in.("+ids+")"+scope+"&order=starts_at.asc&limit=501"}),
      db("webinar_registrations",{query:"select=webinar_event_id,contact_id,status,attended_at&webinar_event_id=in.("+ids+")"+scope+"&limit=501"})
    ]);
    state.webinarsLimited=[events,sessions,registrations].some(rows=>rows.length>=501);
    if(state.webinarsLimited)return;
    state.commercialWebinarEvents=events;state.commercialWebinarSessions=sessions;state.commercialWebinarRegistrations=registrations;
  }catch{state.webinarsError=true;}
}
function newCommercialMeasurement(projectId){
  if(!canManageDrafts()||state.measurementsError||state.measurementsLimited)return;
  const p=state.commercialProjects.find(x=>x.id===projectId&&x.status!=="archived");
  if(!p)return;
  const previous=latestProjectMeasurement(p,state.commercialMeasurements);
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const make=(label,name,type,step=null,required=false,value="")=>{
    const f=field(label,name,type,required);const el=f.querySelector("input,textarea");el.value=value;
    if(type==="number"){el.min="0";el.step=step||"1";}
    if(type==="date"){el.min=p.starts_on;el.max=today;}
    return f;
  };
  const fields=[
    make("Fecha de corte acumulado desde "+p.starts_on,"cutoff_on","date",null,true,today),
    make("Prospectos únicos del proyecto (incluye compradores)","leads","number"),
    make("Personas registradas a webinars","registrations","number"),
    make("Asistentes únicos a webinars","attendees","number"),
    make("Inscripciones pagadas únicas (conciliadas, netas de cancelación)","paid_enrollments","number"),
    make("Inscripciones pagadas atribuidas a anuncios","paid_ad_enrollments","number"),
    make("Ingresos cobrados netos de reembolsos ("+p.revenue_currency+")","net_collected_minor","number","0.01"),
    make("Gasto publicitario real ("+p.budget_currency+")","ad_spend_minor","number","0.01"),
    make("Ingresos cobrados atribuidos a anuncios ("+p.revenue_currency+")","ad_attributed_collected_minor","number","0.01"),
    make("Evidencia CRM y webinars (reporte, fecha y deduplicación)","crm_evidence","textarea"),
    make("Evidencia de pagos conciliados (referencia de reporte; no datos bancarios)","payment_evidence","textarea"),
    make("Evidencia de anuncios y atribución (ID/reporte, criterio)","ad_evidence","textarea")
  ];
  const intro=document.createElement("p");intro.className="small";intro.textContent="Introduce totales acumulados desde el inicio, no incrementos. Deja vacío lo desconocido. Cada corte reemplaza la lectura anterior, no se suma. "+(previous?"Último corte: "+previous.cutoff_on+". ":"")+"No copies datos sensibles en las referencias.";
  dialog("Registrar corte conciliado",[intro,...fields],async data=>{
    const str=k=>String(data.get(k)||"").trim();
    const number=(k,money=false)=>{const v=str(k);if(!v)return null;if(!(money?/^\d+(\.\d{1,2})?$/:/^\d+$/).test(v))throw Error("Revisa los valores numéricos.");const n=money?Math.round(Number(v)*100):Number(v);if(!Number.isSafeInteger(n)||n>(money?100000000000:100000000))throw Error("Valor fuera de rango.");return n;};
    const body={project_id:p.id,period_start:p.starts_on,cutoff_on:str("cutoff_on"),revenue_currency:p.revenue_currency,ad_currency:p.budget_currency,leads:number("leads"),registrations:number("registrations"),attendees:number("attendees"),paid_enrollments:number("paid_enrollments"),paid_ad_enrollments:number("paid_ad_enrollments"),net_collected_minor:number("net_collected_minor",true),ad_spend_minor:number("ad_spend_minor",true),ad_attributed_collected_minor:number("ad_attributed_collected_minor",true),crm_evidence:str("crm_evidence"),payment_evidence:str("payment_evidence"),ad_evidence:str("ad_evidence")};
    if(!body.cutoff_on||body.cutoff_on<p.starts_on||body.cutoff_on>today)throw Error("El corte debe estar entre el inicio del proyecto y hoy.");
    const saved=await db("workspace_commercial_measurements",{method:"POST",query:"select=id",prefer:"return=representation",body});
    if(!saved?.length)throw Error("No se guardó el corte. Revisa los datos y permisos.");
  });
}
function editCommercialTask(projectId,id){
  if(!canManageDrafts())return;
  const project=state.commercialProjects.find(p=>p.id===projectId);
  if(!project)return;
  const d=id?state.commercialTasks.find(t=>t.id===id&&t.project_id===projectId):null;
  if(id&&!d)return;
  const make=(label,name,type,value,required=true,options=null)=>{const f=field(label,name,type,required,options);f.querySelector("input,select,textarea").value=value??"";return f;};
  const fields=[
    make("Actividad","title","text",d?.title),
    make("Descripción","description","textarea",d?.description,false),
    make("Responsable (referencia de planificación)","responsible","text",d?.responsible,false),
    make("Fecha límite","due_on","date",d?.due_on),
    make("Prioridad","priority","select",d?.priority||"normal",true,[["low","Baja"],["normal","Normal"],["high","Alta"],["urgent","Urgente"]]),
    make("Estado","status","select",d?.status||"pending",true,[["pending","Pendiente"],["in_progress","En proceso"],["blocked","Bloqueada"],["completed","Completada"],["cancelled","Cancelada"]])
  ];
  dialog(d?"Editar actividad":"Nueva actividad",fields,async data=>{
    const str=k=>String(data.get(k)||"").trim();
    const body={title:str("title"),description:str("description"),responsible:str("responsible"),due_on:str("due_on"),priority:str("priority"),status:str("status")};
    if(!body.title||body.title.length>180||body.description.length>2000||body.responsible.length>120||!body.due_on)throw Error("Revisa los datos de la actividad.");
    const saved=await db("workspace_commercial_tasks",{method:d?"PATCH":"POST",query:d?"id=eq."+urlParam(d.id)+"&project_id=eq."+urlParam(project.id):"select=id",prefer:"return=representation",body:d?body:{...body,project_id:project.id}});
    if(!saved?.length)throw Error("No se guardó la actividad. Revisa tus permisos.");
  });
}
function editCommercialProject(id){
  if(!canManageDrafts())return;
  const d=id?state.commercialProjects.find(x=>x.id===id):null;
  if(id&&!d)return;
  const make=(label,name,type,value,options=null,step=null,required=true)=>{
    const f=field(label,name,type,required,options);const el=f.querySelector("input,select,textarea");el.value=value??"";
    if(type==="number"){el.min="0";el.step=step||"1";}
    return f;
  };
  const currency=[["MXN","MXN"],["USD","USD"]];
  const fields=[
    make("Nombre del proyecto","name","text",d?.name),
    make("Descripción y condiciones","description","textarea",d?.description,null,null,false),
    make("Meta mínima (inscripciones o ventas)","target_min","number",d?.target_min||1),
    make("Meta aspiracional","target_stretch","number",d?.target_stretch||1),
    make("Precio por unidad","price","number",d?d.unit_price_minor/100:"",null,"0.01"),
    make("Moneda de ingresos","revenue_currency","select",d?.revenue_currency||"USD",currency),
    make("Presupuesto planificado (no autoriza gastos)","budget","number",d?d.budget_minor/100:0,null,"0.01"),
    make("Moneda de presupuesto","budget_currency","select",d?.budget_currency||"MXN",currency),
    make("Inicio de campaña","starts_on","date",d?.starts_on),
    make("Fin de campaña","ends_on","date",d?.ends_on),
    make("Estado interno (no activa campañas ni cobros)","status","select",d?.status||"draft",[["draft","Borrador"],["approved","Aprobado internamente"],["active","En ejecución"],["completed","Concluido"],["archived","Archivado"]])
  ];
  dialog(d?"Editar proyecto comercial":"Nuevo proyecto comercial",fields,async data=>{
    const str=k=>String(data.get(k)||"").trim();
    const integer=k=>{const n=Number(str(k));if(!/^\d+$/.test(str(k))||!Number.isSafeInteger(n)||n<1||n>1000000)throw Error("Introduce metas enteras válidas.");return n;};
    const cents=k=>{const v=str(k);if(!/^\d+(\.\d{1,2})?$/.test(v))throw Error("Introduce importes válidos con hasta dos decimales.");const n=Math.round(Number(v)*100);if(!Number.isSafeInteger(n)||n>100000000000)throw Error("Importe fuera de rango.");return n;};
    const body={name:str("name"),description:str("description"),target_min:integer("target_min"),target_stretch:integer("target_stretch"),unit_price_minor:cents("price"),revenue_currency:str("revenue_currency"),budget_minor:cents("budget"),budget_currency:str("budget_currency"),starts_on:str("starts_on"),ends_on:str("ends_on"),status:str("status")};
    if(!body.name||body.name.length>160||body.description.length>2000||body.target_stretch<body.target_min||!body.starts_on||!body.ends_on||body.ends_on<body.starts_on)throw Error("Revisa el nombre, las metas y el periodo de campaña.");
    const saved=await db("workspace_commercial_projects",{method:d?"PATCH":"POST",query:d?"id=eq."+urlParam(d.id)+"&workspace_id=eq."+WORKSPACE_ID:"select=id",prefer:"return=representation",body:d?body:{...body,workspace_id:WORKSPACE_ID}});
    if(!saved?.length)throw Error("No se guardó el proyecto. Revisa tus permisos.");
  });
}
function editCommercialDraft(id){
  if(!canManageDrafts())return;
  const d=id?state.commercialDrafts.find(x=>x.id===id):null;
  if(id&&!d)return;
  const make=(label,name,type,value,options)=>{const f=field(label,name,type,false,options);const el=f.querySelector("input,select,textarea");el.value=value??"";if(type==="number"){el.min="0";el.step="0.01";}return f;};
  const fields=[make("Producto o servicio","name","text",d?.name),make("Moneda","currency","select",d?.currency||"MXN",[["MXN","MXN"],["USD","USD"]]),make("Precio habitual","regular","number",d?d.regular_minor/100:""),make("Precio final / mensual","total","number",d?d.total_minor/100:""),make("Modalidad","mode","select",d?.mode||"full",[["full","Pago completo"],["deposit","Anticipo"],["monthly","Mensual"]]),make("Anticipo (0 si no aplica)","deposit","number",d?d.deposit_minor/100:0),make("Inicio de promoción","starts","date",d?.starts_on),make("Fin de promoción","ends","date",d?.ends_on),make("Entrega o acceso previsto","delivery","textarea",d?.delivery),make("Estado","status","select",d?.status||"draft",[["draft","Borrador"],["archived","Archivado"]])];
  dialog(d?"Editar oferta":"Nueva oferta",fields,async data=>{
    const cents=k=>{const v=String(data.get(k)||"").trim();if(!/^\d+(\.\d{1,2})?$/.test(v))throw Error("Introduce importes válidos con hasta dos decimales.");return Math.round(Number(v)*100);};
    const body={name:String(data.get("name")||"").trim(),currency:String(data.get("currency")),regular_minor:cents("regular"),total_minor:cents("total"),deposit_minor:cents("deposit"),mode:String(data.get("mode")),starts_on:data.get("starts")||null,ends_on:data.get("ends")||null,delivery:String(data.get("delivery")||"").trim(),status:String(data.get("status"))};
    if(body.name.length<2||body.total_minor<=0||body.total_minor>body.regular_minor||body.deposit_minor>=body.total_minor||(body.mode==="deposit"?body.deposit_minor<=0:body.deposit_minor!==0))throw Error("Revisa el nombre, precio final y anticipo.");
    if(body.starts_on&&body.ends_on&&body.starts_on>body.ends_on)throw Error("La fecha final debe ser posterior o igual a la inicial.");
    const saved=await db("ggp_commercial_drafts",{method:d?"PATCH":"POST",query:d?"id=eq."+urlParam(d.id)+"&workspace_id=eq."+WORKSPACE_ID:"select=id",prefer:"return=representation",body:d?body:{...body,workspace_id:WORKSPACE_ID}});
    if(!saved?.length)throw Error("No se guardó la oferta. Revisa tus permisos.");
  });
}


async function connectStripe(button){
  if(!["owner","admin"].includes(state.role))return;
  button.disabled=true;
  try{
    const endpoint="https://app.proyectocompas.app/api/public/guadalupe/stripe/connect";
    const bearer=await token();
    const check=await fetch(endpoint,{method:"OPTIONS",cache:"no-store",credentials:"omit",redirect:"error"});
    if(!check.ok)throw Error("La autorización de Stripe aún no está disponible. Contacta a soporte.");
    const form=document.createElement("form");form.method="POST";form.action=endpoint;form.hidden=true;
    const input=document.createElement("input");input.type="hidden";input.name="access_token";input.value=bearer;
    form.append(input);document.body.append(form);form.submit();form.remove();
  }catch{button.disabled=false;stateMessage("No fue posible iniciar la autorización de Stripe. Intenta nuevamente o contacta a soporte.","error");}
}
function stripeReturn(){
  const url=new URL(location.href);const result=url.searchParams.get("stripe");
  if(!result)return false;
  url.searchParams.delete("stripe");history.replaceState(null,"",url.pathname+url.search+url.hash);
  nav("pagos");
  const p=state.paymentConnection;
  const messages={connected:p?.status==="connected"&&p?.livemode?"Cuenta Stripe vinculada. Revisa los indicadores antes de aceptar pagos.":"Autorización recibida. Revisa el estado de la cuenta.",review:"Tu cuenta requiere una revisión de la vinculación anterior. Contacta a soporte. No crees otra cuenta.",cancelled:"Autorización cancelada. Puedes intentarlo nuevamente.",invalid:"La autorización expiró o no pudo verificarse. Inicia el proceso nuevamente.",unavailable:"No fue posible completar la conexión. Intenta nuevamente o contacta a soporte."};
  stateMessage(messages[result]||messages.unavailable,result==="connected"&&p?.status==="connected"?"success":result==="cancelled"?"notice":"error");
  return true;
}

function stripeConnectionInstructions(){
  if(!["owner","admin"].includes(state.role))return '<p class="small">Solo el propietario o administrador puede autorizar la cuenta Stripe.</p>';
  return '<div class="stripe-connect-card"><div class="stripe-connect-brand"><span class="stripe-mark" aria-hidden="true">S</span><div><strong>Stripe</strong><small>Autorización segura del titular</small></div></div><p>Tu cuenta Stripe existente recibirá los pagos de tus productos y servicios. Nunca compartas contraseñas ni claves privadas.</p><button type="button" class="btn primary" data-action="connect-stripe">Conectar mi cuenta Stripe</button><p class="small">Autoriza tu cuenta existente en Stripe. Al terminar, regresarás a Finanzas y pagos.</p><button class="btn outline" data-action="refresh-dashboard">Actualizar estado</button></div>';
}

function paymentsPage(){
  const failed=state.warnings.some(w=>w.startsWith("workspace_payment_connections:"));
  const p=state.paymentConnection;
  const ready=p?.status==="connected"&&p.charges_enabled&&p.livemode;
  const status=failed?"No disponible":!p?"Sin conexión":ready?"Conexión registrada en producción":"Requiere revisión";
  const row=(label,value)=>'<div class="split-row"><span>'+html(label)+'</span><strong>'+html(value)+'</strong></div>';
  const details=row("Estado",status)+row("Titular",p?.business_name||"Por verificar")+row("Cobros",p?p.charges_enabled?"Habilitados":"No habilitados":"—")+row("Depósitos",p?p.payouts_enabled?"Habilitados":"No habilitados":"—")+row("Modo",p?p.livemode?"Producción":"Pruebas":"—")+row("Última sincronización",p?.last_synced_at?niceDate(p.last_synced_at):"Sin sincronizar");
  return heading("Finanzas y pagos","Administra la conexión comercial de Guadalupe y consulta su estado.",'<button class="btn outline" data-action="refresh-dashboard">Actualizar</button>')+
    '<section class="stat-grid">'+stat("Ingresos del mes","—","Pendiente de integración")+stat("Pagos confirmados","—","Pendiente de integración")+stat("Pagos pendientes","—","Pendiente de integración")+stat("Suscripciones activas","—","Pendiente de integración")+'</section>'+
    '<div class="grid-two">'+panel("Conexión Stripe",details+'<p class="small">Estado de la última sincronización. La autorización se realiza directamente con Stripe.</p>'+stripeConnectionInstructions())+
    panel("Preparación de la migración",'<div class="notice">No se habilitarán cobros nuevos hasta validar la cuenta comercial, el catálogo y el destino de las compras.</div><div class="split-row"><span>Productos y precios</span><strong>Por validar</strong></div><div class="split-row"><span>Confirmación de pagos</span><strong>Por validar</strong></div><div class="split-row"><span>Acceso a Academia Nicté Ha</span><strong>Por validar</strong></div>')+'</div>'+
    draftSection()+catalogPageSection()+panel("Historial de ventas",'<div class="empty">La consulta de transacciones y suscripciones está pendiente de configuración. No se muestran importes estimados.</div>');
}

function summary() {
  const newLeads=state.contacts.filter(c=> new Date(c.created_at).getTime() > Date.now()-30*86400000).length;
  const unread=state.conversations.reduce((s,c)=>s+Number(c.unread_count||0),0);
  const pending=state.appointments.filter(a=>a.status==="requested").length;
  const trafficReady=state.cloudflare?.status==="connected" && state.traffic.length>0;
  const visits=trafficReady ? state.traffic.filter(a=>new Date(a.metric_date).getTime()>Date.now()-30*86400000).reduce((s,a)=>s+Number(a.visits||0),0):null;
  let warning = "";
  if(needsActivation()) warning='<div class="notice">Algunas funciones están pendientes de habilitación. Contacta a soporte si necesitas asistencia.</div>';
  if(state.warnings.length) warning+='<div class="notice">Algunas áreas no respondieron: '+html(state.warnings.join(", "))+'. Revisa los permisos del workspace.</div>';
  const next = state.appointments.filter(a=>a.status==="confirmed"&&a.start_at&&new Date(a.start_at)>new Date())
    .sort((a,b)=>new Date(a.start_at)-new Date(b.start_at)).slice(0,5);
  const bookings=next.length ? '<div class="table-wrap"><table><thead><tr><th>Sesión</th><th>Fecha</th></tr></thead><tbody>'+next.map(a=>'<tr><td>'+html(a.title)+'</td><td>'+html(niceDate(a.start_at))+'</td></tr>').join("")+'</tbody></table></div>' :
    '<div class="empty">Todavía no hay sesiones confirmadas.</div>';
  return heading("Mi negocio, bajo control","El espacio privado donde administras tu relación con los clientes.")+warning+
    '<section class="stat-grid">'+stat("Contactos",state.contacts.length,"CRM de Guadalupe")+stat("Prospectos recientes",newLeads,"Últimos 30 días")+stat("Mensajes pendientes",unread,"Por revisar")+stat("Reservas por confirmar",pending,"Solicitudes")+'</section>'+commercialOverview()+
    '<div class="grid-two">'+panel("Próximas sesiones",bookings,'<button class="btn light" data-action="goto" data-target="reservas">Ver reservas</button>')+
    panel("Acciones rápidas",'<div class="action-grid"><button class="action" data-action="goto" data-target="direccion"><strong>Dirección comercial</strong><small>Metas y prioridades</small></button><button class="action" data-action="new-contact"><strong>+ Cliente</strong><small>Registrar contacto</small></button><button class="action" data-action="new-booking"><strong>+ Reserva</strong><small>Solicitar sesión</small></button><button class="action" data-action="goto" data-target="mensajes"><strong>Mensajes</strong><small>Revisar conversaciones</small></button></div>')+'</div>'+
    panel("Tráfico web",trafficReady?'<div class="stat-grid">'+stat("Visitas",visits,"Últimos 30 días")+stat("Páginas vistas",state.traffic.reduce((s,a)=>s+Number(a.pageviews||0),0),"Cloudflare")+'</div><button class="btn outline" data-action="goto" data-target="trafico">Ver evolución del tráfico →</button>':
     '<div class="empty">Métricas pendientes de configuración. Los datos aparecerán cuando se habilite la medición del sitio.</div>');
}
function contactsPage() {
  const visible=state.contacts.filter(c=>[c.display_name,c.email,c.phone,c.company_name].join(" ").toLowerCase().includes(state.search.toLowerCase()));
  const rows=visible.map(c=>'<tr><td><strong>'+html(c.display_name)+'</strong><br><small>'+html(c.company_name||"Particular")+'</small></td><td>'+html(c.email||"—")+'<br><small>'+html(c.phone||"")+'</small></td><td><select aria-label="Etapa de '+html(c.display_name)+'" data-stage="'+html(c.id)+'">'+stages.map(([v,t])=>'<option value="'+v+'"'+(c.stage===v?" selected":"")+'>'+t+'</option>').join("")+'</select></td><td>'+html(niceDate(c.created_at))+'</td></tr>').join("");
  return heading("Mi CRM","Personas interesadas en las sesiones y servicios de Guadalupe.",'<button class="btn primary" data-action="new-contact">+ Nuevo contacto</button>')+
    panel("Contactos registrados",'<div class="row-tools"><input type="search" id="crmSearch" placeholder="Buscar por nombre, correo o teléfono" value="'+html(state.search)+'"><span class="text-muted">'+visible.length+' registros</span></div>'+
    (rows?'<div class="table-wrap"><table><thead><tr><th>Nombre</th><th>Contacto</th><th>Etapa</th><th>Registro</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">No hay contactos que coincidan con tu búsqueda.</div>'));
}
function landingPage() {

  const surveys = state.surveys || [];
  const surveyRows = surveys.map(s => {
    const contact = state.contacts.find(c => c.id === s.contact_id);
    const display = s.submitted_name || contact?.display_name || "Participante anónimo";
    const detail = s.areas?.join(", ") || "Sin áreas";
    const supports = s.support?.join(", ") || "Sin preferencia";
    return '<tr><td><strong>'+html(display)+'</strong><br><small>'+html(s.submitted_contact || "Sin contacto")+'</small></td>'+
      '<td>'+html(detail)+'</td><td>'+html(supports)+'</td><td>'+html(s.desired_start || "No indicado")+'</td>'+
      '<td>'+html(s.information_interest || "No indicado")+'<br><small>'+(s.consent ? "Autorizó contacto" : "Sin autorización de contacto")+'</small></td>'+
      '<td>'+html(niceDate(s.created_at))+'</td></tr>';
  }).join("");
  const surveySection = panel("Encuestas de diagnóstico",
    surveys.length ? '<div class="table-wrap"><table><thead><tr><th>Participante</th><th>Áreas de interés</th><th>Apoyo solicitado</th><th>Momento</th><th>Información</th><th>Fecha</th></tr></thead><tbody>'+surveyRows+'</tbody></table></div>'
    : '<div class="empty">Todavía no hay respuestas de la encuesta de diagnóstico.</div>');
  // Esta vista utiliza las solicitudes del CRM que ya existen, sin crear una base paralela.
  // La atribución exacta a campañas requiere que el endpoint público registre source explícitamente.
  const matches = state.appointments.filter(a =>
    /landing[_-]?coaching[_-]?personal/i.test(a.source || "") ||
    (/coaching personal|sesión personal|sesion personal/i.test(a.title || "") && a.source !== "manual")
  );
  const contacts = new Map(state.contacts.map(c => [c.id,c]));
  const pending = matches.filter(a => a.status === "requested").length;
  const confirmed = matches.filter(a => a.status === "confirmed").length;
  const rows = matches.map(a => {
    const c = contacts.get(a.contact_id);
    const stage = c?.stage || "lead";
    return '<tr><td><strong>'+html(c?.display_name || "Contacto no disponible")+'</strong><br><small>'+html(c?.email || "Sin correo")+'</small><br><small>'+html(c?.phone || "Sin teléfono")+'</small></td>'+
      '<td>'+html(a.title || "Coaching personal")+'<br><small>'+html(a.source || "Origen no identificado")+'</small></td>'+
      '<td><span class="pill">'+html(bookingStatus[a.status] || a.status)+'</span><br><small>'+html(stages.find(s => s[0] === stage)?.[1] || stage)+'</small></td>'+
      '<td>'+html(niceDate(a.created_at))+'<br><small>'+html(a.requested_time_text || "")+'</small></td>'+
      '<td><button class="btn light" type="button" data-action="goto" data-target="reservas">Ver reserva</button></td></tr>';
  }).join("");
  return heading("Leads · Coaching personal","Solicitudes de coaching personal recibidas mediante el sistema de citas de Guadalupe.",
    '<a class="btn outline" href="/coaching-personal/" target="_blank" rel="noopener noreferrer">Ver landing ↗</a>')+
    '<section class="stat-grid">'+stat("Solicitudes relacionadas",matches.length,"Coaching personal")+stat("Por confirmar",pending,"Seguimiento pendiente")+stat("Confirmadas",confirmed,"Sesiones agendadas")+stat("Contactos identificados",new Set(matches.map(a=>a.contact_id).filter(id=>contacts.has(id))).size,"Cruce con CRM")+'</section>'+
    '<div class="notice">Esta vista identifica solicitudes de coaching personal registradas en Reservas. Para distinguir con certeza los contactos captados exclusivamente por la landing, la API pública debe guardar un origen específico. Las solicitudes sin cita aún no se capturan por este formulario.</div>'+
    surveySection + panel("Prospectos y solicitudes", rows
      ? '<div class="table-wrap"><table><thead><tr><th>Prospecto</th><th>Servicio / origen</th><th>Estado</th><th>Recibido</th><th>Acción</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
      : '<div class="empty">Aún no hay solicitudes de coaching personal identificables. Comprueba la publicación de la landing y su conexión con el CRM.</div>');
}
function messagesPage() {
  const left=state.conversations.map(c=>'<button type="button" class="message-item'+(state.selectedConversation===c.id?' selected':'')+'" data-conversation="'+html(c.id)+'"><strong>'+html(c.subject||"Conversación "+c.channel)+'</strong><small>'+html((c.last_message_preview||"Sin vista previa").slice(0,85))+'</small><small>'+html(niceDate(c.last_message_at))+' · '+html(c.unread_count||0)+' sin leer</small></button>').join("");
  const right=state.selectedConversation
    ? '<div class="message-thread">'+(state.messages.length?state.messages.map(m=>'<div class="bubble'+(m.direction==="outgoing"?' outgoing':'')+'">'+html(m.body||"Mensaje multimedia")+'<small>'+html(niceDate(m.sent_at||m.created_at))+'</small></div>').join(""):'<div class="empty">No se encontraron mensajes.</div>')+'</div><div class="row-tools"><span class="small">El envío manual desde esta bandeja está pendiente de habilitación.</span></div>'
    : '<div class="empty">Selecciona una conversación para ver su historial.</div>';
  return heading("Mis mensajes","Consulta las conversaciones de tus clientes y prospectos.")+
    panel("Bandeja de entrada",'<div class="message-layout"><div class="message-list">'+(left||'<div class="empty">No hay conversaciones disponibles.</div>')+'</div><div>'+right+'</div></div>');
}
function bookingsPage(){
  const map=new Map(state.contacts.map(c=>[c.id,c.display_name]));
  const rows=state.appointments.map(a=>'<tr><td><strong>'+html(map.get(a.contact_id)||"Contacto")+'</strong><br><small>'+html(a.title)+'</small></td><td>'+html(bookingStatus[a.status]||a.status)+'</td><td>'+html(niceDate(a.start_at))+'<br><small>'+html(a.requested_time_text||"")+'</small></td><td>'+(a.status==="requested" ? '<button class="btn light" data-action="confirm-booking" data-booking="'+html(a.id)+'">Confirmar</button>':'—')+'</td></tr>').join("");
  return heading("Reservas","Controla solicitudes de sesiones y horarios confirmados.",'<button class="btn primary" data-action="new-booking">+ Solicitar reserva</button>')+
    panel("Todas las reservas",rows?'<div class="table-wrap"><table><thead><tr><th>Sesión</th><th>Estado</th><th>Horario</th><th>Acción</th></tr></thead><tbody>'+rows+'</tbody></table></div>':
    '<div class="empty">Aún no hay reservas. Puedes registrar una solicitud para un contacto del CRM.</div>');
}
function calendarPage(){
  const reference=new Date(), base=new Date(reference.getFullYear(),reference.getMonth()+state.monthOffset,1);
  const year=base.getFullYear(),month=base.getMonth(),start=(base.getDay()+6)%7;
  const days=new Date(year,month+1,0).getDate();
  const monthLabel=new Intl.DateTimeFormat("es-MX",{month:"long",year:"numeric"}).format(base);
  const slots=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(x=>'<div class="text-muted" style="text-align:center;font-weight:800;font-size:11px">'+x+'</div>');
  for(let i=0;i<start;i++)slots.push('<div class="cal-day empty-day"></div>');
  for(let d=1;d<=days;d++){
    const day=String(year)+"-"+String(month+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");
    const matching=state.appointments.filter(a=>a.start_at&&new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(a.start_at))===day&&a.status==="confirmed");
    slots.push('<div class="cal-day'+(day===new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())?' today':'')+'"><strong>'+d+'</strong>'+matching.map(a=>'<span class="cal-booking">'+html(a.title)+'</span>').join('')+'</div>');
  }
  return heading("Calendario","Consulta tus sesiones confirmadas y las fechas disponibles.")+
    panel("Mi agenda",'<div class="calendar-heading"><button class="btn light" data-action="prev-month">← Anterior</button><h2>'+html(monthLabel)+'</h2><button class="btn light" data-action="next-month">Siguiente →</button></div><div class="calendar-wrap">'+slots.join('')+'</div><p class="small" style="margin-top:16px">Las reservas sin confirmar no bloquean el calendario. Confírmalas desde Reservas.</p>');
}
function trafficPage(){
  const connected=state.cloudflare?.status==="connected";
  const latest=state.traffic.filter(row=>new Date(row.metric_date).getTime()>Date.now()-30*86400000);
  const max=Math.max(1,...latest.map(d=>Number(d.visits||0)));
  const visits=latest.reduce((s,x)=>s+Number(x.visits||0),0);
  const views=latest.reduce((s,x)=>s+Number(x.pageviews||0),0);
  const bars=latest.map(row=>'<div class="bar-col" title="'+html(row.metric_date+': '+row.visits+' visitas')+'"><div class="bar" style="height:'+Math.max(1,Math.min(100,Number(row.visits||0)*100/max))+'%"></div></div>').join('');
  const breakdown=(rows)=>rows.length?rows.map(r=>'<div class="split-row"><span>'+html(r.dimension_value)+'</span><strong>'+fmt(Number(r.visits||0))+'</strong></div>').join(''):'<p class="text-muted">Sin datos.</p>';
  return heading("Tráfico web","Visitas y comportamiento de tu sitio web.")+
    (!connected?'<div class="notice">La medición del tráfico web está pendiente de configuración.</div>':'')+
    '<section class="stat-grid">'+stat("Visitas",connected&&latest.length?visits:null,"30 días")+stat("Páginas vistas",connected&&latest.length?views:null,"30 días")+stat("Fuentes disponibles",state.sources.length,"Referencias de Cloudflare")+stat("Última actualización",state.cloudflare?.last_synced_at?niceDate(state.cloudflare.last_synced_at):"—","Sincronización")+'</section>'+
    panel("Visitas por día",latest.length?'<div class="bars">'+bars+'</div>':'<div class="empty">El gráfico se habilitará al contar con visitas sincronizadas.</div>')+
    '<div class="grid-two" style="margin-top:20px">'+panel("Fuentes de visitas",breakdown(state.sources))+panel("Dispositivos",breakdown(state.devices))+'</div>';
}
function agentsPage(){
  const configured=!!state.agent;
  return heading("Mis agentes","Atención comercial y seguimiento de tus clientes.")+
    panel("Agente de atención",'<div class="notice">'+(configured?(state.agent.enabled?"Agente habilitado.":"Perfil de agente preparado, pero pendiente de habilitar."):"No hay un perfil disponible aún.")+'</div><p class="text-muted">El agente puede atender preguntas comerciales, registrar la intención de contratación y escalar solicitudes. No debe recopilar información confidencial del proceso de coaching.</p><p class="small">La configuración técnica del agente se gestiona mediante soporte.</p>')+
    (canManageDrafts()?panel("Inteligencia comercial",commercialIntelligenceSection(state,html),'<button class="btn light" data-action="goto" data-target="direccion">Ver dirección comercial</button>'):"")+
    '<p class="small" style="margin-top:20px">La configuración de agentes, mensajes salientes e integraciones se realiza en la plataforma central para mantener permisos, límites y trazabilidad.</p>';
}
function andyProspectsPage(){
  const messenger=new Map();
  for(const v of state.conversations.filter(v=>v.channel==="messenger")){
    if(!messenger.has(v.contact_id))messenger.set(v.contact_id,v);
  }
  const rows=state.contacts.filter(c=>messenger.has(c.id)&&c.ai_last_analyzed_at&&c.ai_lead_score!=null);
  const ready=rows.filter(c=>c.stage==="qualified");
  const hot=rows.filter(c=>c.ai_lead_temperature==="hot");
  const unavailable=state.warnings.some(w=>w.startsWith("contacts:")||w.startsWith("conversations:"));
  const cards=rows.map(c=>{
    const v=messenger.get(c.id), score=Math.max(0,Math.min(100,Number(c.ai_lead_score)||0));
    return '<article class="panel andy-card"><div class="andy-card-top"><div><span class="eyebrow">MESSENGER · ANDY</span><h2>'+html(c.display_name||"Prospecto")+'</h2><p>'+html(c.ai_service_interest||"Servicio por identificar")+'</p></div><span class="pill">'+html(c.ai_lead_temperature==="hot"?"Interés alto":c.ai_lead_temperature==="warm"?"Interés medio":"Interés inicial")+'</span></div>'+
    '<div class="andy-score"><strong>'+score+'/100</strong><progress max="100" value="'+score+'"></progress></div>'+
    '<p class="small">Teléfono: '+html(c.phone||"Pendiente")+' · '+html(c.owner_user_id?"Responsable asignado":"Sin responsable")+'</p>'+
    '<label>Etapa comercial<select data-stage="'+html(c.id)+'">'+stages.map(([k,t])=>'<option value="'+k+'"'+(c.stage===k?' selected':'')+'>'+t+'</option>').join("")+'</select></label>'+
    '<p class="small">Último análisis: '+html(niceDate(c.ai_last_analyzed_at))+'</p>'+
    '<div class="andy-actions"><button class="btn outline" data-action="open-conversation" data-id="'+html(v.id)+'">Ver conversación</button>'+
    (c.phone?'<button class="btn primary" data-action="andy-whatsapp" data-id="'+html(c.id)+'">Revisar autorización y WhatsApp</button>':'')+'</div></article>';
  }).join("");
  const alerts=(state.andyAlerts||[]).map(n=>'<div class="follow-row"><div><strong>'+html(n.title)+'</strong><small>'+html(n.body)+'</small><small>'+html(niceDate(n.created_at))+(n.read_at?'':' · Sin leer')+'</small></div></div>').join("");
  return heading("Prospectos de Andy","Seguimiento comercial de las conversaciones de Messenger analizadas por Andy.",'<button class="btn outline" data-action="refresh-dashboard">Actualizar</button>')+
    (unavailable?'<div class="notice error">No fue posible consultar los datos completos. Actualiza o revisa tus permisos.</div>':'')+
    '<section class="stat-grid">'+stat("Analizados",unavailable?null:rows.length,"Registros cargados")+stat("Interés alto",unavailable?null:hot.length,"Calificación de Andy")+stat("Calificados",unavailable?null:ready.length,"Etapa comercial")+stat("Con teléfono",unavailable?null:rows.filter(c=>c.phone).length,"No equivale a autorización")+'</section>'+
    '<div class="andy-grid">'+(cards||'<div class="empty">No hay prospectos analizados disponibles.</div>')+'</div>'+
    panel("Alertas comerciales",'<div id="andyLiveAlerts">'+andyAlertRows()+'</div>')+
    '<p class="small">Vista de los registros cargados; el estado comercial no confirma pagos ni inscripciones.</p>';
}
async function andyWhatsApp(id){
  const contact=state.contacts.find(c=>c.id===id);
  const conversation=state.conversations.find(v=>v.contact_id===id&&v.channel==="messenger");
  if(!contact?.phone||!conversation)return;
  const sessionUser=state.user?.id;
  try{
    const messages=await db("conversation_messages",{query:workspaceQuery("id,body,direction,sent_at","conversation_id=eq."+urlParam(conversation.id)+"&order=sent_at.desc&limit=30")});
    if(state.user?.id!==sessionUser||!sessionUser)return;
    const fields=[field("Confirma el número internacional autorizado (incluye código de país)","phone","tel",true)];
    fields[0].querySelector("input").value=contact.phone;
    const evidence=document.createElement("div");evidence.className="message-thread";
    for(const m of messages.slice().reverse()){const item=document.createElement("div");item.className="bubble"+(m.direction==="outgoing"?" outgoing":"");item.textContent=(m.direction==="outgoing"?"Equipo / Andy: ":"Prospecto: ")+(m.body||"");evidence.append(item);}
    const check=document.createElement("label");const input=document.createElement("input");input.type="checkbox";input.name="consent";input.required=true;check.append(input,document.createTextNode("Verifiqué que el prospecto autorizó expresamente el contacto por WhatsApp y no lo revocó."));
    dialog("Verificar autorización de WhatsApp",[evidence,...fields,check],async data=>{
      if(state.user?.id!==sessionUser||data.get("consent")!=="on")throw Error("Confirma la autorización.");
      const raw=String(data.get("phone")).trim();
      if(!/^\+?[1-9][0-9 ()-]{9,22}$/.test(raw))throw Error("Introduce un número internacional válido.");
      const digits=raw.replace(/\D/g,"");if(digits.length<10||digits.length>15)throw Error("Revisa el código de país y el teléfono.");
      const url="https://wa.me/"+digits;
      const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Abrir WhatsApp";link.className="btn primary";
      const notice=document.createElement("div");notice.className="notice success";notice.append("Autorización revisada por el operador. ",link);
      document.body.append(notice);notice.style.cssText="position:fixed;bottom:90px;right:20px;z-index:40";setTimeout(()=>notice.remove(),30000);
    });
  }catch(error){stateMessage(error.message,"error");}
}
let alertTimer=null, alertEpoch=0, alertBusy=false, alertFailure=false;
let seenAlerts=new Set();
function renderBell(){
  const button=$("#notificationBell"), count=$("#notificationCount"), list=$("#notificationList");
  if(!button||!count||!list)return;
  const rows=state.andyAlerts||[], unread=rows.filter(n=>!n.read_at).length;
  count.hidden=!unread||alertFailure;count.textContent=unread>29?"29+":String(unread);
  button.setAttribute("aria-label",alertFailure?"Notificaciones: conexión no disponible":"Notificaciones comerciales: "+unread+" sin leer en las últimas "+rows.length);
  list.innerHTML=alertFailure?'<p class="notice error">No fue posible actualizar las alertas. Intenta nuevamente.</p>':rows.length?rows.map(n=>'<article class="bell-item"><strong>'+html(n.title)+'</strong><p>'+html(n.body)+'</p><small>'+html(niceDate(n.created_at))+(n.read_at?'':' · Sin leer')+'</small></article>').join(""):'<p class="empty">No hay alertas comerciales.</p>';
}
async function refreshBell(){
  if(alertBusy||!state.user?.id||document.hidden)return;
  const epoch=alertEpoch,user=state.user.id;alertBusy=true;
  try{
    const rows=await db("notifications",{query:workspaceQuery("id,title,body,event_type,entity_id,created_at,read_at","user_id=eq."+urlParam(user)+"&event_type=in.(human_attention_required,hot_lead_detected,purchase_intent_detected)&order=created_at.desc&limit=30")});
    if(epoch!==alertEpoch||state.user?.id!==user)return;
    const fresh=(rows||[]).filter(n=>!seenAlerts.has(n.id)&&!n.read_at);
    state.andyAlerts=rows||[];alertFailure=false;
    seenAlerts=new Set(state.andyAlerts.map(n=>n.id));
    if(fresh.length)$("#notificationLive").textContent="Nuevas alertas comerciales: "+fresh.length+". Abre la campanita para revisarlas.";
    renderBell();
    const target=$("#andyLiveAlerts");
    if(target)target.innerHTML=andyAlertRows();
  }catch(e){if(epoch===alertEpoch){alertFailure=true;renderBell();const target=$("#andyLiveAlerts");if(target)target.innerHTML=andyAlertRows();}}
  finally{if(epoch===alertEpoch)alertBusy=false;}
}
function andyAlertRows(){
  if(alertFailure)return '<div class="notice error">No se pudieron actualizar las alertas.</div>';
  return (state.andyAlerts||[]).map(n=>'<div class="follow-row"><div><strong>'+html(n.title)+'</strong><small>'+html(n.body)+'</small><small>'+html(niceDate(n.created_at))+(n.read_at?'':' · Sin leer')+'</small></div></div>').join("")||'<div class="empty">No hay alertas comerciales disponibles.</div>';
}
function startBell(){
  stopBell();seenAlerts=new Set((state.andyAlerts||[]).map(n=>n.id));alertFailure=state.warnings.some(w=>w.startsWith("notifications:"));renderBell();
  refreshBell();alertTimer=setInterval(refreshBell,15000);
}
function stopBell(){
  alertEpoch++;alertBusy=false;clearInterval(alertTimer);alertTimer=null;seenAlerts.clear();alertFailure=false;
  const pop=$("#notificationPopover");if(pop)pop.hidden=true;
  $("#notificationBell")?.setAttribute("aria-expanded","false");
  if($("#notificationList"))$("#notificationList").replaceChildren();
  if($("#notificationCount"))$("#notificationCount").hidden=true;
  if($("#notificationLive"))$("#notificationLive").textContent="";
}
$("#notificationBell")?.addEventListener("click",()=>{
  const pop=$("#notificationPopover");if(!pop)return;pop.hidden=!pop.hidden;
  $("#notificationBell").setAttribute("aria-expanded",String(!pop.hidden));
  if(!pop.hidden)refreshBell();
});
$("#notificationRefresh")?.addEventListener("click",refreshBell);
$("#notificationGo")?.addEventListener("click",()=>{ $("#notificationPopover").hidden=true;$("#notificationBell").setAttribute("aria-expanded","false");nav("andy");});
document.addEventListener("keydown",e=>{const pop=$("#notificationPopover");if(e.key==="Escape"&&pop&&!pop.hidden){pop.hidden=true;$("#notificationBell").setAttribute("aria-expanded","false");$("#notificationBell").focus();}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshBell();});
const mailCatalog=[
 ["academy_welcome","Bienvenida a Academia Nicté Ha","Desplegada","Primer acceso elegible a la academia."],
 ["faro_welcome","La Mujer del Faro","Desplegada","Matrícula nueva, activa y vigente."],
 ["legado_welcome","Programa Legado","Condicionada","Requiere publicación del curso; paquetes sin diferenciar."],
 ["coaching_welcome","Certificación en Coaching","Pendiente","Falta el registro de generaciones e inscripciones."],
 ["book_acquired","Acceso a libros digitales","Condicionada","Requiere libro publicado, archivo accesible y permiso vigente."],
 ["learning_reminder","Recordatorio de aprendizaje","Pendiente","Faltan consentimiento, actividad y programación."],
 ["course_completed","Finalización de La Mujer del Faro","Desplegada","Requiere capítulos y cierre académico completos."],
 ["ixchel_invite","Invitación a Comunidad IXCHEL","Pendiente","Faltan consentimiento y conciliación de membresías."]
];
const mailLabels={pending:"Pendiente",processing:"Procesando",accepted:"Aceptado por proveedor",delivered:"Entregado",failed:"Fallido",bounced:"Rebotado",suppressed:"Suprimido"};
function communicationsPage(){
  if(!["owner","admin"].includes(state.role))return heading("Comunicaciones","Acceso reservado a propietarios y administradores.");
  const catalog=mailCatalog.map(([key,name,status,detail])=>'<tr><td><strong>'+html(name)+'</strong><br><small>'+html(detail)+'</small></td><td><span class="pill">'+html(status)+'</span></td></tr>').join("");
  return heading("Comunicaciones","Supervisa los correos institucionales de Academia Nicté Ha.",'<button class="btn outline" data-action="refresh-mail">Actualizar</button>')+
  '<section class="panel" style="margin-bottom:18px"><div class="panel-head"><div><span class="eyebrow">CORREOS INSTITUCIONALES</span><h2>Rendimiento de envíos</h2></div></div><div id="mailHistory" aria-live="polite"><p class="text-muted">Consultando historial de correos…</p></div></section>'+
  '<section class="panel" style="margin-bottom:18px"><div class="panel-head"><div><span class="eyebrow">CATÁLOGO ACADÉMICO</span><h2>Automatizaciones</h2></div></div><div class="stat-grid">'+stat("Plantillas",8,"Preparadas")+stat("Desplegadas",5,"Incluye 2 condicionadas")+stat("Pendientes",3,"Integración requerida")+stat("Pruebas integrales","Pend.","No verificadas")+'</div><p class="text-muted">Inventario técnico de solo lectura; no confirma el estado de los secretos ni permite activar envíos. Los eventos desplegados se evalúan al acceder a la academia.</p><div class="table-wrap"><table><thead><tr><th>Comunicación</th><th>Implementación</th></tr></thead><tbody>'+catalog+'</tbody></table></div></section>'+
  '<section class="panel"><div class="panel-head"><h2>Próximas funciones</h2></div><p class="text-muted">Seguimiento de entrega por webhook, historial individual autorizado, vista previa y pruebas controladas, preferencias y activación por evento. Todavía no disponibles.</p></section>';
}
async function refreshMailHistory(){
  const target=$("#mailHistory");
  if(!target||state.page!=="comunicaciones"||!["owner","admin"].includes(state.role))return;
  const priorEvent=target.querySelector("#mailEventFilter")?.value||"",priorStatus=target.querySelector("#mailStatusFilter")?.value||"";
  const epoch=String(Number(target.dataset.epoch||0)+1);target.dataset.epoch=epoch;
  target.setAttribute("aria-busy","true");
  try{
    const rows=await db("ggp_mail_outbox",{query:workspaceQuery("id,event_type,status,created_at,updated_at","order=created_at.desc&limit=100")});
    if(!target.isConnected||state.page!=="comunicaciones"||target.dataset.epoch!==epoch)return;
    if(!Array.isArray(rows))throw Error("Invalid history");
    const events=Object.fromEntries(mailCatalog.map(([key,name])=>[key,name]));
    const count=(...statuses)=>rows.filter(r=>statuses.includes(r.status)).length;
    target.innerHTML='<div class="stat-grid">'+stat("Aceptados",count("accepted","delivered"),"Incluye entregados")+stat("Entregados",count("delivered"),"Confirmados")+stat("En proceso",count("pending","processing"),"Pendientes y procesando")+stat("Incidencias",count("failed","bounced","suppressed"),"Fallidos, rebotes y suprimidos")+'</div><p class="text-muted">Últimos '+rows.length+' registros (máximo 100). No son totales históricos. Sin webhook de entrega, la cifra de entregados puede estar incompleta.</p>'+
    (count("failed","bounced","processing")?'<p class="notice" role="status">Hay envíos fallidos, rebotados o en procesamiento que requieren revisión. No se realizarán reintentos desde esta pantalla.</p>':'')+
    '<div class="grid-two"><label>Tipo de correo<select id="mailEventFilter"><option value="">Todos</option>'+mailCatalog.map(([key,name])=>'<option value="'+html(key)+'">'+html(name)+'</option>').join("")+'</select></label><label>Estado<select id="mailStatusFilter"><option value="">Todos</option>'+Object.entries(mailLabels).map(([key,name])=>'<option value="'+html(key)+'">'+html(name)+'</option>').join("")+'</select></label></div><div id="mailFiltered"></div>';
    const event=target.querySelector("#mailEventFilter"),status=target.querySelector("#mailStatusFilter"),out=target.querySelector("#mailFiltered");
    event.value=priorEvent;status.value=priorStatus;
    const show=()=>{
     const filtered=rows.filter(r=>(!event.value||r.event_type===event.value)&&(!status.value||r.status===status.value));
     out.innerHTML='<p class="text-muted">'+filtered.length+' de '+rows.length+' registros</p>'+(filtered.length?'<div class="table-wrap"><table><thead><tr><th>Correo</th><th>Estado</th><th>Creado</th><th>Última actualización</th></tr></thead><tbody>'+filtered.map(r=>'<tr><td>'+html(events[r.event_type]||r.event_type)+'</td><td><span class="pill">'+html(mailLabels[r.status]||r.status)+'</span></td><td>'+html(niceDate(r.created_at))+'</td><td>'+html(niceDate(r.updated_at))+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">'+(rows.length?'No hay registros que coincidan con los filtros.':'No hay correos registrados en el historial académico.')+'</div>');
    };
    event.addEventListener("change",show);status.addEventListener("change",show);show();
  }catch{if(target.isConnected&&target.dataset.epoch===epoch)target.textContent="No fue posible consultar el historial. Revisa la conexión o los permisos; no se muestran cifras estimadas.";}
  finally{if(target.isConnected&&target.dataset.epoch===epoch)target.removeAttribute("aria-busy");}
}
function render(){
  const pages={inicio:summary,direccion:()=>commercialDirectionPage(state,{heading,stat,panel,html,intelligenceSection:commercialIntelligenceSection,measurementsSection:commercialMeasurementsSection,webinarsSection:commercialWebinarsSection}),clientes:contactsPage,andy:andyProspectsPage,landing:landingPage,mensajes:messagesPage,reservas:bookingsPage,calendario:calendarPage,trafico:trafficPage,agentes:agentsPage,pagos:paymentsPage,comunicaciones:communicationsPage};
  if(state.page==="meta"){
    $("#view").replaceChildren(metaCampaignsPage({heading,panel,workspaceId:WORKSPACE_ID,db,appointments:state.appointments,contacts:state.contacts}));
  } else {
    $("#view").innerHTML=(pages[state.page]||summary)();
  }
  if(state.page==="comunicaciones")refreshMailHistory();
  $("#syncState").textContent=state.warnings.length?"Conexión parcial":"Conectado";renderBell();
}
function dialog(title,fields,onSubmit){
  const backdrop=document.createElement("div");
  backdrop.className="dialog";
  const inner=document.createElement("div");
  inner.className="dialog-inner";
  const h=document.createElement("h2");h.textContent=title;
  const form=document.createElement("form");form.append(...fields);
  const buttons=document.createElement("div");buttons.className="dialog-buttons";
  const cancel=document.createElement("button");cancel.type="button";cancel.className="btn light";cancel.textContent="Cancelar";
  cancel.addEventListener("click",()=>backdrop.remove());
  const save=document.createElement("button");save.type="submit";save.className="btn primary";save.textContent="Guardar";
  buttons.append(cancel,save);form.append(buttons);
  form.addEventListener("submit",async e=>{
    e.preventDefault();save.disabled=true;
    try{await onSubmit(new FormData(form));backdrop.remove();await load();render();stateMessage("Guardado correctamente.","success");}
    catch(error){save.disabled=false;const warning=document.createElement("p");warning.className="notice error";warning.textContent=error.message;form.prepend(warning);}
  });
  inner.append(h,form);backdrop.append(inner);
  backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.remove()});
  document.body.append(backdrop);
}
function field(label,name,type="text",required=false,options=null){
  const holder=document.createElement("label");holder.textContent=label;
  let input;
  if(options){
    input=document.createElement("select");
    for(const [value,name] of options){const opt=document.createElement("option");opt.value=value;opt.textContent=name;input.append(opt);}
  } else {input=document.createElement(type==="textarea"?"textarea":"input");if(type!=="textarea")input.type=type;}
  input.name=name;input.required=required;holder.append(input);
  return holder;
}
function newContact(){
  dialog("Nuevo contacto",[
    field("Nombre completo","name","text",true),
    field("Correo electrónico","email","email"),
    field("Teléfono","phone","tel"),
    field("Empresa (opcional)","company","text"),
  ],async data=>{
    await db("contacts",{method:"POST",query:"select=id",prefer:"return=representation",body:{
      workspace_id:WORKSPACE_ID,display_name:String(data.get("name")).trim().slice(0,140),
      email:String(data.get("email")||"").trim()||null,
      phone:String(data.get("phone")||"").trim()||null,
      company_name:String(data.get("company")||"").trim()||null,
      source:"portal_guadalupe",stage:"lead",status:"lead",
    }});
  });
}
function newBooking(){
  if(!state.contacts.length){stateMessage("Primero registra un contacto en el CRM.","error");return;}
  const options=state.contacts.map(c=>[c.id,c.display_name]);
  dialog("Solicitar reserva",[
    field("Contacto","contact","select",true,options),
    field("Motivo de la sesión","title","text",true),
    field("Fecha u horario preferido","preferred","text",true),
  ],async data=>{
    await db("appointments",{method:"POST",query:"select=id",prefer:"return=representation",body:{
      workspace_id:WORKSPACE_ID,contact_id:String(data.get("contact")),title:String(data.get("title")).trim(),
      requested_time_text:String(data.get("preferred")).trim(),
      status:"requested",source:"manual",timezone:"America/Mexico_City",
    }});
  });
}
function confirmBooking(id) {
  // El campo datetime-local se interpreta explícitamente en zona horaria CDMX,
  // que permanece UTC−06:00 en 2026. Evitamos usar el huso del navegador.
  const dateField=field("Fecha y hora de inicio (Ciudad de México)","start","datetime-local",true);
  const duration=field("Duración en minutos","minutes","number",true);
  duration.querySelector("input").min="15";
  duration.querySelector("input").value="60";
  dialog("Confirmar sesión", [dateField,duration],async data=>{
    const local=String(data.get("start"));
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local))throw new Error("Introduce fecha y hora válidas.");
    const start=new Date(local+":00-06:00");
    if(!Number.isFinite(start.valueOf())||start.getTime()<Date.now())throw new Error("Selecciona una fecha futura.");
    const minutes=Number(data.get("minutes"));
    if(minutes<15||minutes>480)throw new Error("Duración no válida.");
    const end=new Date(start.getTime()+minutes*60000);
    const overlapping=state.appointments.some(a=>a.id!==id&&a.status==="confirmed"&&a.start_at&&a.end_at&&
      start<new Date(a.end_at)&&end>new Date(a.start_at));
    if(overlapping)throw new Error("Ya existe una sesión confirmada en ese intervalo.");
    await db("appointments",{method:"PATCH",query:"id=eq."+urlParam(id)+"&workspace_id=eq."+WORKSPACE_ID,
      prefer:"return=minimal",body:{status:"confirmed",start_at:start.toISOString(),end_at:end.toISOString()}});
  });
}
async function selectConversation(id){
  state.selectedConversation=id;state.messages=[];render();
  try{state.messages=await db("conversation_messages",{
    query:workspaceQuery("id,body,direction,created_at,sent_at",
      "conversation_id=eq."+urlParam(id)+"&order=created_at.asc&limit=100"),
  });}catch(e){stateMessage(e.message,"error")}render();
}
function logout(){
  // Eliminamos credenciales locales incluso cuando el servidor no responde.
  stopBell();state.session=null;state.user=null;persist();
  $("#portal").hidden=true;$("#login").hidden=false;
  state.contacts=[];state.andyAlerts=[];state.conversations=[];state.selectedConversation=null;state.messages=[];state.appointments=[];state.commercialTasks=[];state.tasksError=false;state.tasksLimited=false;state.commercialMeasurements=[];state.measurementsError=false;state.measurementsLimited=false;state.commercialWebinarLinks=[];state.commercialWebinarEvents=[];state.commercialWebinarSessions=[];state.commercialWebinarRegistrations=[];state.webinarsError=false;state.webinarsLimited=false;state.commercialDrafts=[];state.commercialProjects=[];state.projectsError=false;state.role=null;
  $("#loginForm").reset();
}
async function enter(){
  await verifyMember();
  await load();
  $("#login").hidden=true;$("#portal").hidden=false;if(!stripeReturn())nav("inicio");startBell();
}
async function start(){
  if(!API_URL || !PUBLISHABLE_KEY || !WORKSPACE_ID){
    $("#loginError").hidden=false;
    $("#loginError").textContent="El acceso al panel está pendiente de configuración. Contacta a soporte.";
    $("#loginForm button[type=submit]").disabled=true;return;
  }
  restore();
  if(!state.session)return;
  try{await token();await enter();}
  catch(error){logout();$("#loginError").hidden=false;$("#loginError").textContent=error.message;}
}
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const button=e.currentTarget.querySelector("button[type=submit]");
  button.disabled=true;$("#loginError").hidden=true;
  try{
    const data=new FormData(e.currentTarget);
    const tokens=await authFetch("token?grant_type=password","POST",{
      email:String(data.get("email")),password:String(data.get("password")),
    });
    state.session=tokens;persist();await enter();
  }catch(error){logout();$("#loginError").hidden=false;$("#loginError").textContent=error.message;}
  finally{button.disabled=false;}
});
$("#logout").addEventListener("click",async()=>{try{await authFetch("logout","POST")}catch{}logout()});
document.querySelectorAll("[data-page]").forEach(el=>el.addEventListener("click",()=>nav(el.dataset.page)));
$("#view").addEventListener("click",e=>{
  const conversation=e.target.closest("[data-conversation]");
  if(conversation){selectConversation(conversation.dataset.conversation);return;}
  const el=e.target.closest("[data-action]");
  if(!el)return;
  const action=el.dataset.action;
  if(action==="goto"){if(el.dataset.target==="clientes")state.search="";nav(el.dataset.target);}
  if(action==="find-contact"){state.search=el.dataset.name||"";nav("clientes");}
  if(action==="andy-whatsapp")andyWhatsApp(el.dataset.id);
  if(action==="open-conversation"){nav("mensajes");selectConversation(el.dataset.id);}
  if(action==="refresh-dashboard"){el.disabled=true;load().then(()=>render()).catch(error=>{el.disabled=false;stateMessage(error.message,"error");});}
  if(action==="refresh-mail")refreshMailHistory();
  if(action==="connect-stripe")connectStripe(el);
  if(action==="new-measurement")newCommercialMeasurement(el.dataset.project);
  if(action==="new-task")editCommercialTask(el.dataset.project);
  if(action==="edit-task")editCommercialTask(el.dataset.project,el.dataset.id);
  if(action==="new-project")editCommercialProject();
  if(action==="edit-project")editCommercialProject(el.dataset.id);
  if(action==="new-draft")editCommercialDraft();
  if(action==="edit-draft")editCommercialDraft(el.dataset.id);
  if(action==="new-contact")newContact();
  if(action==="new-booking")newBooking();
  if(action==="confirm-booking")confirmBooking(el.dataset.booking);
  if(action==="prev-month"){state.monthOffset--;render();}
  if(action==="next-month"){state.monthOffset++;render();}
});
$("#view").addEventListener("input",e=>{
  if(e.target?.id!=="crmSearch")return;
  const location=e.target.selectionStart;
  state.search=e.target.value;render();
  const search=$("#crmSearch");if(search){search.focus();search.setSelectionRange(location,location);}
});
$("#view").addEventListener("change",async e=>{
  if(!e.target.dataset.stage)return;
  const stage=e.target.value,id=e.target.dataset.stage;
  if(!stages.some(s=>s[0]===stage))return;
  e.target.disabled=true;
  try{await db("contacts",{method:"PATCH",query:"id=eq."+urlParam(id)+"&workspace_id=eq."+WORKSPACE_ID,
    prefer:"return=representation",body:{stage,status:stage==="customer"?"customer":stage==="lost"?"inactive":stage==="lead"?"lead":"prospect"}}).then(rows=>{if(!rows?.length)throw Error("No se guardó la etapa. Revisa tus permisos.");});
    await load();render();stateMessage("Etapa actualizada.","success");}
  catch(error){stateMessage(error.message,"error");e.target.disabled=false;}
});
start();
