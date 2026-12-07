// Private dashboard: consumes the existing authorized workspace state, without embedding campaign data.
export function commercialSnapshot(state, now=Date.now()){
  const missing=table=>state.warnings.some(w=>w.startsWith(table+":"));
  const contacts=missing("contacts")?null:state.contacts;
  const conversations=missing("conversations")?null:state.conversations;
  const appointments=missing("appointments")?null:state.appointments;
  const count=(rows,predicate)=>rows===null?null:rows.filter(predicate).length;
  const stages=["lead","contacted","qualifying","qualified","appointment","proposal","negotiation","customer","lost"];
  const trafficReady=!missing("workspace_cloudflare_daily_metrics")&&!missing("workspace_cloudflare_connections")&&state.cloudflare?.status==="connected"&&state.traffic.length>0;
  return {
    newLeads:count(contacts,x=>x.stage==="lead"),
    opportunities:count(contacts,x=>["qualified","appointment","proposal","negotiation"].includes(x.stage)),
    unread:count(conversations,x=>Number(x.unread_count)>0),
    pending:count(appointments,x=>x.status==="requested"),
    contacts:contacts?.length??null,
    stages:stages.map(stage=>[stage,count(contacts,x=>x.stage===stage)]),
    visits:trafficReady?state.traffic.filter(x=>{const day=Date.parse(x.metric_date);return day>now-30*86400000&&day<=now;}).reduce((sum,x)=>sum+Number(x.visits||0),0):null,
    draftCount:["owner","admin"].includes(state.role)&&!state.draftsError?state.commercialDrafts.filter(x=>x.status==="draft").length:null,
    stripe:missing("workspace_payment_connections")?"No disponible":state.paymentConnection?.status==="connected"&&state.paymentConnection.charges_enabled&&state.paymentConnection.livemode?"Conexión registrada en producción":state.paymentConnection?"Requiere revisión":"Sin conexión registrada"
  };
}
export function commercialProjectsSection(state,html){
  if(!["owner","admin"].includes(state.role))return '<p class="small">Los proyectos comerciales requieren permisos de administración.</p>';
  if(state.projectsError)return '<div class="notice error">No fue posible consultar los proyectos. Actualiza el panel.</div>';
  const money=(minor,currency)=>new Intl.NumberFormat("es-MX",{style:"currency",currency,currencyDisplay:"code"}).format(Number(minor)/100);
  const statuses={draft:"Borrador",approved:"Aprobado internamente",active:"En ejecución",completed:"Concluido",archived:"Archivado"};
  const row=(label,value)=>'<div class="split-row"><span>'+html(label)+'</span><strong>'+html(value)+'</strong></div>';
  const rows=(state.commercialProjects||[]).map(p=>'<article class="direction-project"><div class="panel-head"><div><strong>'+html(p.name)+'</strong><br><small>'+html(p.starts_on)+' — '+html(p.ends_on)+'</small></div><span class="pill">'+html(statuses[p.status]||"Por revisar")+'</span></div>'+row("Meta mínima / aspiracional",p.target_min+" / "+p.target_stretch)+row("Precio por unidad",money(p.unit_price_minor,p.revenue_currency))+row("Facturación bruta objetivo",money(Number(p.unit_price_minor)*Number(p.target_min),p.revenue_currency))+row("Facturación aspiracional",money(Number(p.unit_price_minor)*Number(p.target_stretch),p.revenue_currency))+row("Presupuesto planificado",money(p.budget_minor,p.budget_currency))+'<p class="small">Avance de ventas: pendiente de atribución y conciliación de pagos.</p>'+(p.description?'<p class="text-muted">'+html(p.description)+'</p>':"")+'<button type="button" class="btn light" data-action="edit-project" data-id="'+html(p.id)+'">Editar proyecto</button></article>').join("");
  return '<button type="button" class="btn primary" data-action="new-project">+ Nuevo proyecto</button><p class="small">Hasta 200 proyectos recientes. Las metas y presupuestos son planificación; no activan publicidad ni cobros.</p>'+(rows||'<div class="empty">Aún no hay proyectos comerciales registrados.</div>');
}
export function commercialDirectionPage(state,{heading,stat,panel,html}){
  const s=commercialSnapshot(state);
  const button=(label,target)=>'<button type="button" class="btn light" data-action="goto" data-target="'+target+'">'+html(label)+'</button>';
  const cell=(label,value)=>'<div class="split-row"><span>'+html(label)+'</span><strong>'+html(value??"No disponible")+'</strong></div>';
  const task=(label,value,target)=>'<div class="direction-task"><div><strong>'+html(label)+'</strong><small>'+html(value)+'</small></div>'+button("Revisar",target)+'</div>';
  const section=(num,title,desc,body)=>panel(title,'<p class="text-muted">'+html(desc)+'</p>'+body,'<span class="pill">'+num+'</span>');
  const stageLabels=["Nuevo","Contactado","En evaluación","Calificado","Cita","Propuesta","Negociación","Cliente","No convertido"];
  const offers=["owner","admin"].includes(state.role)?cell("Ofertas en borrador",s.draftCount)+button("Gestionar ofertas","pagos"):'<p class="small">Las ofertas privadas requieren permisos de administración.</p>';
  return heading("Dirección comercial","Organiza el negocio, supervisa oportunidades y prioriza acciones.",'<button type="button" class="btn outline" data-action="refresh-dashboard">Actualizar</button>')+
    '<p class="notice">Los conteos corresponden a los registros cargados del CRM general, no al total histórico ni a una campaña específica. Los objetivos se guardan por proyecto. Los ingresos y conversiones aún requieren atribución a campañas.</p>'+
    '<section class="stat-grid">'+stat("Prospectos nuevos",s.newLeads,"Etapa Nuevo · registros cargados")+stat("Oportunidades",s.opportunities,"Calificados, citas, propuestas y negociación")+stat("Conversaciones sin leer",s.unread,"Conversaciones cargadas")+stat("Reservas pendientes",s.pending,"Solicitudes por confirmar")+'</section>'+
    '<div class="direction-grid">'+
    section("01","Mi negocio","Unidades comerciales y recursos del negocio.",'<ul class="direction-list"><li>Coaching y consultoría</li><li>Academia y programas</li><li>Certificaciones</li><li>Libros y biblioteca</li><li>Comunidad</li></ul>'+button("Consultar catálogo y ofertas","pagos"))+
    section("02","Mis objetivos","Define metas con la dirección antes de iniciar una campaña.",commercialProjectsSection(state,html)+offers)+
    section("03","Mis campañas","Supervisa los canales y las ofertas desde sus módulos existentes.",button("Meta y campañas","meta")+' '+button("Leads de la landing","landing"))+
    section("04","Mis oportunidades","Distribución por etapa de los contactos cargados.",s.stages.map((x,i)=>cell(stageLabels[i],x[1])).join("")+button("Abrir Mi CRM","clientes"))+
    section("05","Mis resultados","Indicadores disponibles y estado de las integraciones.",cell("Contactos cargados",s.contacts)+cell("Visitas web · últimos 30 días disponibles",s.visits)+cell("Stripe",s.stripe)+cell("Ingresos cobrados","Pendiente de integración")+button("Tráfico web","trafico")+' '+button("Finanzas y pagos","pagos"))+
    section("06","Mi plan de trabajo","Prioridades derivadas de los datos disponibles. No son tareas guardadas.",task("Revisar prospectos nuevos",s.newLeads===null?"Datos no disponibles":s.newLeads+" en etapa Nuevo","clientes")+task("Atender conversaciones",s.unread===null?"Datos no disponibles":s.unread+" conversaciones sin leer","mensajes")+task("Confirmar reservas",s.pending===null?"Datos no disponibles":s.pending+" solicitudes pendientes","reservas")+task("Revisar campañas","Consultar resultados del canal","meta"))+
    '</div>';
}
