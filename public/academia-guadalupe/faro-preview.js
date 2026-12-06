import {make as el, note, accessToken, hasSession, captureLink, identity, logOut, data as loadData, enrolled} from "./portal-core.js";
import {API_URL,PUBLISHABLE_KEY} from "./config.js";
import {faroVideoCurriculum} from "./faro-video-curriculum.js";
import {renderFaroWorkbook} from "./faro-workbook-preview.js";
import {FARO_FINAL_PROMPTS,faroCertificateRequirements} from "./faro-certificate-v2.js";
const courseId="d65ab407-60dd-48ec-a372-8f953a7a5181";
const root=document.getElementById("main");let ctx;
const finalId="64ad5d9d-930d-4f61-b297-dd0670a4eaaa";
const a=(text,href,cls="btn")=>{const link=el("a",cls,text);link.href=href;return link};
function lessonLink(_,id){return "./faro-preview.html?chapter="+encodeURIComponent(id===finalId?13:id)}
async function faroProgressRows(studentId){
 const q=new URLSearchParams({select:"chapter,status,response,updated_at",student_id:"eq."+studentId,order:"chapter.asc"});
 const res=await fetch(API_URL+"/rest/v1/ggp_faro_workbook_v2?"+q,{headers:{apikey:PUBLISHABLE_KEY,Authorization:"Bearer "+await accessToken()},cache:"no-store"});
 if(!res.ok)throw Error("No se pudo consultar el progreso.");
 const rows=await res.json();if(!Array.isArray(rows))throw Error("Progreso no disponible.");return rows;
}
function faroProgressPanel(detail,courseId,studentId){
 const panel=el("section","academic-tracking glass");let revision=0;
 async function refresh(){
 const version=++revision;
 try{
 const rows=await faroProgressRows(studentId);if(version!==revision)return;
 const byChapter=new Map(rows.map(r=>[r.chapter,r]));
 const chapters=detail.lessons.filter(l=>l.faroChapter);
 const completed=chapters.filter(l=>byChapter.get(l.faroChapter.n)?.status==="completed").length;
 const drafts=chapters.filter(l=>byChapter.get(l.faroChapter.n)?.status==="draft").length;
 panel.replaceChildren(el("span","kicker","SEGUIMIENTO ACADÉMICO · NUEVO TEMARIO"),el("h2","","Mi avance en La Mujer del Faro"),el("p","", "Avance de actividades, no de reproducción de videos ni de constancia."));
 const metrics=el("div","academic-tracking-metrics");
 for(const [value,label] of [[Math.round(completed/12*100)+"%","Avance"],[completed,"Terminadas"],[drafts,"Borradores"],[12-completed-drafts,"Pendientes"]]){const m=el("div","academic-tracking-metric");m.append(el("strong","",value),el("span","",label));metrics.append(m)}
 panel.append(metrics);
 const groups=el("div","academic-tracking-modules");
 for(const m of detail.modules){const ls=chapters.filter(l=>l.module_id===m.id),done=ls.filter(l=>byChapter.get(l.faroChapter.n)?.status==="completed").length;const wrap=el("div","academic-tracking-module"),top=el("div","academic-tracking-module-title"),bar=el("div","progress-track"),fill=el("div","progress-fill");top.append(el("strong","",m.title),el("span","",done+" de "+ls.length+" terminadas"));fill.style.width=(ls.length?Math.round(done/ls.length*100):0)+"%";bar.append(fill);wrap.append(top,bar);for(const l of ls){const state=byChapter.get(l.faroChapter.n)?.status;wrap.append(a((state==="completed"?"✓ ":state==="draft"?"Borrador · ":"Pendiente · ")+l.title,lessonLink(courseId,l.id),"academic-tracking-link"))}groups.append(wrap)}
 panel.append(groups);
 const fields=byChapter.get(12)?.response?.fields;
 const days=new Set(Array.isArray(fields)?fields.filter(f=>/^Práctica día ([1-9]|[12][0-9]|30)$/.test(f.label)&&f.value===true).map(f=>f.label):[]);
 panel.append(el("h3","","Mi plan de 30 días"),el("p","",days.size+" de 30 días de práctica registrados. Seguimiento voluntario, independiente del avance académico."));
 const next=chapters.find(l=>byChapter.get(l.faroChapter.n)?.status!=="completed");
 if(next)panel.append(a("Continuar mi taller →",lessonLink(courseId,next.id),"btn primary"));
 const eligibility=faroCertificateRequirements(rows);
 const closing=el("section","mujer-certificate-panel");
 closing.append(el("span","kicker","CIERRE DEL TALLER · VISTA PREVIA"),el("h3","","Mi constancia de participación"));
 for(const [ok,label] of [[eligibility.completed===12,"12 capítulos terminados"],[eligibility.evaluation,"Evaluación final registrada (100 caracteres de reflexión)"],[eligibility.commitment,"Carta de compromiso"],[eligibility.plan,"Al menos una acción del plan con frecuencia o momento"]])closing.append(el("p","",(ok?"✓ ":"Pendiente · ")+label));
 closing.append(a("Ir a la evaluación final →",lessonLink(courseId,"64ad5d9d-930d-4f61-b297-dd0670a4eaaa"),"btn"));
 const print=el("button","btn primary",eligibility.eligible?"Imprimir muestra de constancia":"Constancia pendiente");print.type="button";print.disabled=!eligibility.eligible;
 print.onclick=async()=>{
 print.disabled=true;
 try{
 const latest=faroCertificateRequirements(await faroProgressRows(studentId));
 if(!latest.eligible){await refresh();return}
 const page=el("div","mujer-print-certificate"),inner=el("div","mujer-print-inner");
 inner.append(el("span","mujer-print-label","ACADEMIA NICTÉ HA · MUESTRA SIN VALIDEZ"),el("h1","","Constancia de participación"),el("p","","Se hace constar que"),el("h2","",ctx.name||ctx.user.email),el("p","","Completó las actividades del taller"),el("h3","","La Mujer del Faro"),el("p","","4 módulos · 12 capítulos · 10 horas de trabajo sugerido"),el("p","","Facilitado por Guadalupe Gómez Pezuela"),el("span","mujer-print-date","Fecha de vista previa: "+new Intl.DateTimeFormat("es-MX",{dateStyle:"long",timeZone:"America/Mexico_City"}).format(new Date())),el("small","","Muestra para revisión. No constituye una constancia oficial ni certificación profesional."));
 page.append(inner);document.body.append(page);document.body.classList.add("printing-mujer-certificate");
 window.addEventListener("afterprint",()=>{page.remove();document.body.classList.remove("printing-mujer-certificate")},{once:true});window.print();
 }catch{note("No fue posible verificar los requisitos.","error")}finally{print.disabled=false}
 };
 closing.append(print,el("p","","La emisión oficial queda pendiente de aprobación y pruebas. El seguimiento de 30 días es voluntario."));panel.append(closing);
 }catch{if(version===revision)panel.replaceChildren(el("p","","No se pudo consultar el avance. Recarga la página para intentar nuevamente."))}
 }
 panel.append(el("p","","Consultando tu avance…"));refresh();return {panel,refresh};
}
function faroWorkbookStorage(chapter,studentId,onSaved){
 const base=API_URL+"/rest/v1/ggp_faro_workbook_v2";
 async function request(url,options={}){
  const response=await fetch(url,{...options,headers:{apikey:PUBLISHABLE_KEY,Authorization:"Bearer "+await accessToken(),"Content-Type":"application/json",...(options.headers||{})},cache:"no-store"});
  if(!response.ok)throw Error("No se pudo acceder al cuaderno privado.");
  return response.json();
 }
 return {
  async load(){const q=new URLSearchParams({select:"response,status,updated_at",student_id:"eq."+studentId,chapter:"eq."+chapter});const rows=await request(base+"?"+q);return rows[0]||null},
  async save(response,status){const rows=await request(base+"?on_conflict=student_id,chapter",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify({student_id:studentId,chapter,response,status,updated_at:new Date().toISOString()})});if(!Array.isArray(rows)||rows.length!==1)throw Error("No se confirmó el guardado");if(onSaved)onSaved();return rows[0]}
 };
}
function faroVideoPanel(chapter,courseId,allowed){
 const panel=el("section","faro-video-panel"),status=el("p","",allowed?"Reproducción privada disponible con matrícula válida.":"Para reproducir este video necesitas una matrícula válida.");
 const btn=el("button","btn primary","Reproducir video privado");btn.type="button";btn.disabled=!allowed;
 const frame=el("div","faro-video-frame");
 panel.append(el("span","kicker","VIDEO · CAPÍTULO "+String(chapter).padStart(2,"0")),status,btn,frame);
 btn.onclick=async()=>{
  btn.disabled=true;status.textContent="Verificando tu acceso…";
  try{
   const response=await fetch("https://ylvwfmcbbfaaeyadndhn.supabase.co/functions/v1/nicteha-faro-playback",{method:"POST",headers:{apikey:"sb_publishable_HIHNWZnB_oe2Fgp6qfwzJw_X_uio7sL",Authorization:"Bearer "+await accessToken(),"Content-Type":"application/json"},body:JSON.stringify({courseId,chapter}),cache:"no-store"});
   const result=await response.json();
   if(!response.ok)throw Error(response.status===403?"No tienes una matrícula vigente para este video.":"El video no está disponible en este momento.");
   const url=new URL(result.url);
   if(url.origin!=="https://player.mux.com"||!url.searchParams.has("playback-token"))throw Error("Reproductor inválido.");
   const iframe=el("iframe");iframe.title="Video privado del capítulo "+chapter;iframe.referrerPolicy="no-referrer";iframe.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";iframe.allowFullscreen=true;iframe.src=url.href;iframe.style.width="100%";iframe.style.aspectRatio="16 / 9";iframe.style.border="0";frame.replaceChildren(iframe);
   status.textContent="Video autorizado. Tu avance del cuaderno se guarda por separado.";btn.textContent="Recargar reproductor";
  }catch(e){frame.replaceChildren();status.textContent=e.message||"No fue posible iniciar el video.";}
  finally{btn.disabled=false;}
 };
 return panel;
}



