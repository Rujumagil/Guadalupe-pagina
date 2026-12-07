// Private, deterministic management diagnostic. No model call or external action.
export function commercialIntelligence(state,today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Mexico_City",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())){
  if(!["owner","admin"].includes(state.role))return {status:"forbidden",projects:[]};
  if(state.projectsError||state.tasksError)return {status:"unavailable",projects:[]};
  if(state.tasksLimited)return {status:"partial",projects:[]};
  const projects=(state.commercialProjects||[]).filter(p=>["draft","approved","active"].includes(p.status)).map(p=>{
    const tasks=(state.commercialTasks||[]).filter(t=>t.project_id===p.id&&t.status!=="cancelled");
    const done=tasks.filter(t=>t.status==="completed").length;
    const open=tasks.filter(t=>t.status!=="completed");
    const overdue=open.filter(t=>t.due_on<today);
    const blocked=open.filter(t=>t.status==="blocked");
    const urgent=open.filter(t=>t.priority==="urgent");
    const unassigned=open.filter(t=>!String(t.responsible||"").trim());
    const dueToday=open.filter(t=>t.due_on===today);
    const soon=open.filter(t=>t.due_on>=today).sort((a,b)=>a.due_on.localeCompare(b.due_on)).slice(0,3);
    const recommendation=[];
    if(p.status==="draft")recommendation.push({area:"Dirección",message:"Validar y aprobar la propuesta antes de activar publicidad o cobros."});
    if(blocked.length)recommendation.push({area:"Operación",message:"Identificar impedimentos y definir una acción para desbloquear las actividades."});
    if(overdue.length)recommendation.push({area:"Dirección",message:"Revisar los vencimientos con sus responsables y reprogramar si corresponde."});
    if(urgent.length)recommendation.push({area:"Coordinación",message:"Priorizar actividades urgentes pendientes."});
    if(unassigned.length)recommendation.push({area:"Coordinación",message:"Definir responsables de las actividades sin asignar."});
    if(!tasks.length)recommendation.push({area:"Planificación",message:"Crear un plan de trabajo con fechas y responsables."});
    if(!recommendation.length)recommendation.push({area:"Dirección",message:"Revisar las siguientes entregas y mantener el seguimiento."});
    const risk=p.ends_on<today&&open.length?"critical":blocked.length||overdue.length?"attention":p.status==="draft"?"approval":"normal";
    return {id:p.id,name:p.name,status:p.status,risk,total:tasks.length,done,percent:tasks.length?Math.round(done*100/tasks.length):null,overdue,blocked,urgent,unassigned,dueToday,soon,recommendation};
  });
  return {status:"available",projects};
}
export function commercialIntelligenceSection(state,html){
  const data=commercialIntelligence(state);
  if(data.status==="forbidden")return "";
  if(data.status!=="available")return '<p class="notice">Diagnóstico no disponible: faltan datos completos de proyectos y actividades.</p>';
  const labels={critical:"Revisión crítica",attention:"Requiere atención",approval:"Pendiente de aprobación",normal:"Seguimiento normal"};
  const renderTasks=(title,tasks)=>tasks.length?'<h4>'+html(title)+'</h4>'+tasks.slice(0,8).map(t=>'<div class="direction-task"><div><strong>'+html(t.title)+'</strong><small>'+html(t.responsible||"Sin responsable")+' · '+html(t.due_on)+'</small></div><button class="btn light" type="button" data-action="edit-task" data-project="'+html(t.project_id)+'" data-id="'+html(t.id)+'">Revisar</button></div>').join("")+(tasks.length>8?'<p class="small">Consulta el plan de trabajo para ver las demás actividades.</p>':""):"";
  return '<p class="small">Diagnóstico automático por reglas sobre los registros del proyecto. No es una respuesta de IA ni ejecuta decisiones comerciales. El avance se refiere a actividades, no a ventas.</p>'+
    (data.projects.map(p=>'<article class="direction-project"><div class="panel-head"><div><strong>'+html(p.name)+'</strong><br><small>'+html(p.percent===null?"Sin actividades":p.done+" de "+p.total+" · "+p.percent+"%")+'</small></div><span class="pill">'+html(labels[p.risk])+'</span></div><div class="split-row"><span>Vencidas / bloqueadas</span><strong>'+p.overdue.length+' / '+p.blocked.length+'</strong></div><div class="split-row"><span>Urgentes / para hoy</span><strong>'+p.urgent.length+' / '+p.dueToday.length+'</strong></div><div class="split-row"><span>Sin responsable</span><strong>'+p.unassigned.length+'</strong></div>'+renderTasks("Bloqueadas",p.blocked)+renderTasks("Vencidas",p.overdue)+renderTasks("Próximas entregas",p.soon)+'<h4>Recomendaciones</h4><ul class="direction-list">'+p.recommendation.map(r=>'<li><strong>'+html(r.area)+':</strong> '+html(r.message)+'</li>').join("")+'</ul><p class="small">Ventas, ingresos, CAC y atribución: pendientes de integración por campaña.</p></article>').join("")||'<p class="small">No hay proyectos vigentes para analizar.</p>');
}
