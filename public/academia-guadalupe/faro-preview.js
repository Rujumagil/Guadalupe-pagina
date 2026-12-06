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
function renderFaroCertificate(rows,studentId){
 const eligibility=faroCertificateRequirements(rows),closing=el("section","mujer-certificate-panel faro-certificate");
 closing.append(el("h3","","Mi constancia de participación"));
 const requirements=el("ul","faro-requirements");
 for(const [ok,label] of [[eligibility.completed===12,"12 capítulos terminados"],[eligibility.evaluation,"Evaluación final registrada (100 caracteres de reflexión)"],[eligibility.commitment,"Carta de compromiso"],[eligibility.plan,"Al menos una acción del plan con frecuencia o momento"]]){
  requirements.append(el("li","",(ok?"✓ ":"Pendiente · ")+label));
 }
 closing.append(requirements);
 const print=el("button","btn primary",eligibility.eligible?"Imprimir muestra de constancia":"Constancia pendiente");
 print.type="button";print.disabled=!eligibility.eligible;
 const status=el("p","faro-note","Muestra de participación. No es una constancia oficial.");
 status.setAttribute("role","status");
 print.onclick=async()=>{
  print.disabled=true;
  try{
   const latest=faroCertificateRequirements(await faroProgressRows(studentId));
   if(!latest.eligible){status.textContent="Aún no cumples todos los requisitos de la constancia.";return;}
 const page=el("div","mujer-print-certificate"),inner=el("div","mujer-print-inner");
 inner.append(el("span","mujer-print-label","ACADEMIA NICTÉ HA · MUESTRA SIN VALIDEZ"),el("h1","","Constancia de participación"),el("p","","Se hace constar que"),el("h2","",ctx.name||ctx.user.email),el("p","","Completó las actividades del taller"),el("h3","","La Mujer del Faro"),el("p","","4 módulos · 12 capítulos · 10 horas de trabajo sugerido"),el("p","","Facilitado por Guadalupe Gómez Pezuela"),el("span","mujer-print-date","Fecha de vista previa: "+new Intl.DateTimeFormat("es-MX",{dateStyle:"long",timeZone:"America/Mexico_City"}).format(new Date())),el("small","","Muestra para revisión. No constituye una constancia oficial ni certificación profesional."));
 page.append(inner);document.body.append(page);document.body.classList.add("printing-mujer-certificate");
 window.addEventListener("afterprint",()=>{page.remove();document.body.classList.remove("printing-mujer-certificate")},{once:true});window.print();

  }catch{note("No fue posible verificar los requisitos.","error");}
  finally{print.disabled=!eligibility.eligible;}
 };
 closing.append(print,status);return closing;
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
 const panel=el("section","faro-screen");
 panel.setAttribute("aria-label","Video del capítulo "+chapter);
 const stage=el("div","faro-screen-stage"),overlay=el("div","faro-screen-overlay");
 const status=el("p","faro-screen-status",allowed?"Preparando reproductor…":"El video está disponible con una matrícula activa.");
 status.setAttribute("role","status");
 const retry=el("button","btn","Volver a cargar el video");retry.type="button";retry.hidden=true;
 overlay.append(status,retry);stage.append(overlay);panel.append(stage);
 async function loadPlayer(){
  if(!allowed)return;
  retry.hidden=true;overlay.hidden=false;status.textContent="Preparando reproductor…";
  stage.setAttribute("aria-busy","true");
  try{
   const response=await fetch("https://ylvwfmcbbfaaeyadndhn.supabase.co/functions/v1/nicteha-faro-playback",{method:"POST",headers:{apikey:"sb_publishable_HIHNWZnB_oe2Fgp6qfwzJw_X_uio7sL",Authorization:"Bearer "+await accessToken(),"Content-Type":"application/json"},body:JSON.stringify({courseId,chapter}),cache:"no-store"});
   const result=await response.json();
   if(!response.ok)throw Error(response.status===403?"No tienes una matrícula vigente para este video.":"El video no está disponible en este momento.");
   const url=new URL(result.url);
   if(url.origin!=="https://player.mux.com"||!url.searchParams.has("playback-token"))throw Error("El reproductor no está disponible.");
   url.searchParams.delete("autoplay");
   url.searchParams.delete("controls");
   const iframe=el("iframe","faro-screen-player");
   iframe.title="Video del capítulo "+chapter;
   iframe.referrerPolicy="no-referrer";iframe.allow="encrypted-media; picture-in-picture; fullscreen";iframe.allowFullscreen=true;
   iframe.addEventListener("load",()=>{overlay.hidden=true;stage.setAttribute("aria-busy","false");},{once:true});
   iframe.src=url.href;stage.append(iframe);
  }catch(error){
   stage.setAttribute("aria-busy","false");status.textContent=error.message||"No se pudo abrir el video.";
   retry.hidden=false;
  }
 }
 retry.onclick=loadPlayer;
 if(allowed)requestAnimationFrame(()=>{void loadPlayer();});
 return panel;
}
function faroIndex(detail,current,byChapter=new Map(),nextNumber=null){
 const index=el("div","faro-index");
 for(const mod of detail.modules){
  const chapters=faroVideoCurriculum.filter(ch=>ch.module===mod.id);
  const done=chapters.filter(ch=>byChapter.get(ch.n)?.status==="completed").length;
  const group=el("details","faro-index-group"),summary=el("summary","faro-index-summary");
  group.open=current?chapters.some(ch=>ch.n===current):nextNumber?chapters.some(ch=>ch.n===nextNumber):mod.id===1;
  summary.append(el("span","faro-index-number",String(mod.id).padStart(2,"0")),el("strong","",mod.title));
  if(current===null&&byChapter.size)summary.append(el("span","faro-index-count",done+"/"+chapters.length));
  group.append(summary);
  const list=el("ol","faro-index-list");
  for(const ch of chapters){
   const li=el("li"),link=a(String(ch.n).padStart(2,"0")+" · "+ch.title,lessonLink(courseId,ch.n),"faro-index-link");
   if(ch.n===current)link.setAttribute("aria-current","page");
   const state=byChapter.get(ch.n)?.status;
   if(ch.n===nextNumber)link.setAttribute("data-next","true");
   if(state==="completed"||state==="draft")link.append(el("small","faro-chapter-state",state==="completed"?"Terminada":"Borrador"));
   li.append(link);list.append(li);
  }
  group.append(list);index.append(group);
 }
 return index;
}
function faroClosing(rows,available){
 const section=el("section","faro-close"),actions=el("div","faro-actions");
 section.id="faro-cierre";
 section.append(el("h2","","Cierre del taller"),el("p","faro-note","Aquí puedes hacer tu evaluación final, consultar el plan de 30 días y revisar tu constancia."));
 actions.append(a("Evaluación final",lessonLink(courseId,13),"btn"),a("Mi plan de 30 días",lessonLink(courseId,12),"btn"));
 section.append(actions);
 if(available)section.append(renderFaroCertificate(rows,ctx.user.id));
 return section;
}
async function renderWelcome(detail,allowed){
 document.title="La Mujer del Faro | Academia Nicté Ha";
 const page=el("section","faro-welcome");root.append(page);
 const hero=el("section","faro-hero"),copy=el("div","faro-hero-copy"),cover=el("img","faro-hero-art");
 cover.src="../images/nicteha-mujer-del-faro.png";cover.alt="";
 const primary=a("Ver mi recorrido","#faro-modulos","btn primary");
 copy.append(el("h1","","La Mujer del Faro"),
  el("p","","Explora tu historia, fortalece tu voz y elige cómo avanzar."),el("p","faro-hero-facts","4 módulos · 12 capítulos"),primary);
 hero.append(copy,cover);page.append(hero);
 const section=el("section","faro-course-index");section.id="faro-modulos";
 const sectionHead=el("div","faro-section-head"),progress=el("p","faro-note",allowed?"Consultando tu avance…":"El avance está disponible con matrícula activa.");
 const meter=el("progress","faro-progress-meter");meter.max=100;meter.hidden=true;meter.setAttribute("aria-hidden","true");
 progress.setAttribute("role","status");sectionHead.append(el("h2","","Tu recorrido"),progress,meter);
 const indexSlot=el("div");indexSlot.append(faroIndex(detail,null));section.append(sectionHead,indexSlot);page.append(section);
 const ending=el("div");ending.append(faroClosing([],false));page.append(ending);
 if(!allowed)return;
 let rows;
 try{rows=await faroProgressRows(ctx.user.id);}catch{progress.textContent="No se pudo consultar tu avance.";return;}
 const by=new Map(rows.map(row=>[row.chapter,row])),chapters=faroVideoCurriculum;
 const done=chapters.filter(ch=>by.get(ch.n)?.status==="completed").length;
 const drafts=chapters.filter(ch=>by.get(ch.n)?.status==="draft").sort((a,b)=>Date.parse(by.get(b.n)?.updated_at||0)-Date.parse(by.get(a.n)?.updated_at||0));
 const next=drafts[0]||chapters.find(ch=>by.get(ch.n)?.status!=="completed");
 const percent=Math.round(100*done/chapters.length);
 progress.classList.add("faro-progress-label");progress.textContent=percent+"% completado";
 meter.value=percent;meter.hidden=false;
 if(done===chapters.length){primary.textContent="Ver el cierre";primary.href="#faro-cierre";}
 else if(next&&(done>0||drafts.length>0)){primary.textContent="Retomar capítulo";primary.href=lessonLink(courseId,next.n);}
 indexSlot.replaceChildren(faroIndex(detail,null,by,next?.n));
 ending.replaceChildren(faroClosing(rows,true));
}
function faroChapterPage(detail,chapter,allowed){
 document.title=chapter.title+" | La Mujer del Faro";
 const layout=el("div","faro-class-layout"),main=el("article","faro-class-main"),sidebar=el("aside","faro-class-aside");
 const back=el("nav","faro-class-links");back.setAttribute("aria-label","Navegación del taller");
 back.append(a("La Mujer del Faro","./faro-preview.html","faro-text-link"),a("Ver capítulos","#faro-class-index","faro-text-link"));
 const header=el("header","faro-class-heading");
 header.append(back,el("p","kicker","CAPÍTULO "+String(chapter.n).padStart(2,"0")+" DE "+faroVideoCurriculum.length),el("h1","",chapter.title));
 main.append(header,faroVideoPanel(chapter.n,courseId,allowed));
 const manual=el("details","faro-class-manual"),manualCopy=el("div","faro-class-reading");
 manual.append(el("summary","","Objetivo y manual del capítulo"));
 manualCopy.append(el("h2","","Objetivo"),el("p","",chapter.objective),el("h2","","Manual de aprendizaje"),el("p","",chapter.intro));
 for(const concept of chapter.concepts)manualCopy.append(el("p","",concept));
 manualCopy.append(el("h2","","Compromiso personal"),el("p","",chapter.commitment));
 manual.append(manualCopy);
 main.append(manual,renderFaroWorkbook(chapter,allowed?faroWorkbookStorage(chapter.n,ctx.user.id):null));
 const nav=el("nav","faro-class-pagination");nav.setAttribute("aria-label","Capítulos anterior y siguiente");
 if(chapter.n>1)nav.append(a("Capítulo anterior",lessonLink(courseId,chapter.n-1),"btn"));
 nav.append(chapter.n<faroVideoCurriculum.length?a("Capítulo siguiente",lessonLink(courseId,chapter.n+1),"btn primary"):a("Ir al cierre","./faro-preview.html#faro-cierre","btn primary"));
 main.append(nav);sidebar.id="faro-class-index";
 sidebar.append(el("h2","","Capítulos"),faroIndex(detail,chapter.n));
 layout.append(main,sidebar);root.append(layout);
}
function faroFinalPage(allowed){
 document.title="Evaluación final | La Mujer del Faro";
 const article=el("article","faro-class-main faro-final");
 article.append(a("Cierre del taller","./faro-preview.html#faro-cierre","faro-text-link"),el("h1","","Evaluación final"),
  renderFaroWorkbook({n:13,title:"Evaluación final",activity:"Mi reflexión de cierre",prompts:FARO_FINAL_PROMPTS},allowed?faroWorkbookStorage(13,ctx.user.id):null));
 root.append(article);
}
async function start(){
 try{
 await captureLink();if(!hasSession()){location.replace("./");return;}
 ctx=await identity();const store=await loadData(ctx);const course=store.courses.find(c=>c.id===courseId);const allowed=!!course&&enrolled(ctx,store,course);
 if(!course||(!allowed&&!ctx.isAdmin))throw Error("Necesitas una matrícula vigente en La Mujer del Faro.");
 const rawChapter=new URLSearchParams(location.search).get("chapter");
 const n=rawChapter===null?0:Number(rawChapter);
 const chapter=Number.isInteger(n)&&n>=1&&n<=12?faroVideoCurriculum[n-1]:null;
 const modules=["Volver a mí","Mirar y sanar mi historia","Elegirme con amor y propósito","Renacer y sostener mi luz"].map((title,i)=>({id:i+1,title}));
 const detail={modules};
 root.replaceChildren();const notice=el("p","message");notice.id="notice";notice.setAttribute("role","status");root.append(notice);
 if(chapter)faroChapterPage(detail,chapter,allowed);
 else if(n===13)faroFinalPage(allowed);
 else void renderWelcome(detail,allowed);
 document.getElementById("topGreeting").textContent="Hola, "+ctx.name;
 document.getElementById("initialAvatar").textContent=ctx.name?.[0]?.toUpperCase()||"G";
 document.getElementById("logoutSide").onclick=async()=>{await logOut();location.replace("./")};
 document.getElementById("loading").hidden=true;document.getElementById("privatePortal").hidden=false;
 }catch(e){const loading=document.getElementById("loading");loading.textContent=e.message;loading.append(a("Volver a la academia","./inicio.html"))}
}
start();
