// Cumulative, manually reconciled project measurements. Never sum overlapping cuts.
const known=v=>v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;
const ratio=(n,d)=>known(n)&&known(d)&&Number(d)>0&&Number(n)<=Number(d)?100*Number(n)/Number(d):null;
export function latestProjectMeasurement(project,measurements){
  return measurements.filter(m=>m.project_id===project.id&&m.period_start===project.starts_on&&m.revenue_currency===project.revenue_currency&&m.ad_currency===project.budget_currency)
    .sort((a,b)=>b.cutoff_on.localeCompare(a.cutoff_on)||b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id))[0]??null;
}
export function measurementIndicators(project,m){
  const n=m??{};
  return {conversion:ratio(n.paid_enrollments,n.leads),attendance:ratio(n.attendees,n.registrations),
    goal:known(n.paid_enrollments)&&Number(project.target_min)>0?100*Number(n.paid_enrollments)/Number(project.target_min):null,
    cac:known(n.ad_spend_minor)&&known(n.paid_ad_enrollments)&&Number(n.paid_ad_enrollments)>0?Number(n.ad_spend_minor)/Number(n.paid_ad_enrollments):null,
    roas:known(n.ad_attributed_collected_minor)&&known(n.ad_spend_minor)&&Number(n.ad_spend_minor)>0&&n.revenue_currency===n.ad_currency?Number(n.ad_attributed_collected_minor)/Number(n.ad_spend_minor):null};
}
export function commercialMeasurementsSection(state,html){
  if(!["owner","admin"].includes(state.role))return '<p class="small">La medición comercial requiere permisos de administración.</p>';
  if(state.projectsError||state.measurementsError||state.measurementsLimited)return '<p class="notice">No se pudieron consultar todos los cortes. No se muestran cifras incompletas.</p>';
  const rows=(state.commercialProjects||[]).filter(p=>p.status!=="archived").map(p=>{
    const m=latestProjectMeasurement(p,state.commercialMeasurements||[]);
    const k=measurementIndicators(p,m);
    const money=(v,c)=>known(v)?new Intl.NumberFormat("es-MX",{style:"currency",currency:c,currencyDisplay:"code"}).format(Number(v)/100):"Sin datos";
    const count=v=>known(v)?new Intl.NumberFormat("es-MX").format(Number(v)):"Sin datos";
    const pct=v=>v===null?"Sin datos":new Intl.NumberFormat("es-MX",{maximumFractionDigits:1}).format(v)+"%";
    const row=(label,value)=>'<div class="split-row"><span>'+html(label)+'</span><strong>'+html(value)+'</strong></div>';
    const history=(state.commercialMeasurements||[]).filter(x=>x.project_id===p.id);
    return '<article class="direction-project"><div class="panel-head"><div><strong>'+html(p.name)+'</strong><br><small>'+html(m?"Corte acumulado: "+m.period_start+" a "+m.cutoff_on:"Sin corte conciliado para las condiciones actuales")+'</small></div></div>'+
      row("Prospectos únicos",count(m?.leads))+row("Registrados a webinars (personas)",count(m?.registrations))+row("Asistentes únicos",count(m?.attendees))+row("Tasa de asistencia",pct(k.attendance))+row("Inscripciones pagadas",count(m?.paid_enrollments))+row("Inscripciones atribuidas a anuncios",count(m?.paid_ad_enrollments))+row("Conversión de prospectos a inscripciones",pct(k.conversion))+row("Cumplimiento de meta mínima",pct(k.goal))+row("Ingresos netos cobrados",money(m?.net_collected_minor,p.revenue_currency))+row("Inversión publicitaria real",money(m?.ad_spend_minor,p.budget_currency))+row("Ingresos netos atribuidos a anuncios",money(m?.ad_attributed_collected_minor,p.revenue_currency))+row("CAC publicitario",money(k.cac,p.budget_currency))+row("ROAS de cobros atribuidos",k.roas===null?"Sin datos comparables":k.roas.toFixed(2)+"×")+
      (p.revenue_currency!==p.budget_currency?'<p class="small">ROAS requiere una conciliación de monedas; no se dividen USD entre MXN.</p>':"")+
      (m?'<details><summary>Fuentes declaradas del corte</summary><p>CRM / webinars: '+html(m.crm_evidence||"Sin datos")+'</p><p>Pagos: '+html(m.payment_evidence||"Sin datos")+'</p><p>Publicidad / atribución: '+html(m.ad_evidence||"Sin datos")+'</p></details>':"")+
      '<button class="btn primary" type="button" data-action="new-measurement" data-project="'+html(p.id)+'">Registrar corte conciliado</button>'+
      (history.length?'<details><summary>Historial de cortes ('+history.length+')</summary>'+history.map(x=>'<p class="small">'+html(x.period_start+" — "+x.cutoff_on+" · registrado "+x.created_at+" · "+x.revenue_currency+"/"+x.ad_currency)+'</p>').join("")+'</details>':"")+'</article>';
  }).join("");
  return '<p class="notice">Medición declarada por administración, con referencia a evidencia. No es una sincronización automática ni una auditoría independiente. Cada corte abarca desde el inicio del proyecto; no se suman cortes. Un campo vacío significa sin datos; cero requiere confirmación.</p>'+(rows||'<div class="empty">Crea primero un proyecto comercial.</div>');
}