const moduleDescriptions=["Reconoce tus roles, tu identidad y las necesidades que merecen un espacio en tu vida.","Explora tus creencias, emociones e historia con respeto y comprensión.","Fortalece tus límites y orienta tus decisiones hacia lo que valoras.","Integra tus aprendizajes y elige prácticas de bienestar sostenibles."];
function progressBar(pct){const bar=el("div","progress-track"),fill=el("div","progress-fill");bar.setAttribute("role","progressbar");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax","100");bar.setAttribute("aria-valuenow",String(pct));fill.style.width=pct+"%";bar.append(fill);return bar}
async function renderWelcome(detail,allowed){
 const page=el("section","faro-welcome");root.append(page);
 let rows=[],available=allowed;
 if(allowed){try{rows=await faroProgressRows(ctx.user.id)}catch{available=false}}
 const by=new Map(rows.map(r=>[r.chapter,r])),chapters=faroVideoCurriculum,done=chapters.filter(c=>by.get(c.n)?.status==="completed").length,drafts=chapters.filter(c=>by.get(c.n)?.status==="draft"),pct=Math.round(done/12*100);
 const latestDraft=[...drafts].sort((a,b)=>Date.parse(by.get(b.n)?.updated_at||0)-Date.parse(by.get(a.n)?.updated_at||0))[0];
 const next=latestDraft||chapters.find(c=>by.get(c.n)?.status!=="completed");
 const target=next?.n||13,eligibility=faroCertificateRequirements(rows);
 const hero=el("section","faro-hero"),copy=el("div","faro-hero-copy"),cover=el("img","faro-hero-art");cover.src="../images/nicteha-mujer-del-faro.png";cover.alt="Portada de La Mujer del Faro";copy.append(el("span","kicker","LA MUJER DEL FARO"),el("h1","","Tu camino de transformación personal"),el("p","","Bienvenida a este espacio creado para reconectar contigo, comprender tu historia, fortalecer tu voz interior y avanzar con mayor conciencia hacia la vida que deseas construir."));const actions=el("div","faro-actions");actions.append(a(done===12&&available?"Ir al cierre":available&&rows.length?"Continuar mi proceso":"Explorar el taller",lessonLink(courseId,target),"btn primary"),a("Ver contenido","#faro-modulos","btn faro-secondary"));copy.append(actions);hero.append(copy,cover);page.append(hero);
 if(!available)page.append(el("p","faro-note",allowed?"No se pudo recuperar tu avance. Puedes explorar el contenido; recarga para consultar tus datos.":"Vista administrativa. La reproducción y el guardado requieren matrícula vigente."));
 const kpis=el("div","faro-kpis");
 const tile=(name,value,description,href,label)=>{const x=el("article","faro-tile");x.append(el("span","kicker",name),el("strong","faro-value",value),el("p","",description));if(href)x.append(a(label,href,"btn"));return x};
 const advance=tile("MI AVANCE",available?pct+"%":"—",available?done+" de 12 capítulos terminados":"Avance no disponible");if(available)advance.append(progressBar(pct));
 kpis.append(advance,tile("SIGUIENTE PASO",next?"Cap. "+String(next.n).padStart(2,"0"):"Cierre",next?.title||"Evaluación final",lessonLink(courseId,target),"Continuar"),tile("MI CUADERNO",available?String(drafts.length):"—","Borradores de actividades",lessonLink(courseId,latestDraft?.n||target),"Abrir actividad"),tile("MI CONSTANCIA",available&&eligibility.eligible?"Lista para revisión":"Por completar","Constancia de participación · muestra", "#faro-cierre","Ver requisitos"));page.append(kpis);
 const section=el("section");section.id="faro-modulos";section.append(el("h2","","Tu contenido de aprendizaje"));const grid=el("div","faro-modules");
 for(const m of detail.modules){const cs=chapters.filter(c=>c.module===m.id),count=cs.filter(c=>by.get(c.n)?.status==="completed").length,card=el("article","faro-module");card.append(el("span","kicker","MÓDULO "+String(m.id).padStart(2,"0")),el("h3","",m.title),el("p","",moduleDescriptions[m.id-1]),el("p","",available?count+" de 3 capítulos terminados":"3 capítulos"));if(available)card.append(progressBar(Math.round(count/3*100)));const list=el("ul");for(const ch of cs){const li=el("li");const state=by.get(ch.n)?.status;li.append(a((state==="completed"?"✓ ":state==="draft"?"Borrador · ":"")+ch.title,lessonLink(courseId,ch.n),""));list.append(li)}card.append(list,a("Entrar al módulo",lessonLink(courseId,cs.find(c=>by.get(c.n)?.status!=="completed")?.n||cs[0].n),"btn"));grid.append(card)}section.append(grid);page.append(section);
 const journey=el("section","faro-journey");for(const [i,label] of ["Reconocerme","Comprenderme","Elegirme","Renacer"].entries()){const step=el("div");step.append(el("span","kicker","0"+(i+1)),el("div","faro-step",label));journey.append(step)}page.append(el("h2","","Tu recorrido"),journey);
 const fields=by.get(12)?.response?.fields,days=new Set(Array.isArray(fields)?fields.filter(f=>/^Práctica día ([1-9]|[12][0-9]|30)$/.test(f.label)&&f.value===true).map(f=>f.label):[]);const bottom=el("div","faro-bottom");const plan=tile("MI PLAN DE TRANSFORMACIÓN",available?days.size+" / 30":"30 días","Prácticas voluntarias para continuar tu proceso.",lessonLink(courseId,12),"Continuar mi plan");if(available)plan.append(progressBar(Math.round(days.size/30*100)));const closing=tile("CIERRE DEL TALLER","Evaluación final","Integra tus aprendizajes y revisa los requisitos de participación.",lessonLink(courseId,13),"Ir a evaluación");bottom.append(plan,closing);page.append(bottom);
 const end=el("section");end.id="faro-cierre";if(allowed)end.append(faroProgressPanel(detail,courseId,ctx.user.id).panel);else end.append(el("p","faro-note","La constancia requiere matrícula y actividades terminadas."));page.append(end);
}

async function start(){
 try{
 await captureLink();if(!hasSession()){location.replace("./");return}
 ctx=await identity();const store=await loadData(ctx);const course=store.courses.find(c=>c.id===courseId);const allowed=!!course&&enrolled(ctx,store,course);
 if(!course||(!allowed&&!ctx.isAdmin))throw Error("Necesitas una matrícula vigente en La Mujer del Faro.");
 const rawChapter=new URLSearchParams(location.search).get("chapter");
 const n=rawChapter===null?0:Number(rawChapter);
 const chapter=Number.isInteger(n)&&n>=1&&n<=12?faroVideoCurriculum[n-1]:null;
 const modules=["Volver a mí","Mirar y sanar mi historia","Elegirme con amor y propósito","Renacer y sostener mi luz"].map((title,i)=>({id:i+1,title}));
 const detail={modules,lessons:faroVideoCurriculum.map(ch=>({id:ch.n,title:ch.title,module_id:ch.module,faroChapter:ch}))};
 root.replaceChildren();const notice=el("p","message");notice.id="notice";root.append(notice);
 if(n===0){await renderWelcome(detail,allowed)}else{
 root.append(el("h1","","La Mujer del Faro"),a("← Bienvenida del taller","./faro-preview.html","btn"),el("p","","4 módulos · 12 capítulos"));
 const tracking=allowed?faroProgressPanel(detail,courseId,ctx.user.id):null;
 if(tracking)root.append(tracking.panel);else root.append(el("p","","Vista administrativa: para probar videos y guardar respuestas necesitas una matrícula vigente."));
 const columns=el("div","lesson-layout"),sidebar=el("aside","lesson-outline glass"),content=el("section","lesson-content glass");sidebar.append(el("h3","","Contenido del taller"));
 for(const m of modules){sidebar.append(el("div","kicker",m.title));for(const ch of faroVideoCurriculum.filter(x=>x.module===m.id))sidebar.append(a(String(ch.n).padStart(2,"0")+" · "+ch.title,lessonLink(courseId,ch.n),ch.n===n?"btn primary":"btn"))}
 sidebar.append(a("Evaluación final",lessonLink(courseId,13),"btn"));
 if(chapter){content.append(el("h2","",chapter.title),faroVideoPanel(chapter.n,courseId,allowed),el("h3","","Objetivo"),el("p","",chapter.objective),el("h3","","Manual de aprendizaje"),el("p","",chapter.intro));for(const c of chapter.concepts)content.append(el("p","",c));content.append(renderFaroWorkbook(chapter,tracking?faroWorkbookStorage(chapter.n,ctx.user.id,tracking.refresh):null),el("h3","","Compromiso personal"),el("p","",chapter.commitment),a("Siguiente actividad →",lessonLink(courseId,chapter.n+1),"btn primary"))}
 else if(n===13)content.append(el("h2","","Evaluación final"),renderFaroWorkbook({n:13,title:"Evaluación final",activity:"Mi reflexión de cierre",prompts:FARO_FINAL_PROMPTS},tracking?faroWorkbookStorage(13,ctx.user.id,tracking.refresh):null));
 else content.append(a("Comenzar taller",lessonLink(courseId,1),"btn primary"));
 columns.append(sidebar,content);root.append(columns);
 }
 document.getElementById("topGreeting").textContent="Hola, "+ctx.name;
 document.getElementById("initialAvatar").textContent=ctx.name?.[0]?.toUpperCase()||"G";
 document.getElementById("logoutSide").onclick=async()=>{await logOut();location.replace("./")};
 document.getElementById("loading").hidden=true;document.getElementById("privatePortal").hidden=false;
 }catch(e){const loading=document.getElementById("loading");loading.textContent=e.message;loading.append(a("Volver a la academia","./inicio.html"))}
}
start();
