// Private read-only webinar attribution: project -> event -> existing CRM contact.
export function webinarCounts(registrations,eventIds){
  const allowed=new Set(eventIds);
  const rows=registrations.filter(r=>allowed.has(r.webinar_event_id)&&r.status!=="cancelled");
  const identified=rows.filter(r=>typeof r.contact_id==="string"&&r.contact_id.length>0);
  const attended=r=>r.status==="attended"||Boolean(r.attended_at);
  const unique=new Set(identified.map(r=>r.contact_id)).size;
  const uniqueAttendees=new Set(identified.filter(attended).map(r=>r.contact_id)).size;
  return {registrations:rows.length,unique,uniqueAttendees,unresolved:rows.length-identified.length,attendance:unique&&rows.length===identified.length?100*uniqueAttendees/unique:null};
}
export function commercialWebinarsSection(state,html){
  if(!["owner","admin"].includes(state.role))return '<p class="small">La consulta de webinars requiere permisos de administración.</p>';
  if(state.projectsError||state.webinarsError||state.webinarsLimited)return '<p class="notice">No se pudo consultar toda la información de webinars. No se muestran cifras parciales.</p>';
  const links=state.commercialWebinarLinks||[],events=state.commercialWebinarEvents||[],sessions=state.commercialWebinarSessions||[],registrations=state.commercialWebinarRegistrations||[];
  const format=new Intl.DateTimeFormat("es-MX",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Mexico_City"});
  const labels={draft:"Borrador",scheduled:"Programado",active:"Activo",completed:"Concluido",cancelled:"Cancelado",archived:"Archivado"};
  const row=(label,value)=>'<div class="split-row"><span>'+html(label)+'</span><strong>'+html(value)+'</strong></div>';
  const groups=(state.commercialProjects||[]).filter(p=>p.status!=="archived").map(p=>{
    const ids=links.filter(l=>l.project_id===p.id).map(l=>l.webinar_event_id);
    if(!ids.length)return '<article class="direction-project"><strong>'+html(p.name)+'</strong><p class="small">Sin webinars vinculados.</p></article>';
    const found=events.filter(e=>ids.includes(e.id));
    if(found.length!==ids.length)return '<article class="direction-project"><strong>'+html(p.name)+'</strong><p class="notice">Faltan eventos vinculados. No se muestran totales.</p></article>';
    const eligible=found.filter(e=>!["draft","cancelled","archived"].includes(e.status));
    const c=webinarCounts(registrations,eligible.map(e=>e.id));
    const cards=found.map(e=>{
      const times=sessions.filter(s=>s.webinar_event_id===e.id&&s.status!=="cancelled").map(s=>format.format(new Date(s.starts_at))).join(" · ");
      const counts=webinarCounts(registrations,[e.id]);
      return '<div class="direction-task"><div><strong>'+html(e.name)+'</strong><small>'+html(times||"Fecha por definir")+' · '+html(labels[e.status]||"Por revisar")+'</small><small>'+html(e.status==="draft"?"Fecha propuesta; registro público no habilitado.":counts.registrations+" registros no cancelados · "+counts.uniqueAttendees+" contactos con asistencia registrada")+'</small></div></div>';
    }).join("");
    return '<article class="direction-project"><strong>'+html(p.name)+'</strong>'+cards+(eligible.length?row("Prospectos únicos identificados por webinar",c.unique)+row("Contactos con asistencia registrada",c.uniqueAttendees)+row("Registros sin contacto vinculado",c.unresolved)+row("Asistencia registrada / contactos únicos",c.attendance===null?"Sin datos comparables":c.attendance.toFixed(1)+"%"):'<p class="notice">No hay webinars publicados o activos para medir resultados de captación.</p>')+'</article>';
  }).join("");
  return '<p class="small">Lectura directa del CRM al actualizar. La atribución usa la vinculación explícita del evento al proyecto y deduplica por contacto del CRM. Los registros sin contacto se informan por separado. No acredita ventas, pagos ni todos los prospectos de otros canales.</p>'+(groups||'<p class="small">No hay proyectos para consultar.</p>');
}
