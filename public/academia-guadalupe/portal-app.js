import {summarizeCampusFaro} from "./faro-study.js";
import {installPortalChrome} from "./portal-chrome.js";
import {applyCatalogCover,visualManager} from "./portal-visual.js";
import {
 make as el, note, shortDate, accessToken, hasSession, captureLink, identity, logOut,
 get,add,patch,updatePassword,data as loadData,homeData,homeCatalog,homeLibrary,homeCommunity,enrolled,hasBook,hasCommunity,courseDetail,secureMedia,uploadLegadoPhoto,signedLegadoPhoto
} from "./portal-core.js";
import { WHATSAPP,API_URL,PUBLISHABLE_KEY } from "./config.js";

const page=document.body.dataset.page;
let ctx,store;
const root=document.getElementById("main");
function a(text,href,cls="btn"){
 const link=el("a",cls,text);link.href=href;return link;
}
function pill(text,cls=""){return el("span","state-pill "+cls,text);}
function title(name,copy,action){
 const box=el("div","heading"),content=el("div");
 content.append(el("span","kicker","ACADEMIA NICTÉ HA"),el("h1","",name),el("p","",copy));
 box.append(content);if(action)box.append(action);root.append(box);
}
function block(heading,content,href,label){
 const panel=el("section"),row=el("div","section-title"),h=el("h2","",heading);
 row.append(h);
 if(href)row.append(a(label||"Ver todos →",href,"text-link"));
 panel.append(row,content);root.append(panel);
}
function empty(head,copy,action){
 const box=el("div","empty-state glass");
 box.append(el("div","empty-icon","✧"),el("strong","",head),el("p","",copy));
 if(action)box.append(action);
 return box;
}
function number(value){
 if(typeof value==="string"&&!/^\d+(\.\d+)?$/.test(value))return value;
 return new Intl.NumberFormat("es-MX").format(Number(value)||0);
}
function stat(name,value,detail,icon){
 const box=el("div","stat glass"),label=el("div","stat-head");
 label.append(el("span","",name),el("span","stat-icon",icon));
 box.append(label,el("strong","",number(value)),el("small","",detail));
 return box;
}
function metrics(items){const box=el("div","stats");for(const item of items)box.append(stat(...item));return box}
function isPublished(c){return c.status==="published"}
function visibleCourses(){return store.courses.filter(isPublished)}
function ownedCourses(){return store.courses.filter(c=>enrolled(ctx,store,c))}
function learnerProgress(course){
 const lessons=store.lessonCounts?.[course.id]||[];
 const done=lessons.filter(id=>store.progress.some(p=>p.lesson_id===id&&p.student_id===ctx.user.id)).length;
 return {all:lessons.length,done,pct:lessons.length?Math.round(done*100/lessons.length):0};
}
function lessonLink(courseId,lessonId){if(courseId==="d65ab407-60dd-48ec-a372-8f953a7a5181")return "./faro-preview.html";return "./leccion.html?course="+encodeURIComponent(courseId)+(lessonId?"&lesson="+encodeURIComponent(lessonId):"")}
function lessonSection(content,heading){
 const lines=String(content||"").split(/\r?\n/).map(x=>x.trim());
 const start=lines.indexOf(heading);
 if(start<0)return "";
 const next=lines.slice(start+1).findIndex(line=>line.length>0);
 return next<0?"":lines[start+1+next];
}
function manualActivityPrompts(content){
 if(!String(content||"").startsWith("MANUAL DE ACTIVIDADES"))return [];
 const lines=String(content).split(/\r?\n/).map(line=>line.trim());
 const numbered=lines.filter(line=>/^\d+[.)]\s+/.test(line)).map(line=>line.replace(/^\d+[.)]\s+/,""));
 if(numbered.length)return numbered;
 const start=lines.findIndex(line=>/^(Completa cada apartado|Reflexiona|Preguntas|Mi acuerdo personal):?$/i.test(line));
 if(start<0)return [];
 const prompts=[];
 for(const line of lines.slice(start+1)){
  if(!line){if(prompts.length)break;continue}
  if(!/^[•-]\s+/.test(line))break;
  prompts.push(line.replace(/^[•-]\s+/,""));
 }
 return prompts;
}
const MUJER_FINAL_QUESTIONS=[
 "¿Qué descubrí sobre mí a lo largo de estas cuatro sesiones?",
 "¿Qué creencia, hábito o carga estoy lista para transformar?",
 "¿Qué acciones concretas sostendré durante los próximos 30 días?",
 "¿Qué significa para mí reconocer y cuidar mi propia luz?"
];
function renderManualLesson(content,hideResponsePrompts=false){
 const body=el("div","manual-lesson-body");
 const blocks=String(content||"").split(/\n\s*\n/).map(block=>block.trim()).filter(Boolean);
 for(const block of blocks){
  if(/^MANUAL DE ACTIVIDADES/i.test(block)){
   body.append(el("span","manual-source",block));continue;
  }
  const lines=block.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const heading=lines.length>1&&lines[0].endsWith(":")?lines.shift():"";
  if(hideResponsePrompts&&(lines.every(line=>/^\d+[.)]\s+/.test(line))||/^(Mi acuerdo personal|Completa cada apartado|Reflexiona|Preguntas):?$/i.test(heading)))continue;
  const section=el("section",heading?"manual-section":"manual-paragraph");
  if(heading)section.append(el("h3","",heading.slice(0,-1)));
  const list=lines.every(line=>/^(?:\d+[.)]|[•-])\s+/.test(line));
  if(list){
   const items=el("ol","manual-prompt-list");
   for(const line of lines)items.append(el("li","",line.replace(/^(?:\d+[.)]|[•-])\s+/,"")));
   section.append(items);
  }else for(const line of lines)section.append(el("p","",line));
  body.append(section);
 }
 return body;
}
function card(c,own=false){
 const box=el("article","media-card glass"),art=el("div","media-art");
 if(c.slug==="la-mujer-del-faro"){
  art.classList.add("nh-course-cover-art");
  const cover=el("img","nh-course-cover-image");
  cover.src="../images/nicteha-mujer-del-faro.png";
  cover.alt="Mujer profesional frente a un faro al atardecer";
  cover.loading="lazy";
  cover.decoding="async";
  art.append(cover);void applyCatalogCover(cover,"faro");
 }
 if(c.slug==="el-legado-que-trasciende"){
  art.classList.add("nh-course-cover-art");
  const cover=el("img","nh-course-cover-image");
  cover.src="../images/nicteha-legado-trasciende.webp";
  cover.alt="Portada oficial de El Legado que Trasciende";
  cover.loading="lazy";
  art.append(cover);void applyCatalogCover(cover,"legado");
 }
 art.append(pill(c.category||"Aprendizaje"));
 const body=el("div","media-copy");
 body.append(el("strong","",c.title),el("p","",c.summary||"Un programa de aprendizaje y desarrollo."));
 const actions=el("div","media-actions");
 if(c.slug==="la-mujer-del-faro"&&(own||ctx.isAdmin)){
  actions.append(pill("12 capítulos · Nuevo taller","active"),a("Entrar a La Mujer del Faro →",lessonLink(c.id),"btn primary"));
 }else if(own){
  const p=learnerProgress(c);
  const resume=store.studyResume?.[c.id];
  actions.append(pill(p.all?p.pct+"% completado":"Por comenzar","active"),a(resume?.next?"Retomar actividad →":"Abrir curso →",lessonLink(c.id,resume?.next?.id),""));
 }else if(!isPublished(c)&&ctx.isAdmin){
  actions.append(pill("Borrador","locked"),a("Editar →","./aula.html?course="+encodeURIComponent(c.id),""));
 }else {
  const ask=a("Solicitar acceso ↗",WHATSAPP,"");ask.target="_blank";ask.rel="noopener noreferrer";
  actions.append(pill("Acceso bloqueado","locked"),ask);
 }
 body.append(actions);
 if(own&&c.slug!=="la-mujer-del-faro"){
  const bar=el("div","progress-track"),inner=el("div","progress-fill");inner.style.width=learnerProgress(c).pct+"%";bar.append(inner);body.append(bar);
 }
 box.append(art,body);return box;
}
function mediaGrid(items){const grid=el("div","media-row");for(const c of items)grid.append(card(c,enrolled(ctx,store,c)));return grid}
async function loadLessonCounts(){
 const mine=ownedCourses().slice(0,50);store.lessonCounts={};
 await Promise.all(mine.map(async c=>{
  if(c.id===campusFaroId)return;
  try{const detail=await courseDetail(c.id,{summaryOnly:true});store.lessonCounts[c.id]=detail.lessons.map(x=>x.id)}
  catch{store.lessonCounts[c.id]=[]}
 }));
}
async function loadStudyResume(courses=ownedCourses().slice(0,50)){
 store.studyResume={};store.lessonCounts={};
 await Promise.all(courses.map(async course=>{
  if(course.id===campusFaroId){store.studyResume[course.id]=await loadCampusFaroStudy();return;}
  try{
   const [outline,workbook]=await Promise.allSettled([
    courseDetail(course.id,{summaryOnly:true}),
    get("ggp_academy_workbook_entries","lesson_id,status,updated_at",{course_id:"eq."+course.id,student_id:"eq."+ctx.user.id,limit:"1000"})
   ]);
   if(outline.status!=="fulfilled"){store.studyResume[course.id]=null;return;}
   const detail=outline.value;
   store.lessonCounts[course.id]=detail.lessons.map(lesson=>lesson.id);
   if(workbook.status!=="fulfilled"){store.studyResume[course.id]=null;return;}
   const entries=workbook.value;
   const byLesson=new Map(entries.map(entry=>[entry.lesson_id,entry]));
   const latestDraft=entries.filter(e=>e.status==="draft").sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at))[0];
   const next=detail.lessons.find(l=>l.id===latestDraft?.lesson_id)||detail.lessons.find(l=>byLesson.get(l.id)?.status!=="completed");
   store.studyResume[course.id]={next,completed:detail.lessons.filter(l=>byLesson.get(l.id)?.status==="completed").length,drafts:detail.lessons.filter(l=>byLesson.get(l.id)?.status==="draft").length,total:detail.lessons.length};
  }catch{store.studyResume[course.id]=null}
 }));
}
function resumePanel(c){
 const data=store.studyResume?.[c.id],panel=el("article","resume-card glass nh-learning-card");
 const art=el("div","nh-learning-cover"),covers={"la-mujer-del-faro":"../images/nicteha-mujer-del-faro.png","el-legado-que-trasciende":"../images/nicteha-legado-trasciende.webp"};
 if(covers[c.slug]){const img=el("img");img.src=covers[c.slug];img.alt="Portada de "+c.title;img.loading="lazy";img.decoding="async";art.append(img);void applyCatalogCover(img,c.slug==="la-mujer-del-faro"?"faro":"legado")}
 const body=el("div","nh-learning-body");panel.append(art,body);
 body.append(el("span","kicker","TU PROGRAMA"),el("h3","",c.title));
 if(!data){body.append(el("p","","Consulta tus actividades desde el curso."),a("Abrir curso →",lessonLink(c.id),"btn primary"));return panel}
 const finished=data.total>0&&data.total===data.completed;
 const pct=data.total?Math.min(100,Math.round(data.completed/data.total*100)):0;
 body.append(el("p","",data.next?.title||(finished?"¡Terminaste todas las actividades de tu cuaderno!":"Primera lección disponible")));
 const progress=el("div","progress-track"),fill=el("div","progress-fill");fill.style.width=pct+"%";progress.append(fill);
 progress.setAttribute("role","progressbar");progress.setAttribute("aria-label","Avance de "+c.title);progress.setAttribute("aria-valuenow",String(pct));progress.setAttribute("aria-valuemin","0");progress.setAttribute("aria-valuemax","100");
 const details=el("div","nh-learning-details");details.append(el("span","",data.completed+" de "+data.total+" actividades"),el("strong","",pct+"%"));
 body.append(progress,details);
 if(data.drafts)body.append(el("p","resume-detail",data.drafts+" borrador(es) guardado(s)"));
 const faro=c.id===campusFaroId;
 const href=faro?(data.next?homeDraftLink(c,data):homeCourseOverview(c)+"#faro-cierre"):lessonLink(c.id,data.next?.id);
 body.append(a(data.drafts?"Continuar mi borrador →":finished?(faro?"Ver el cierre →":"Repasar lecciones →"):faro?"Ir a mi actividad →":"Continuar programa →",href,"btn primary"));
 return panel;
}
const homeCoverImages={
 "la-mujer-del-faro":"../images/nicteha-mujer-del-faro.png",
 "el-legado-que-trasciende":"../images/nicteha-legado-trasciende.webp"
};
const campusFaroId="d65ab407-60dd-48ec-a372-8f953a7a5181";
function homeCourseOverview(course){
 return course.id===campusFaroId?"./faro-preview.html":"./mi-curso.html?curso="+encodeURIComponent(course.id);
}
function homeDraftLink(course,resume){
 return course.id===campusFaroId?"./faro-preview.html?chapter="+encodeURIComponent(resume.next.id)+"#faro-cuaderno":lessonLink(course.id,resume.next.id);
}
async function loadCampusFaroStudy(){
 try{
  const q=new URLSearchParams({select:"chapter,status,updated_at",student_id:"eq."+ctx.user.id,order:"chapter.asc"});
  const [program,response]=await Promise.all([
   import("./faro-video-curriculum.js"),
   accessToken().then(token=>fetch(API_URL+"/rest/v1/ggp_faro_workbook_v2?"+q,{
    headers:{apikey:PUBLISHABLE_KEY,Authorization:"Bearer "+token},cache:"no-store"
   })),
  ]);
  if(!response.ok)return null;
  const rows=await response.json(),chapters=program.faroVideoCurriculum;
  return summarizeCampusFaro(rows,chapters);
 }catch{return null;}
}
function homeMessage(slot,text){
 slot.replaceChildren(el("p","nh-campus-muted",text));
}
function homeCourseCard(course,{assigned=false}={}){
 const card=el("article","nh-campus-program"),copy=el("div","nh-campus-program-copy");
 const art=el("img","nh-campus-program-image");art.src=homeCoverImages[course.slug]||"../images/guadalupe-trayectoria.webp";
 art.alt="";art.loading="lazy";art.decoding="async";
 copy.append(el("span","nh-campus-tag",assigned?"Matrícula activa":(course.category||"Programa")),
  el("h3","",course.title));
 if(!assigned&&course.summary)copy.append(el("p","nh-campus-muted",course.summary));
 const href=assigned?homeCourseOverview(course):"./cursos.html";
 const link=a(assigned?"Continuar mi curso →":"Ver en el catálogo →",href,"nh-campus-inline");
 link.setAttribute("aria-label",(assigned?"Continuar mi curso: ":"Ver en el catálogo: ")+course.title);
 copy.append(link);card.append(art,copy);return card;
}
function homeActivityItem(course,resume){
 const item=el("li","nh-campus-activity");
 const copy=el("div","nh-campus-activity-copy");
 copy.append(el("strong","",course.title));
 if(resume?.total){
  copy.append(el("small","nh-campus-muted",resume.completed+" de "+resume.total+" actividades terminadas"));
  if(resume.next)copy.append(el("span","",resume.next.title));
 }else copy.append(el("small","nh-campus-muted",resume?"Sin actividades publicadas":"Avance no disponible"));
 const hasDraft=resume?.drafts>0&&resume.next;
 const isFaro=course.id===campusFaroId;
 const href=hasDraft||isFaro&&resume?.next ?homeDraftLink(course,resume)
  :isFaro&&resume?.total&&resume.total===resume.completed?homeCourseOverview(course)+"#faro-cierre":homeCourseOverview(course);
 const link=a(hasDraft?"Retomar borrador →":isFaro&&resume?.total===resume?.completed&&resume?.total?"Ver el cierre →":"Ver actividades →",href,"nh-campus-inline");
 item.append(copy,link);return item;
}
async function populateHome(view,loadExtras=()=>{}){
 let mine;
 try{
  store=await homeData(ctx);
  mine=ownedCourses();
 }catch{
  homeMessage(view.courses,"No pudimos cargar tus cursos.");
  homeMessage(view.activities,"El avance no está disponible por ahora.");
  homeMessage(view.discover,"Consulta los programas desde el catálogo.");
  loadExtras();return;
 }
 if(mine.length){
  view.courses.replaceChildren(...mine.slice(0,3).map(course=>homeCourseCard(course,{assigned:true})));
 }else{
  homeMessage(view.courses,"Todavía no tienes cursos asignados.");
  homeMessage(view.activities,"Aquí verás tus actividades cuando tengas un curso.");
 }
 loadExtras();
 void homeCatalog().then(published=>{
  const available=published.filter(course=>course.status==="published"&&!enrolled(ctx,store,course)).slice(0,3);
  if(available.length)view.discover.replaceChildren(...available.map(course=>homeCourseCard(course)));
  else homeMessage(view.discover,"No hay otros cursos disponibles en este momento.");
 }).catch(()=>homeMessage(view.discover,"No pudimos cargar el catálogo por ahora."));
 if(!mine.length)return;
 const shown=mine.slice(0,3);
 const [faroStudy]=await Promise.all([
  shown.some(course=>course.id===campusFaroId)?loadCampusFaroStudy():Promise.resolve(null),
  loadStudyResume(shown.filter(course=>course.id!==campusFaroId)),
 ]);
 const list=el("ul","nh-campus-activity-list");
 for(const course of shown)list.append(homeActivityItem(course,course.id===campusFaroId?faroStudy:store.studyResume?.[course.id]));
 view.activities.replaceChildren(list);
}
function populateCampusExtras(view){
 void homeLibrary(ctx).then(({mine,discover})=>{
  if(!mine.length){homeMessage(view.ownedBooks,"Todavía no tienes libros asignados.");}
  else{
   const list=el("ul","nh-campus-book-list");
   for(const book of mine.slice(0,3))list.append(el("li","",book.title));
   view.ownedBooks.replaceChildren(list);
  }
  view.bookHint.textContent=discover?"Consulta con Guadalupe cómo adquirir títulos de la colección.":"Conoce la colección y consulta los títulos que se vayan incorporando.";
 }).catch(()=>homeMessage(view.ownedBooks,"Abre tu biblioteca para consultar tus títulos."));
 void homeCommunity(ctx).then(active=>{
  if(active){
   view.communityText.textContent="Tu espacio para compartir reflexiones y conversar con la comunidad.";
   view.communityLink.textContent="Entrar a Comunidad IXCHEL →";
  }
 }).catch(()=>{});
}
function campusSection(id,label,linkLabel,href,cls=""){
 const section=el("section","nh-campus-block "+cls),head=el("div","nh-campus-section-head"),heading=el("h2","",label);
 heading.id=id+"-title";section.id=id;section.setAttribute("aria-labelledby",heading.id);
 head.append(heading);
 if(href)head.append(a(linkLabel,href,"nh-campus-inline"));
 section.append(head);return section;
}
function home(){
 const hero=el("section","nh-campus-hero nh-campus-welcome-hero"),copy=el("div","nh-campus-hero-copy");
 const heading=el("h1","","Bienvenida a Nicté Ha");heading.id="nh-campus-heading";hero.setAttribute("aria-labelledby",heading.id);
 const actions=el("div","nh-campus-actions");
 actions.append(a("Mis cursos","#mis-cursos-inicio","btn primary"),a("Mis actividades","#mis-actividades-inicio","btn nh-campus-secondary"));
 copy.append(el("p","nh-campus-kicker","TU ESPACIO DE APRENDIZAJE"),heading,el("p","nh-campus-next","Comencemos con tu transformación"),actions);
 const cover=el("div","nh-campus-cover");cover.setAttribute("aria-hidden","true");
 const art=el("img","nh-campus-cover-image");art.src="../images/guadalupe-trayectoria.webp";art.alt="";art.decoding="async";
 cover.append(art);hero.append(copy,cover);
 const coursesBlock=campusSection("mis-cursos-inicio","Mis cursos","Ver todos →","./mi-curso.html");
 const courses=el("div","nh-campus-program-grid");homeMessage(courses,"Cargando tus cursos…");coursesBlock.append(courses);
 const activityBlock=campusSection("mis-actividades-inicio","Mis actividades","Mi progreso →","./progreso.html");
 const activities=el("div","");homeMessage(activities,"Cargando tu avance…");activityBlock.append(activities);
 const discoveryBlock=campusSection("otros-cursos-inicio","Para seguir aprendiendo","Ver catálogo →","./cursos.html");
 discoveryBlock.append(el("p","nh-campus-muted nh-campus-intro","Explora otros cursos. Consulta el catálogo para conocer los próximos programas y la disponibilidad."));
 const discover=el("div","nh-campus-program-grid");homeMessage(discover,"Cargando programas disponibles…");discoveryBlock.append(discover);
 const extras=el("div","nh-campus-extras");
 const library=campusSection("mis-libros-inicio","Mis libros","Abrir mi biblioteca →","./libros.html?coleccion=mine");
 const ownedBooks=el("div","nh-campus-owned-books");homeMessage(ownedBooks,"Consultando tus libros…");
 const bookHint=el("p","nh-campus-muted","Explora otros títulos de la colección.");
 library.append(ownedBooks,bookHint,a("Descubrir más libros →","./libros.html?coleccion=discover","nh-campus-inline"));
 const community=campusSection("comunidad-inicio","Comunidad IXCHEL","","");
 const communityText=el("p","nh-campus-muted","Te invitamos a conocer un espacio para compartir lo que aprendes. La membresía es independiente de tus cursos.");
 const communityLink=a("Conocer la comunidad →","./comunidad.html","nh-campus-inline");
 community.append(communityText,communityLink);extras.append(library,community);
 root.append(hero,coursesBlock,activityBlock,discoveryBlock,extras);
 requestAnimationFrame(()=>{
  void populateHome({courses,activities,discover},()=>populateCampusExtras({ownedBooks,bookHint,communityText,communityLink}));
 });
}
// Catálogo visual Nicté Ha. No expone materiales privados ni modifica permisos.
function originalCollections(){
 const wrapper=el("div","media-row nh-collection-grid nh-discovery-grid");
 const sections=[
  {slot:"legado",category:"ESCRITURA Y LEGADO",name:"El Legado que Trasciende",description:"Escribe tu historia y prepara tu libro de legado. Plan oficial de 6 módulos y 36 clases.",url:"/academia/programas/el-legado-que-trasciende/",image:"../images/nicteha-legado-trasciende.webp",fallback:"../images/guadalupe-trayectoria.webp",alt:"Portada oficial de El Legado que Trasciende",cta:"Conocer el temario →",state:"Inscripciones por confirmar"},
  {slot:"faro",category:"DESARROLLO PERSONAL",name:"La Mujer del Faro",description:"Cuatro sesiones para explorar tu esencia, tu historia y tu propio camino.",url:"/academia/programas/la-mujer-del-faro/",image:"../images/nicteha-mujer-del-faro.png",fallback:"../images/servicio-coaching-ejecutivo.webp",alt:"Acompañamiento y transformación personal",cta:"Ver objetivos y temario →",state:"Temario público"},
  {slot:"libros",category:"BIBLIOTECA DIGITAL",name:"Libros de Guadalupe",description:"Cuentos para Sanar y La Mujer del Faro: lecturas para acompañarte.",url:"./libros.html",image:"../images/nicteha-libros-guadalupe.webp",fallback:"../images/guadalupe-hero.webp",alt:"Guadalupe Gómez Pezuela, autora",cta:"Descubrir libros →",state:"Acceso según asignación"},
  {slot:"ixchel",category:"COMUNIDAD",name:"Comunidad IXCHEL",description:"Encuentros y conversaciones para compartir aprendizajes y crecer juntas.",url:"./comunidad.html",image:"../images/nicteha-comunidad-ixchel.webp",fallback:"../images/servicio-capacitacion-equipos.webp",alt:"Personas compartiendo una sesión de formación",cta:"Explorar comunidad →",state:"Acceso según membresía"}
 ];
 for(const section of sections){
  const panel=el("article","media-card glass nh-collection-card"),body=el("div","media-copy nh-collection-copy");
  const image=el("img","nh-collection-image");
  image.src=section.image.replace(/^\.\.\//,"/");image.alt=section.alt;image.loading="lazy";image.decoding="async";
  image.addEventListener("error",()=>{if(image.dataset.backupLoaded)return;image.dataset.backupLoaded="1";image.src=section.fallback.replace(/^\.\.\//,"/");},{once:true});
  const media=el("div","nh-collection-media");
  media.append(image);void applyCatalogCover(image,section.slot);body.append(el("span","kicker",section.category),
   el("strong","",section.name),el("p","",section.description));
  const actions=el("div","media-actions");
  const link=a(section.cta,section.url,"btn small");
  link.setAttribute("aria-label",section.cta.replace(" →","")+": "+section.name);
  actions.append(link);
  body.append(el("span","nh-collection-status",section.state),actions);
  panel.append(media,body);wrapper.append(panel);
 }
 return wrapper;
}
function courses(){
 title("Cursos","Abre tus cursos inscritos o explora otros programas de Nicté Ha.");
 const list=visibleCourses();
 const active=list.filter(c=>enrolled(ctx,store,c)),locked=list.filter(c=>!enrolled(ctx,store,c));
 block("Mis cursos inscritos",active.length?mediaGrid(active):
  empty("Aún no tienes cursos inscritos","Cuando se confirme tu matrícula, encontrarás aquí tu acceso."));
 const featured=[
  {slug:"la-mujer-del-faro",title:"La Mujer del Faro",summary:"Conoce los objetivos y el temario del taller.",url:"/academia/programas/la-mujer-del-faro/"},
  {slug:"el-legado-que-trasciende",title:"El Legado que Trasciende",summary:"Conoce el temario del programa y sus seis módulos.",url:"/academia/programas/el-legado-que-trasciende/"}
 ];
 const additional=featured.filter(item=>!list.some(c=>c.slug===item.slug));
 const links=el("div","split");
 for(const item of additional){
  const info=el("article","panel glass");
  info.append(el("span","kicker","Información del programa"),el("h2","",item.title),el("p","",item.summary),a("Conocer el programa →",item.url,"btn"));
  links.append(info);
 }
 if(locked.length)block("Programas por conocer",mediaGrid(locked));
 if(additional.length)block(locked.length?"Conoce más programas":"Programas por conocer",links);
 if(!locked.length&&!additional.length)block("Programas por conocer",empty("No hay otros programas por ahora","Vuelve al catálogo para ver nuevas publicaciones."));
 if(ctx.isAdmin){
  const draft=store.courses.filter(c=>c.status!=="published");
  block("Borradores de administración",draft.length?mediaGrid(draft):
   empty("No hay borradores","Puedes crear tu primer curso desde Administración."));
 }
}
function myCourses(){
 const mine=ownedCourses(),requestedId=new URLSearchParams(location.search).get("curso");
 const selected=mine.find(course=>course.id===requestedId);
 const show=selected?[selected]:mine;
 title(selected?selected.title:"Mis cursos",selected?(selected.summary||"Consulta tu programa y retoma tus actividades."):"Toda tu formación disponible, organizada según tu acceso.",
  selected?a("← Ver todos mis cursos","./mi-curso.html","btn"):null);
 block(selected?"Tu programa":"Programas en los que estás inscrito",show.length?mediaGrid(show):
  empty("Sin matrículas todavía","Tu cuenta está lista. Cuando se confirme la inscripción aparecerán aquí tus programas.",a("Ver catálogo →","./cursos.html","btn primary")));
 if(show.length){const panels=el("div","resume-grid");for(const c of show)panels.append(resumePanel(c));block("Continuar mis actividades",panels)}
 if(show.some(course=>course.slug==="el-legado-que-trasciende"))root.append(a("Revisar mi libro de legado →","./cuaderno.html","btn"));
}
async function workbookReview(){
 const courses=ownedCourses();
 title("Mi libro de legado","Reúne tus escritos por módulo, revísalos y prepara una copia privada. Esta vista no publica tus memorias.",a("← Mis cursos","./mi-curso.html","btn"));
 if(!courses.length){root.append(empty("Sin cursos asignados","Necesitas una matrícula activa para consultar tus escritos."));return}
 const controls=el("section","review-controls glass"),courseLabel=el("label","","Programa"),courseSelect=el("select"),includeDraft=el("label","review-toggle"),check=el("input"),preview=el("div","review-preview"),print=el("button","btn primary","Imprimir o guardar como PDF"),printDoc=el("section","manuscript-print");
 for(const course of courses){const opt=el("option","",course.title);opt.value=course.id;courseSelect.append(opt)}
 courseLabel.append(courseSelect);check.type="checkbox";includeDraft.append(check,el("span","","Incluir también mis borradores (sin terminar)"));
 print.type="button";print.disabled=true;
 controls.append(courseLabel,includeDraft,el("p","review-caution","Este documento contiene datos personales. Si lo guardas en un dispositivo compartido, protégelo y evita enviarlo sin revisarlo."),print);
 const editorial=el("section","editorial-panel glass"),form=el("form","editorial-form"),fields={};
 editorial.append(el("span","kicker","ETAPA EDITORIAL"),el("h2","","Ficha de mi libro"),el("p","","Personaliza la portada, dedicatoria e introducción. Los capítulos provienen de tus actividades guardadas."));
 for(const [key,labelText,multiline,max] of [["title","Título de mi libro",false,160],["subtitle","Subtítulo",false,240],["author_name","Nombre del autor",false,160],["dedication","Dedicatoria",true,5000],["introduction","Introducción",true,10000]]){
  const label=el("label","",labelText),field=el(multiline?"textarea":"input");
  field.name=key;field.maxLength=max;if(multiline)field.rows=key==="introduction"?6:4;
  fields[key]=field;label.append(field);form.append(label);
 }
 const design=el("section","editorial-design"),designInputs=el("div","editorial-design-inputs"),coverLabel=el("label","","Estilo de portada"),coverChoice=el("select"),fontLabel=el("label","","Tipografía del libro"),fontChoice=el("select"),coverPreview=el("div","editorial-cover-preview");
 for(const [value,label] of [["classic","Clásica · crema y verde"],["botanical","Botánica · salvia y dorado"],["modern","Contemporánea · azul noche"]]){const option=el("option","",label);option.value=value;coverChoice.append(option)}
 for(const [value,label] of [["serif","Editorial · con serifas"],["sans","Moderna · sin serifas"]]){const option=el("option","",label);option.value=value;fontChoice.append(option)}
 coverLabel.append(coverChoice);fontLabel.append(fontChoice);designInputs.append(coverLabel,fontLabel);
 design.append(el("h3","","Diseño de portada y lectura"),designInputs,coverPreview);form.append(design);
 const saveEditorial=el("button","btn primary","Guardar ficha y capítulos"),editorialStatus=el("p","editorial-status","Los cambios se guardan únicamente al pulsar el botón.");
 saveEditorial.type="submit";saveEditorial.disabled=true;form.append(saveEditorial,editorialStatus);editorial.append(form);
 const photoPanel=el("section","photo-editor glass"),photoForm=el("form","photo-upload"),fileInput=el("input"),captionInput=el("input"),uploadButton=el("button","btn primary","Subir fotografía privada"),photoGallery=el("div","photo-gallery"),photoMessage=el("p","editorial-status","Formatos JPG, PNG o WebP. Máximo 8 MB por fotografía.");
 fileInput.type="file";fileInput.accept="image/jpeg,image/png,image/webp";fileInput.required=true;captionInput.placeholder="Descripción o recuerdo de la fotografía";captionInput.maxLength=400;
 uploadButton.type="submit";uploadButton.disabled=true;
 photoForm.append(fileInput,captionInput,uploadButton);photoPanel.append(el("span","kicker","MEMORIA VISUAL"),el("h2","","Mis fotografías"),el("p","","Tus imágenes se guardan de manera privada. Elige cuáles incluir en la versión imprimible de tu libro."),photoForm,photoMessage,photoGallery);
 const outline=el("section","chapter-planner glass");
 root.append(controls,editorial,photoPanel,outline,preview,printDoc);
 let detail,entries,course,metadata=null,layout={},photos=[];
 let photoUrls=new Map();
 async function refreshPhotoUrls(){
  const pairs=await Promise.all(photos.filter(p=>p.include_in_book).map(async p=>[p.id,await signedLegadoPhoto(p.storage_path)]));
  photoUrls=new Map(pairs);
 }
 print.addEventListener("click",async()=>{
  print.disabled=true;
  try{await refreshPhotoUrls();paint();window.print()}
  catch(error){note("No se pudieron recuperar las fotografías para imprimir: "+error.message,"error")}
  finally{print.disabled=false}
 });
 async function paintPhotos(){
  photoGallery.replaceChildren();
  if(!photos.length){photoGallery.append(el("p","","Todavía no tienes fotografías en este curso."));return}
  const sorted=[...photos].sort((a,b)=>(a.chapter_module_id||"").localeCompare(b.chapter_module_id||"")||(a.position||0)-(b.position||0));
  for(const photo of sorted){
   const item=el("article","photo-item"),image=el("img"),description=el("input"),toggle=el("input"),toggleLabel=el("label","review-toggle"),placement=el("select"),save=el("button","btn small","Guardar cambios"),reorder=el("div","photo-reorder");
   image.alt=photo.caption||"Fotografía personal de legado";image.loading="lazy";
   try{image.src=photoUrls.get(photo.id)||await signedLegadoPhoto(photo.storage_path)}catch{image.alt="No se pudo cargar la fotografía"}
   description.value=photo.caption;description.maxLength=400;description.placeholder="Leyenda de la imagen";
   toggle.type="checkbox";toggle.checked=photo.include_in_book;toggleLabel.append(toggle,el("span","","Incluir en mi libro"));
   const defaultOption=el("option","","Álbum de recuerdos (inicio)");defaultOption.value="";placement.append(defaultOption);
   for(const group of detail.modules){const option=el("option","",group.title);option.value=group.id;placement.append(option)}
   placement.value=photo.chapter_module_id||"";placement.setAttribute("aria-label","Capítulo para la fotografía");
   save.type="button";save.addEventListener("click",async()=>{
    save.disabled=true;try{
     const chapterId=placement.value||null;
     const peers=photos.filter(p=>(p.chapter_module_id||null)===chapterId);
     const values={caption:description.value.trim(),include_in_book:toggle.checked,chapter_module_id:chapterId,position:chapterId===(photo.chapter_module_id||null)?photo.position||0:peers.length+1};
     await patch("ggp_academy_manuscript_photos",photo.id,values);Object.assign(photo,values);
     note("Fotografía actualizada.","success");await refreshPhotoUrls();await paintPhotos();paint();
    }catch(error){note(error.message,"error")}finally{save.disabled=false}
   });
   const peers=sorted.filter(p=>(p.chapter_module_id||null)===(photo.chapter_module_id||null));
   for(const [symbol,delta] of [["↑",-1],["↓",1]]){
    const move=el("button","btn small",symbol);move.type="button";move.title=delta<0?"Mover fotografía arriba":"Mover fotografía abajo";
    const index=peers.findIndex(p=>p.id===photo.id);move.disabled=index+delta<0||index+delta>=peers.length;
    move.addEventListener("click",async()=>{
     move.disabled=true;
     try{
      const order=[...peers];[order[index],order[index+delta]]=[order[index+delta],order[index]];
      await Promise.all(order.map((p,pos)=>patch("ggp_academy_manuscript_photos",p.id,{position:pos+1})));
      order.forEach((p,pos)=>{p.position=pos+1});await paintPhotos();paint();note("Orden de fotografías guardado.","success");
     }catch(error){note("No se pudo cambiar el orden: "+error.message,"error");move.disabled=false}
    });reorder.append(move);
   }
   item.append(image,description,toggleLabel,placement,save,reorder);photoGallery.append(item);
  }
 }
 photoForm.addEventListener("submit",async event=>{
  event.preventDefault();const file=fileInput.files?.[0];if(!file||!course)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8388608){note("Selecciona una imagen JPG, PNG o WebP de hasta 8 MB.","error");return}
  if(photos.length>=12){note("Por ahora puedes agregar un máximo de 12 fotografías por libro.","error");return}
  const extension={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type];
  const path=ctx.user.id+"/"+course.id+"/"+crypto.randomUUID()+"."+extension;
  uploadButton.disabled=true;photoMessage.textContent="Subiendo fotografía de manera privada…";
  try{
   await uploadLegadoPhoto(path,file);
   const created=await add("ggp_academy_manuscript_photos",{course_id:course.id,student_id:ctx.user.id,storage_path:path,caption:captionInput.value.trim(),include_in_book:true,position:photos.length+1});
   photos.push(created[0]);fileInput.value="";captionInput.value="";
   await refreshPhotoUrls();await paintPhotos();paint();photoMessage.textContent="✓ Fotografía guardada de forma privada.";
  }catch(error){photoMessage.textContent="No se pudo completar la carga: "+error.message;note(error.message,"error")}
  finally{uploadButton.disabled=false}
 });
 function editorialValues(){return Object.fromEntries(Object.entries(fields).map(([key,field])=>[key,field.value.trim()]))}
 form.addEventListener("submit",async event=>{
  event.preventDefault();if(!course)return;saveEditorial.disabled=true;editorialStatus.textContent="Guardando tu ficha privada…";
  try{
   const values={...editorialValues(),cover_style:coverChoice.value,body_font:fontChoice.value,chapter_layout:layout,updated_at:new Date().toISOString()};
   const result=metadata?await patch("ggp_academy_manuscripts",metadata.id,values):await add("ggp_academy_manuscripts",{...values,course_id:course.id,student_id:ctx.user.id});
   metadata=result?.[0]||metadata;editorialStatus.textContent="✓ Ficha editorial guardada.";note("Ficha editorial guardada.","success");paint();
  }catch(error){editorialStatus.textContent="No se guardaron los cambios: "+error.message;note(error.message,"error")}
  finally{saveEditorial.disabled=false}
 });
 function paint(){
  preview.replaceChildren();printDoc.replaceChildren();outline.replaceChildren();
  coverPreview.replaceChildren();coverPreview.className="editorial-cover-preview cover-"+coverChoice.value;
  coverPreview.append(el("span","","ACADEMIA NICTÉ HA"),el("strong","",fields.title.value.trim()||course.title),el("small","",fields.subtitle.value.trim()||"Mi historia, mi legado"),el("span","",fields.author_name.value.trim()||ctx.name));
  const byLesson=new Map(entries.map(entry=>[entry.lesson_id,entry]));
  const available=detail.lessons.filter(lesson=>{const entry=byLesson.get(lesson.id);return entry?.response?.trim()&&(entry.status==="completed"||check.checked)});
  const availableIds=new Set(available.map(lesson=>lesson.id));
  const selected=detail.modules.flatMap(group=>(layout[group.id]||[]).filter(id=>availableIds.has(id)).map(id=>available.find(lesson=>lesson.id===id)).filter(Boolean));
  outline.append(el("span","kicker","ORGANIZACIÓN EDITORIAL"),el("h2","","Selecciona y ordena tus escritos"),el("p","","Elige qué actividades formarán parte del libro. Puedes moverlas dentro de su módulo. Guarda la ficha editorial para conservar los cambios."));
  for(const group of detail.modules){
   const options=available.filter(lesson=>lesson.module_id===group.id);
   if(!options.length)continue;
   const section=el("div","chapter-planner-group"),selectedIds=layout[group.id]||[];
   section.append(el("h3","",group.title));
   const ordered=[...selectedIds.filter(id=>options.some(lesson=>lesson.id===id)),...options.map(lesson=>lesson.id).filter(id=>!selectedIds.includes(id))];
   for(const id of ordered){
    const lesson=options.find(item=>item.id===id),included=selectedIds.includes(id),row=el("div","chapter-planner-row"),label=el("label"),toggle=el("input"),buttons=el("div","chapter-planner-buttons");
    toggle.type="checkbox";toggle.checked=included;label.append(toggle,el("span","",lesson.title));
    toggle.addEventListener("change",()=>{
     layout[group.id]=toggle.checked?[...selectedIds,id]:selectedIds.filter(item=>item!==id);
     editorialStatus.textContent="Cambios de capítulos sin guardar.";paint();
    });
    for(const [symbol,delta] of [["↑",-1],["↓",1]]){
     const move=el("button","btn small",symbol);move.type="button";move.title=delta<0?"Subir escrito":"Bajar escrito";
     const pos=selectedIds.indexOf(id);move.disabled=!included||pos+delta<0||pos+delta>=selectedIds.length;
     move.addEventListener("click",()=>{
      const order=[...selectedIds],index=order.indexOf(id);if(index<0||index+delta<0||index+delta>=order.length)return;
      [order[index],order[index+delta]]=[order[index+delta],order[index]];layout[group.id]=order;
      editorialStatus.textContent="Cambios de capítulos sin guardar.";paint();
     });buttons.append(move);
    }
    row.append(label,buttons);section.append(row);
   }
   outline.append(section);
  }
  const selectedPhotos=photos.filter(photo=>photo.include_in_book).sort((a,b)=>(a.position||0)-(b.position||0));
  print.disabled=!selected.length&&!selectedPhotos.length;
  preview.append(el("h2","",selected.length+" escritos seleccionados"));
  if(!selected.length&&!selectedPhotos.length){preview.append(empty("Aún no hay escritos para reunir",check.checked?"Guarda respuestas en tus lecciones para verlas aquí.":"Termina una actividad de tu cuaderno o activa la opción para incluir borradores."));return}
  const info=editorialValues(),bookTitle=info.title||course.title;
  printDoc.className="manuscript-print font-"+fontChoice.value;
  const cover=el("section","manuscript-cover cover-"+coverChoice.value);
  cover.append(el("p","kicker","ACADEMIA NICTÉ HA · MI LIBRO DE LEGADO"),el("h1","",bookTitle));
  if(info.subtitle)cover.append(el("h2","",info.subtitle));
  cover.append(el("p","manuscript-author",info.author_name||ctx.name),el("p","","Documento personal de trabajo · No es una edición final."));
  printDoc.append(cover);
  if(info.dedication){const dedication=el("section","manuscript-frontmatter");dedication.append(el("h2","","Dedicatoria"),el("p","manuscript-response",info.dedication));printDoc.append(dedication)}
  if(info.introduction){const introduction=el("section","manuscript-frontmatter");introduction.append(el("h2","","Introducción"),el("p","manuscript-response",info.introduction));printDoc.append(introduction)}
  if(selectedPhotos.some(photo=>!photo.chapter_module_id)){
   const album=el("section","manuscript-photo-section");album.append(el("h2","","Álbum de recuerdos"));
   const albumPreview=el("section","review-module"),albumThumbs=el("div","review-photo-grid");albumPreview.append(el("h3","","Álbum de recuerdos"));
   for(const photo of selectedPhotos.filter(item=>!item.chapter_module_id)){
    const url=photoUrls.get(photo.id);if(!url)continue;
    const figure=el("figure","manuscript-photo"),image=el("img"),caption=el("figcaption","",photo.caption||"Recuerdo personal");
    image.src=url;image.alt=photo.caption||"Fotografía de legado";figure.append(image,caption);album.append(figure);
    const thumb=el("figure","review-photo-thumb"),thumbImage=el("img"),thumbCaption=el("figcaption","",photo.caption||"Recuerdo personal");thumbImage.src=url;thumbImage.alt=image.alt;thumb.append(thumbImage,thumbCaption);albumThumbs.append(thumb);
   }
   albumPreview.append(albumThumbs);preview.append(albumPreview);printDoc.append(album);
  }
  const index=el("section","manuscript-index");index.append(el("h2","","Índice provisional"));
  for(const chapterGroup of detail.modules){const lessons=selected.filter(l=>l.module_id===chapterGroup.id);if(lessons.length||selectedPhotos.some(p=>p.chapter_module_id===chapterGroup.id)){index.append(el("h3","",chapterGroup.title));for(const lesson of lessons)index.append(el("p","",lesson.title))}}
  printDoc.append(index);
  for(const chapterGroup of detail.modules){
   const lessons=selected.filter(l=>l.module_id===chapterGroup.id),chapterPhotos=selectedPhotos.filter(p=>p.chapter_module_id===chapterGroup.id);if(!lessons.length&&!chapterPhotos.length)continue;
   const group=el("section","review-module"),printedGroup=el("section","manuscript-module");
   group.append(el("h3","",chapterGroup.title));printedGroup.append(el("h2","",chapterGroup.title));
   for(const lesson of lessons){
    const entry=byLesson.get(lesson.id),item=el("article","review-writing"),printed=el("article","manuscript-writing");
    item.append(el("h4","",lesson.title),pill(entry.status==="completed"?"Actividad terminada":"Borrador",entry.status==="completed"?"active":""),el("p","review-response",entry.response),a("Editar en lección →",lessonLink(course.id,lesson.id),"text-link"));
    printed.append(el("h3","",lesson.title),el("p","manuscript-response",entry.response));
    group.append(item);printedGroup.append(printed);
   }
   if(chapterPhotos.length){
    group.append(el("p","review-photo-count",chapterPhotos.length+" fotografía(s) en este capítulo"));
    const thumbGrid=el("div","review-photo-grid");
    for(const photo of chapterPhotos){
     const url=photoUrls.get(photo.id);if(!url)continue;
     const figure=el("figure","manuscript-photo"),image=el("img"),caption=el("figcaption","",photo.caption||"Recuerdo personal");
     image.src=url;image.alt=photo.caption||"Fotografía personal";figure.append(image,caption);printedGroup.append(figure);
     const thumb=el("figure","review-photo-thumb"),thumbImage=el("img"),thumbCaption=el("figcaption","",photo.caption||"Recuerdo personal");thumbImage.src=url;thumbImage.alt=image.alt;thumb.append(thumbImage,thumbCaption);thumbGrid.append(thumb);
    }
    group.append(thumbGrid);
   }
   preview.append(group);printDoc.append(printedGroup);
  }
 }
 async function load(){
  course=courses.find(c=>c.id===courseSelect.value);
  preview.replaceChildren(el("p","","Cargando tus actividades privadas…"));print.disabled=true;
  try{
   const [courseDetailResult,entryRows,manuscriptRows,photoRows]=await Promise.all([
    courseDetail(course.id),
    get("ggp_academy_workbook_entries","lesson_id,response,status,updated_at",{course_id:"eq."+course.id,student_id:"eq."+ctx.user.id,limit:"1000"}),
    get("ggp_academy_manuscripts","*",{course_id:"eq."+course.id,student_id:"eq."+ctx.user.id,limit:"1"}),
    get("ggp_academy_manuscript_photos","id,storage_path,caption,include_in_book,chapter_module_id,position",{course_id:"eq."+course.id,student_id:"eq."+ctx.user.id,order:"created_at.asc",limit:"100"})
   ]);
   detail=courseDetailResult;entries=entryRows;metadata=manuscriptRows[0]||null;photos=photoRows;photoUrls=new Map();
   await refreshPhotoUrls();await paintPhotos();uploadButton.disabled=false;
   const saved=metadata?.chapter_layout;
   if(saved&&Object.keys(saved).length){layout=Object.fromEntries(Object.entries(saved).filter(([,ids])=>Array.isArray(ids)).map(([id,ids])=>[id,ids.filter(value=>typeof value==="string")]))}
   else{const savedIds=new Set(entries.filter(entry=>entry.response?.trim()).map(entry=>entry.lesson_id));layout=Object.fromEntries(detail.modules.map(group=>[group.id,detail.lessons.filter(lesson=>lesson.module_id===group.id&&savedIds.has(lesson.id)).map(lesson=>lesson.id)]))}
   for(const [key,field] of Object.entries(fields))field.value=metadata?.[key]||"";
   coverChoice.value=metadata?.cover_style||"classic";fontChoice.value=metadata?.body_font||"serif";
   saveEditorial.disabled=false;editorialStatus.textContent=metadata?"Ficha recuperada. Guarda tus cambios antes de imprimir.":"Completa la ficha y pulsa Guardar ficha editorial.";
   paint();
  }catch(error){preview.replaceChildren(empty("No se pudo consultar el cuaderno",error.message));note(error.message,"error")}
 }
 courseSelect.addEventListener("change",load);check.addEventListener("change",()=>{if(detail&&entries)paint()});
 for(const field of [...Object.values(fields),coverChoice,fontChoice])field.addEventListener("input",()=>{if(detail&&entries){paint();editorialStatus.textContent="Cambios de diseño sin guardar."}});
 await load();
}
function externalConsult(label="Consultar información ↗"){
 const link=a(label,WHATSAPP,"btn primary");link.target="_blank";link.rel="noopener noreferrer";return link;
}
const originalBooks=new Set(["f5d13ef5-4e41-4d12-8ddc-8c2107a91a01","f5d13ef5-4e41-4d12-8ddc-8c2107a91a02"]);
async function openOriginalBook(b){
 const dialog=document.createElement("dialog");dialog.className="nh-reader";dialog.setAttribute("aria-label",b.title);
 const head=el("header","nh-reader-head"),brand=el("div","nh-reader-brand"),logo=el("img"),names=el("div"),close=el("button","nh-reader-btn","Cerrar");
 logo.src="../images/academia-nicte-ha-logo.webp";logo.alt="Academia Nicté Ha";names.append(el("small","","BIBLIOTECA DIGITAL"),el("h2","",b.title));brand.append(logo,names);close.onclick=()=>dialog.close();head.append(brand,close);
 const stage=el("div","nh-reader-stage"),spread=el("div","nh-reader-spread"),status=el("div","nh-reader-status");status.setAttribute("role","status");stage.append(spread,status);
 const nav=el("footer","nh-reader-footer"),progress=el("div","nh-reader-progress"),track=el("progress"),info=el("span","","Cargando…"),tools=el("div","nh-reader-tools"),prev=el("button","nh-reader-btn","‹ Anterior"),next=el("button","nh-reader-btn","Siguiente ›"),zoom=el("button","nh-reader-btn","Ampliar"),full=el("button","nh-reader-btn","Pantalla completa"),mark=el("button","nh-reader-btn","Guardar marcador"),goMark=el("button","nh-reader-btn","Ir al marcador"),jump=el("input","nh-reader-jump"),jumpLabel=el("label","","Página ");
 jump.type="number";jump.min="1";jump.step="1";jump.setAttribute("aria-label","Ir a página");jumpLabel.append(jump);track.max=100;track.value=0;track.setAttribute("aria-label","Progreso de lectura");progress.append(track,info);tools.append(prev,jumpLabel,next,zoom,mark,goMark,full);nav.append(progress,tools);dialog.append(head,stage,nav);document.body.append(dialog);
 let page=1,total=b.id.endsWith("01")?84:67,seq=0,closed=false,enlarged=false,markPage=0,busy=false;
 const key="nicteha-book:"+ctx.user.id+":"+b.id;
 try{page=Math.min(total,Math.max(1,Number(localStorage.getItem(key))||1));markPage=Number(localStorage.getItem(key+":bookmark"))||0}catch{}
 const media=matchMedia("(max-width:760px)"),mobile=()=>media.matches;
 function syncMark(){mark.textContent=markPage===page?"Marcador guardado":"Guardar marcador";goMark.disabled=!(markPage>=1&&markPage<=total);goMark.textContent=markPage?"Ir a pág. "+markPage:"Ir al marcador"}
 mark.onclick=()=>{markPage=page;try{localStorage.setItem(key+":bookmark",String(page))}catch{}syncMark()};
 goMark.onclick=()=>{if(markPage){page=markPage;void render()}};
 zoom.onclick=()=>{enlarged=!enlarged;dialog.classList.toggle("is-zoomed",enlarged);zoom.textContent=enlarged?"Reducir":"Ampliar"};
 full.onclick=async()=>{try{if(document.fullscreenElement===dialog)await document.exitFullscreen();else if(dialog.requestFullscreen)await dialog.requestFullscreen()}catch{status.textContent="Pantalla completa no disponible."}};
 async function render(){
  const ticket=++seq;busy=true;prev.disabled=next.disabled=true;mark.disabled=true;status.textContent="Preparando páginas…";spread.setAttribute("aria-busy","true");
  try{
   const token=await accessToken();
   const res=await fetch("https://ylvwfmcbbfaaeyadndhn.supabase.co/functions/v1/nicteha-book-reader",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({bookId:b.id,page})});
   if(!res.ok)throw Error(res.status===403?"No tienes autorización vigente para este libro.":"No fue posible cargar las páginas.");
   const data=await res.json();if(closed||ticket!==seq)return;total=data.total;
   const items=data.pages.slice(0,mobile()?1:2);
   const leaves=await Promise.all(items.map(item=>new Promise((resolve,reject)=>{const leaf=el("div","nh-reader-leaf"),img=el("img");img.alt="Página "+item.page;img.draggable=false;img.onload=()=>resolve(leaf);img.onerror=()=>reject(Error("No se pudo cargar una página. Intenta nuevamente."));leaf.append(img);img.src=item.url})));
   if(closed||ticket!==seq)return;
   spread.classList.toggle("is-single",leaves.length===1);spread.replaceChildren(...leaves);spread.classList.remove("turn");void spread.offsetWidth;spread.classList.add("turn");stage.scrollTop=0;status.textContent="";
   const last=Math.min(total,page+leaves.length-1),pct=Math.round(last*100/total);track.value=pct;info.textContent=(last===page?"Página "+page:"Páginas "+page+"–"+last)+" de "+total+" · "+pct+"%";jump.max=String(total);jump.value=String(page);
   try{localStorage.setItem(key,String(page))}catch{}
   prev.disabled=page===1;next.disabled=last>=total;mark.disabled=false;syncMark();
  }catch(e){if(!closed&&ticket===seq){spread.replaceChildren();status.replaceChildren(el("p","",e.message));const retry=el("button","nh-reader-btn","Reintentar");retry.onclick=render;status.append(retry)}}finally{if(ticket===seq){busy=false;spread.setAttribute("aria-busy","false")}}
 }
 prev.onclick=()=>{page=Math.max(1,page-(mobile()?1:2));void render()};next.onclick=()=>{page=Math.min(total,page+(mobile()?1:2));void render()};
 function jumpTo(){const n=Number(jump.value);if(Number.isInteger(n)&&n>=1&&n<=total){page=n;void render()}else jump.value=String(page)}
 jump.addEventListener("change",jumpTo);jump.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();jump.blur()}});
 dialog.addEventListener("keydown",e=>{if(e.target===jump||busy)return;if(e.key==="ArrowRight"&&!next.disabled){e.preventDefault();next.click()}if(e.key==="ArrowLeft"&&!prev.disabled){e.preventDefault();prev.click()}});
 let touch=0;stage.addEventListener("touchstart",e=>{touch=e.touches[0].clientX},{passive:true});stage.addEventListener("touchend",e=>{if(enlarged||busy)return;const dx=e.changedTouches[0].clientX-touch;if(dx<-65&&!next.disabled)next.click();if(dx>65&&!prev.disabled)prev.click()},{passive:true});
 const onResize=()=>void render();media.addEventListener("change",onResize);
 dialog.addEventListener("close",()=>{closed=true;seq++;media.removeEventListener("change",onResize);if(document.fullscreenElement===dialog)document.exitFullscreen?.();dialog.remove()},{once:true});syncMark();dialog.showModal();void render();
}

async function books(){
 title("Mi biblioteca digital","Historias y lecturas para acompañar tu proceso de transformación.");
 const list=store.books.filter(x=>x.status==="published"),mine=list.filter(b=>hasBook(ctx,store,b)),ready=mine.filter(b=>b.media_path||originalBooks.has(b.id));
 const banner=el("section","nh-library-banner glass"),art=el("img");art.src="/images/nicteha-libros-guadalupe.webp";art.alt="Biblioteca Nicté Ha";art.onerror=()=>{art.onerror=null;art.src="/images/guadalupe-hero.webp"};void applyCatalogCover(art,"libros");
 const intro=el("div","nh-library-banner-copy");intro.append(el("span","kicker","TU ESPACIO DE LECTURA"),el("h2","","Cada historia abre un nuevo camino"),el("p","","Descubre las lecturas de Guadalupe y vuelve a tus libros cuando quieras."));banner.append(art,intro);root.append(banner);
 const stats=metrics([["Colección",list.length,"Títulos publicados","▤"],["Mis libros",mine.length,"Accesos autorizados","✓"],["Listos para leer",ready.length,"Archivos disponibles","◉"],["Por descubrir",list.length-mine.length,"Requieren acceso","✧"]]);stats.classList.add("nh-learning-stats");root.append(stats);
 const controls=el("div","nh-library-controls"),search=el("input"),filter=el("select"),results=el("div");
 search.type="search";search.placeholder="Buscar por título o autor";search.setAttribute("aria-label","Buscar libros");
 filter.setAttribute("aria-label","Filtrar colección");
 for(const [value,label] of [["all","Todos los libros"],["mine","Mi biblioteca"],["discover","Por descubrir"]]){const opt=el("option","",label);opt.value=value;filter.append(opt)}
 const collection=new URLSearchParams(location.search).get("coleccion");
 if(collection==="mine"||collection==="discover")filter.value=collection;
 controls.append(search,filter);root.append(controls);
 const normalize=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 function renderBook(b){
  const own=hasBook(ctx,store,b),article=el("article","media-card glass nh-library-card"),cover=el("div","nh-library-cover"),copy=el("div","media-copy");
  const typography=el("div","nh-library-cover-title");typography.append(el("span","","ACADEMIA NICTÉ HA"),el("strong","",b.title),el("small","",b.author||"Guadalupe Gómez Pezuela"));cover.append(typography);
  if(b.cover_url){try{const u=new URL(b.cover_url,location.origin);if(u.origin===location.origin||u.origin===new URL(API_URL).origin&&u.pathname.startsWith("/storage/v1/object/public/")){const img=el("img");img.alt="Portada de "+b.title;img.loading="lazy";img.onerror=()=>img.remove();img.src=u.href;cover.append(img)}}catch{}}
  copy.append(el("span","kicker",b.author||"Guadalupe Gómez Pezuela"),el("strong","",b.title),el("p","",b.description||""));
  const line=el("div","nh-library-actions");
  if(own&&originalBooks.has(b.id)){line.append(pill("Libro digital","active"));const read=el("button","btn primary","Leer libro");read.type="button";read.onclick=()=>openOriginalBook(b);line.append(read)}
  else if(own&&b.media_path){line.append(pill("Listo para leer","active"));const open=el("button","btn primary","Leer libro ↗");open.type="button";open.onclick=async()=>{open.disabled=true;const tab=window.open("about:blank","_blank");if(tab)tab.opener=null;try{const url=await secureMedia(b.media_path);if(tab)tab.location.href=url;else location.assign(url)}catch(e){if(tab)tab.close();note(e.message,"error")}finally{open.disabled=false}};line.append(open)}
  else if(own)line.append(pill("Asignado · archivo pendiente","active"));
  else line.append(pill("Requiere acceso","locked"),externalConsult("Consultar cómo adquirir ↗"));
  copy.append(line);article.append(cover,copy);return article;
 }
 function paint(){
  const q=normalize(search.value),selected=filter.value;
  const visible=list.filter(b=>normalize(b.title+" "+(b.author||"")).includes(q));
  const library=[...visible.filter(b=>ready.includes(b)),...visible.filter(b=>mine.includes(b)&&!ready.includes(b))];
  const discovery=visible.filter(b=>!mine.includes(b));
  results.replaceChildren();
  function shelf(heading,items,placeholder,hint){
   const section=el("section","panel glass");
   section.append(el("h2","",heading));
   if(items.length){const grid=el("div","nh-library-grid");for(const b of items)grid.append(renderBook(b));section.append(grid);}
   else section.append(el("p","",q?"No encontramos libros con esa búsqueda.":placeholder));
   if(hint&&!q&&!items.length){
    const discover=el("button","btn",hint);discover.type="button";discover.onclick=()=>{filter.value="discover";paint();results.querySelector("h2")?.focus();};
    section.append(discover);
   }
   section.querySelector("h2").tabIndex=-1;
   results.append(section);
  }
  if(selected!=="discover")shelf("Mis libros",library,"Aún no tienes libros asignados.",selected==="mine"&&discovery.length?"Explorar la colección":"");
  if(selected!=="mine")shelf("Por descubrir",discovery,"No hay otros títulos publicados por ahora.");
 }
 results.style.display="grid";results.style.gap="16px";
 search.addEventListener("input",paint);filter.addEventListener("change",paint);paint();root.append(results);
}
async function community(){
 title("Comunidad IXCHEL","Un lugar para conversar y compartir lo que estás aprendiendo.");
 if(!ctx.isAdmin&&!hasCommunity(ctx,store)){
  const intro=el("article","panel glass"),benefits=el("ul");
  for(const benefit of ["Leer publicaciones y reflexiones de la comunidad.","Participar en conversaciones con otras integrantes.","Compartir lo que vas descubriendo en tu proceso."])benefits.append(el("li","",benefit));
  intro.append(el("h2","","Qué encontrarás en IXCHEL"),benefits,el("p","","La membresía se gestiona por separado de tus cursos."),
   externalConsult("Consultar la membresía de IXCHEL ↗"));
  root.append(intro);return;
 }
 if(ctx.isAdmin){
  const panel=el("div","panel glass"),form=el("form","form-panel");
  form.append(el("h3","","Nueva publicación"));
  const titleField=label("Título","title"),bodyField=label("Comparte un mensaje","body",true);
  form.append(titleField,bodyField);
  const submit=el("button","btn primary","Publicar en comunidad");
  form.append(submit);
  form.addEventListener("submit",async e=>{
   e.preventDefault();submit.disabled=true;
   try{
    const d=new FormData(form);
    await add("ggp_academy_community_posts",{author_id:ctx.user.id,title:String(d.get("title")).trim(),body:String(d.get("body")).trim(),is_published:true});
    form.reset();note("Publicación creada.","success");await communityList();
   }catch(err){note(err.message,"error")}finally{submit.disabled=false}
  });
  panel.append(form);root.append(panel);
 }
 const wall=el("div");wall.id="communityWall";root.append(wall);
 await communityList();
}
function label(text,name,multiline=false){
 const holder=el("label","",text);
 const input=el(multiline?"textarea":"input");input.name=name;input.required=true;
 if(multiline)input.maxLength=5000;else input.maxLength=160;
 holder.append(input);return holder;
}
async function communityList(){
 const wall=document.getElementById("communityWall");if(!wall)return;
 wall.replaceChildren();
 try{
  const posts=await get("ggp_academy_community_posts","id,title,body,author_id,created_at,is_published",
   {is_published:"eq.true",order:"created_at.desc",limit:"30"});
  if(!posts.length){wall.append(empty("Comunidad recién creada","Los mensajes aparecerán aquí cuando Guadalupe publique el primero."));return}
  for(const post of posts){
   const box=el("article","community-post glass");
   box.append(el("div","community-meta","ACADEMIA NICTÉ HA · "+shortDate(post.created_at)),
    el("h3","",post.title),el("p","community-body",post.body));
   const replies=await get("ggp_academy_community_replies","id,body,created_at,author_id",
    {post_id:"eq."+post.id,order:"created_at.asc",limit:"50"});
   for(const reply of replies)box.append(el("div","reply",reply.body));
   const form=el("form","form-grid"),fld=label("Responder a esta publicación","body",true);fld.querySelector("textarea").maxLength=2000;
   const submit=el("button","btn","Enviar respuesta");form.append(fld,submit);
   form.addEventListener("submit",async e=>{
    e.preventDefault();submit.disabled=true;
    try{await add("ggp_academy_community_replies",{post_id:post.id,author_id:ctx.user.id,body:String(new FormData(form).get("body")).trim()});
     note("Respuesta enviada.","success");await communityList();
    }catch(err){note(err.message,"error")}finally{submit.disabled=false}
   });
   box.append(form);wall.append(box);
  }
 }catch(err){wall.append(empty("No fue posible cargar la comunidad",err.message))}
}
function progress(){
 title("Mi progreso","Conoce tus lecciones completadas y sigue tu avance por programa.");
 const mine=ownedCourses();
 if(!mine.length){root.append(empty("Tu avance aparecerá aquí","Cuando tengas una matrícula activa podrás consultar tu progreso en cada curso.",a("Explorar programas →","./cursos.html","btn primary")));return}
 const grid=el("div","report-grid");
 for(const c of mine){
  const faro=c.id===campusFaroId,study=faro?store.faroProgress:null;
  const p=faro?(study?{done:study.completed,all:study.total,pct:study.percent}:null):learnerProgress(c);
  const box=el("div","report-course glass"),head=el("div","section-title");
  if(!p){
   head.append(el("h3","",c.title));box.append(head,el("p","","Avance no disponible por ahora."),a("Abrir curso →",homeCourseOverview(c),"btn small"));grid.append(box);continue;
  }
  head.append(el("h3","",c.title),pill(p.pct+"%","active"));box.append(head);
  box.append(el("p","",p.done+" de "+p.all+(faro?" actividades terminadas":" lecciones completadas")));
  if(study?.next)box.append(el("p","",study.next.title));
  const track=el("div","progress-track"),fill=el("div","progress-fill");fill.style.width=p.pct+"%";track.append(fill);box.append(track);
  box.append(a(faro?(study.next?"Ir a mi actividad →":"Ver el cierre →"):"Seguir aprendiendo →",
   faro?(study.next?homeDraftLink(c,study):homeCourseOverview(c)+"#faro-cierre"):"./leccion.html?course="+encodeURIComponent(c.id),"btn small"));
  grid.append(box);
 }
 root.append(grid);
}
async function lesson(){
 const id=new URLSearchParams(location.search).get("course");
 if(id==="d65ab407-60dd-48ec-a372-8f953a7a5181"&&new URLSearchParams(location.search).get("legacy")!=="1"){location.replace("./faro-preview.html");return;}
 const c=store.courses.find(x=>x.id===id);
 if(!c||!ctx.isAdmin&&!enrolled(ctx,store,c)){
  title("No tienes acceso a este curso","Solicita una matrícula válida para consultar sus lecciones.");
  root.append(empty("Curso protegido","Puedes revisar tus programas asignados desde Mis cursos.",a("Mis cursos →","./mi-curso.html","btn")));return;
 }
 title(c.title,c.summary,a("Revisar mi libro →","./cuaderno.html","btn"));
 const d=await courseDetail(c.id);
 if(!d.lessons.length){root.append(empty("Curso en preparación","Todavía no hay lecciones para consultar."));return}
 const qs=new URLSearchParams(location.search),lessonId=qs.get("lesson");
 const current=d.lessons.find(l=>l.id===lessonId)||d.lessons[0];
 const isMujerManual=c.slug==="la-mujer-del-faro"&&String(current.content||"").startsWith("MANUAL DE ACTIVIDADES");
 const currentModule=d.modules.find(m=>m.id===current.module_id);
 const currentIndex=d.lessons.findIndex(l=>l.id===current.id);
 const isMujerFinal=c.slug==="la-mujer-del-faro"&&currentIndex===d.lessons.length-1;
 const canUseWorkbook=!ctx.isAdmin||enrolled(ctx,store,c);
 let workbookEntries=[];
 if(canUseWorkbook){
  try{workbookEntries=await get("ggp_academy_workbook_entries","id,lesson_id,response,status,updated_at",{course_id:"eq."+c.id,student_id:"eq."+ctx.user.id,limit:"1000"})}
  catch(e){note("No fue posible consultar el seguimiento: "+e.message,"error")}
 }
 const entryFor=lessonId=>workbookEntries.find(x=>x.lesson_id===lessonId);
 const certificatePanel=el("section","mujer-certificate-panel");
 function renderCertificatePanel(){
  if(c.slug!=="la-mujer-del-faro"||!canUseWorkbook)return;
  certificatePanel.replaceChildren();
  const completed=d.lessons.filter(l=>entryFor(l.id)?.status==="completed").length;
  const finalEntry=entryFor(d.lessons[d.lessons.length-1].id);
  const hasFinalReflection=Boolean(finalEntry?.response?.trim().length>=100);
  const eligible=completed===d.lessons.length&&hasFinalReflection;
  certificatePanel.append(el("span","kicker","CIERRE DEL PROGRAMA"),el("h3","","Mi constancia de participación"),el("p","",eligible?"Completaste las cuatro sesiones y tu reflexión final. Puedes imprimir tu constancia de participación.":"Disponible al terminar las 15 actividades y escribir una reflexión final de al menos 100 caracteres en la última actividad."));
  certificatePanel.append(el("p","mujer-certificate-count",completed+" de "+d.lessons.length+" actividades terminadas"+(hasFinalReflection?" · Reflexión final registrada":" · Reflexión final pendiente")));
  const print=el("button","btn primary",eligible?"Descargar o imprimir constancia":"Constancia pendiente");print.type="button";print.disabled=!eligible;
  print.addEventListener("click",()=>{
   const page=el("div","mujer-print-certificate"),inner=el("div","mujer-print-inner");
   const date=new Intl.DateTimeFormat("es-MX",{day:"numeric",month:"long",year:"numeric"}).format(new Date());
   inner.append(el("span","mujer-print-label","ACADEMIA NICTÉ HA"),el("h1","","Constancia de participación"),el("p","","Se hace constar que"),el("h2","",ctx.name||ctx.user.email),el("p","","participó y completó las cuatro sesiones y las actividades de reflexión del taller"),el("h3","","La Mujer del Faro"),el("p","","Facilitado por Guadalupe Gómez Pezuela"),el("span","mujer-print-date","Fecha de emisión: "+date),el("small","","Documento de participación emitido por Academia Nicté Ha. No equivale a certificación profesional ni acredita competencias reguladas."));
   page.append(inner);document.body.append(page);document.body.classList.add("printing-mujer-certificate");
   const cleanup=()=>{document.body.classList.remove("printing-mujer-certificate");page.remove()};
   window.addEventListener("afterprint",cleanup,{once:true});window.print();
  });
  certificatePanel.append(print);
 }
 const tracking=el("section","academic-tracking glass");
 function paintTracking(){
  if(!canUseWorkbook)return;
  tracking.replaceChildren();
  const completeCount=d.lessons.filter(l=>entryFor(l.id)?.status==="completed").length;
  const draftCount=d.lessons.filter(l=>entryFor(l.id)?.status==="draft").length;
  const pendingCount=d.lessons.length-completeCount-draftCount;
  const heading=el("div","academic-tracking-head");
  heading.append(el("div","", ""),el("p","","Tus actividades se guardan de forma privada. Este avance corresponde al cuaderno, no a la reproducción de videos."));
  heading.firstChild.append(el("span","kicker","SEGUIMIENTO ACADÉMICO"),el("h2","","Mi avance en el programa"));
  const metrics=el("div","academic-tracking-metrics");
  for(const [value,label] of [[completeCount,"Terminadas"],[draftCount,"En borrador"],[pendingCount,"Pendientes"]]){
   const metric=el("div","academic-tracking-metric");metric.append(el("strong","",value),el("span","",label));metrics.append(metric);
  }
  const modules=el("div","academic-tracking-modules");
  for(const m of d.modules){
   const lessons=d.lessons.filter(l=>l.module_id===m.id);
   if(!lessons.length)continue;
   const doneCount=lessons.filter(l=>entryFor(l.id)?.status==="completed").length;
   const wrap=el("div","academic-tracking-module"),top=el("div","academic-tracking-module-title");
   top.append(el("strong","",m.title),el("span","",doneCount+" de "+lessons.length+" terminadas"));
   const bar=el("div","progress-track"),fill=el("div","progress-fill");fill.style.width=Math.round(doneCount/lessons.length*100)+"%";bar.append(fill);
   const next=lessons.find(l=>entryFor(l.id)?.status!=="completed");
   wrap.append(top,bar);
   if(next)wrap.append(a("Continuar actividad →","./leccion.html?course="+encodeURIComponent(c.id)+"&lesson="+encodeURIComponent(next.id),"academic-tracking-link"));
   modules.append(wrap);
  }
  tracking.append(heading,metrics,modules);
 }
 if(canUseWorkbook){paintTracking();root.append(tracking)}
 const columns=el("div","lesson-layout"),sidebar=el("aside","lesson-outline glass"),content=el("section","lesson-content glass");
 sidebar.append(el("h3","","Contenido del programa"));
 for(const [moduleIndex,m] of d.modules.entries()){
  sidebar.append(el("div","kicker",c.slug==="la-mujer-del-faro"?"SESIÓN "+(moduleIndex+1)+" · "+m.title:m.title));
  for(const l of d.lessons.filter(l=>l.module_id===m.id)){
   const entry=entryFor(l.id);
   const mark=entry?.status==="completed"?" ✓":entry?.status==="draft"?" · Borrador":"";
   const b=el("button",(l.id===current.id?"active":""),l.title+mark);
   b.addEventListener("click",()=>{location.href="./leccion.html?course="+encodeURIComponent(c.id)+"&lesson="+encodeURIComponent(l.id)});
   sidebar.append(b);
  }
 }
 if(c.slug==="la-mujer-del-faro"){
  const moduleIndex=d.modules.findIndex(m=>m.id===current.module_id);
  const intro=el("div","mujer-session-intro");
  intro.append(el("span","kicker","LA MUJER DEL FARO · SESIÓN "+(moduleIndex+1)+" DE "+d.modules.length),el("h3","",currentModule?.title||"Mi proceso personal"),el("p","","Un espacio para escucharte, reflexionar y avanzar a tu propio ritmo."));
  const meter=el("div","mujer-session-meter"),track=el("div","progress-track"),fill=el("div","progress-fill");
  const sessionLessons=d.lessons.filter(l=>l.module_id===current.module_id);
  fill.style.width=(sessionLessons.length?Math.round(sessionLessons.filter(l=>entryFor(l.id)?.status==="completed").length/sessionLessons.length*100):0)+"%";
  track.append(fill);meter.append(el("span","",sessionLessons.filter(l=>entryFor(l.id)?.status==="completed").length+" de "+sessionLessons.length+" actividades terminadas"),track);intro.append(meter);
  content.append(intro);
 }
 content.append(el("span","kicker","ACTIVIDAD "+(currentIndex+1)+" DE "+d.lessons.length),el("h2","",current.title));
 content.append(isMujerManual?renderManualLesson(current.content,manualActivityPrompts(current.content).length>0):el("p","lesson-body",current.content||"Contenido en preparación."));
 if(isMujerManual)content.append(el("div","mujer-media-pending","Los videos y audios de esta sesión se incorporarán cuando estén listos. Puedes comenzar ahora con la lectura y las actividades del manual."));
 if(current.media_path){
  const open=el("button","btn","Abrir material privado ↗");
  open.addEventListener("click",async()=>{
   open.disabled=true;try{
    const url=await secureMedia(current.media_path);
    const link=a("","");link.href=url;link.rel="noopener noreferrer";link.target="_blank";
    document.body.append(link);link.click();link.remove();
   }catch(e){note(e.message,"error")}finally{open.disabled=false}
  });
  content.append(open);
 }
 const done=store.progress.some(p=>p.lesson_id===current.id&&p.student_id===ctx.user.id);
 if(canUseWorkbook){
  const workbook=el("section","workbook-panel"),header=el("div","workbook-heading"),field=el("textarea","workbook-answer"),status=el("p","workbook-status","Cargando tu cuaderno privado…"),controls=el("div","workbook-actions");
  header.append(el("span","kicker",c.slug==="la-mujer-del-faro"?"CUADERNO DIGITAL · LA MUJER DEL FARO":"CUADERNO DIGITAL DE LEGADO"),el("h3","","Mi reflexión y actividad"),el("p","","Escribe aquí tus respuestas o ideas. Solo tú puedes consultar este cuaderno; guárdalo para retomarlo cuando quieras."));
  const practical=lessonSection(current.content,"ACTIVIDAD PRÁCTICA"),reflection=lessonSection(current.content,"PARA REFLEXIONAR"),result=lessonSection(current.content,"RESULTADO QUE CONSERVARÁS");
  const manualPrompts=c.slug==="la-mujer-del-faro"?manualActivityPrompts(current.content):[];
  const interactivePrompts=isMujerFinal?MUJER_FINAL_QUESTIONS:isMujerManual?manualPrompts:[];
  const answerInputs=[];
  let legacyField=null;
  if(interactivePrompts.length){
   const guide=el("div","mujer-interactive-questions");
   guide.append(el("h4","","Responde a tu ritmo"),el("p","","Cada pregunta tiene su espacio. Puedes guardar un borrador y regresar más adelante."));
   for(const [index,prompt] of interactivePrompts.entries()){
    const item=el("div","mujer-question-card"),label=el("label","","Pregunta "+(index+1)+" · "+prompt),input=el("textarea","mujer-question-answer");
    input.rows=4;input.maxLength=18000;input.placeholder="Escribe tu respuesta personal…";input.disabled=true;
    label.htmlFor="mujer-answer-"+index;input.id="mujer-answer-"+index;
    item.append(label,input);guide.append(item);answerInputs.push(input);
   }
   legacyField=el("textarea","mujer-legacy-answer");legacyField.rows=5;legacyField.disabled=true;
   const legacyBox=el("div","mujer-legacy-box");legacyBox.append(el("h5","","Mis respuestas anteriores"),el("p","","Conservamos aquí cualquier texto que hubieras guardado antes de esta actualización."),legacyField);
   legacyBox.hidden=true;guide.append(legacyBox);
   legacyField.dataset.container="legacy";
   header.append(guide);
  }else if(practical||reflection||result||manualPrompts.length||isMujerFinal){
   const guide=el("div","workbook-guide");guide.append(el("h4","","Guía para desarrollar esta actividad"));
   if(isMujerFinal){
    guide.append(el("p","workbook-guide-note","Evaluación final de reflexión personal, sin calificación numérica."));
    for(const [index,prompt] of MUJER_FINAL_QUESTIONS.entries()){
     const item=el("div","workbook-guide-item");item.append(el("strong","","Reflexión "+(index+1)),el("p","",prompt));guide.append(item);
    }
   }else if(manualPrompts.length){
    for(const [index,prompt] of manualPrompts.entries()){
     const item=el("div","workbook-guide-item");item.append(el("strong","","Pregunta "+(index+1)),el("p","",prompt));guide.append(item);
    }
   }else{
    for(const [heading,copy] of [["1. Actividad",practical],["2. Reflexiona",reflection],["3. Resultado esperado",result]]){
     if(copy){const item=el("div","workbook-guide-item");item.append(el("strong","",heading),el("p","",copy));guide.append(item)}
    }
    if(c.slug==="la-mujer-del-faro")guide.append(el("p","workbook-guide-note","Guía orientativa pendiente de validación con el manual definitivo del programa."));
   }
   const template=el("button","btn","Preparar respuestas en mi cuaderno");template.type="button";template.disabled=true;
   template.addEventListener("click",()=>{
    if(field.value.trim()){note("Tu cuaderno ya contiene texto. Para proteger tus respuestas, la plantilla solo se inserta cuando está vacío.","info");return}
    const sections=isMujerFinal?MUJER_FINAL_QUESTIONS.map((prompt,index)=>["REFLEXIÓN "+(index+1),prompt]):manualPrompts.length?manualPrompts.map((prompt,index)=>["PREGUNTA "+(index+1),prompt]):[["ACTIVIDAD",practical],["REFLEXIÓN",reflection],["RESULTADO",result]].filter(x=>x[1]);
    field.value=sections.map(([heading,prompt])=>heading+"\n"+prompt+"\n\nMi respuesta:\n").join("\n\n");
    field.dispatchEvent(new Event("input",{bubbles:true}));field.focus();
   });
   guide.append(template);
   header.append(guide);
  }
  field.placeholder="¿Qué descubriste en esta lección? ¿Qué deseas escribir o conservar?";
  field.rows=9;field.maxLength=20000;field.disabled=true;
  if(interactivePrompts.length)field.hidden=true;
  const save=el("button","btn","Guardar borrador"),complete=el("button","btn primary",interactivePrompts.length?"Guardar y continuar":"Guardar actividad terminada");
  save.type="button";complete.type="button";save.disabled=true;complete.disabled=true;
  let entry=null,loaded=false,dirty=false;
  const onEdit=()=>{dirty=true;status.textContent="Cambios sin guardar · Recuerda guardar antes de salir."};
  field.addEventListener("input",onEdit);
  for(const input of answerInputs)input.addEventListener("input",onEdit);
  if(legacyField)legacyField.addEventListener("input",onEdit);
  const buttonsDisabled=value=>{save.disabled=value;complete.disabled=value;field.disabled=value;for(const input of answerInputs)input.disabled=value;if(legacyField)legacyField.disabled=value};
  async function saveWorkbook(nextStatus){
   if(!loaded)return false;
   const response=interactivePrompts.length?JSON.stringify({type:"mujer_respuestas_v1",answers:answerInputs.map(input=>input.value),legacy:legacyField?.value||""}):field.value;
   if(response.length>20000){note("Las respuestas superan el límite de 20,000 caracteres. Resume parte del contenido antes de guardar.","error");return false}
   if(nextStatus==="completed"&&interactivePrompts.length&&!answerInputs.some(input=>input.value.trim())&&!legacyField?.value.trim()){
    note("Escribe al menos una reflexión antes de terminar esta actividad.","info");return false;
   }
   buttonsDisabled(true);status.textContent="Guardando en tu cuaderno privado…";
   try{
    const record={response,status:nextStatus,updated_at:new Date().toISOString()};
    const rows=entry?await patch("ggp_academy_workbook_entries",entry.id,record):await add("ggp_academy_workbook_entries",{...record,course_id:c.id,lesson_id:current.id,student_id:ctx.user.id});
    entry=rows?.[0]||entry;dirty=false;
    if(entry){workbookEntries=workbookEntries.filter(x=>x.lesson_id!==current.id).concat([{...entry,lesson_id:current.id,status:nextStatus}]);paintTracking();renderCertificatePanel()}
    status.textContent=nextStatus==="completed"?"✓ Actividad guardada como terminada":"✓ Borrador guardado. Puedes volver después y continuar.";
    note("Tu cuaderno se guardó correctamente.","success");
    return true;
   }catch(e){status.textContent="No se guardaron los cambios. Inténtalo nuevamente.";note(e.message,"error");return false}
   finally{buttonsDisabled(false)}
  }
  save.addEventListener("click",()=>saveWorkbook("draft"));
  complete.addEventListener("click",async()=>{const saved=await saveWorkbook("completed");if(saved&&interactivePrompts.length&&currentIndex<d.lessons.length-1)location.href=lessonLink(c.id,d.lessons[currentIndex+1].id)});
  controls.append(save,complete);workbook.append(header,field,status,controls);content.append(workbook);
  try{
   entry=entryFor(current.id)||null;field.value=entry?.response||"";loaded=true;
   if(interactivePrompts.length){
    let parsed=null;
    try{const value=JSON.parse(field.value);if(value?.type==="mujer_respuestas_v1"&&Array.isArray(value.answers))parsed=value}catch{ /* contenido previo en texto libre */ }
    if(parsed){for(const [index,input] of answerInputs.entries())input.value=String(parsed.answers[index]||"");legacyField.value=String(parsed.legacy||"")}
    else legacyField.value=field.value;
    legacyField.parentElement.hidden=!legacyField.value.trim();
   }
   const template=workbook.querySelector(".workbook-guide button");if(template)template.disabled=false;
   status.textContent=entry?"Último guardado: "+shortDate(entry.updated_at)+(entry.status==="completed"?" · Actividad terminada":" · Borrador"):"Tu cuaderno está listo. Aún no has guardado una respuesta.";
   buttonsDisabled(false);
  }catch(e){status.textContent="El cuaderno aún no está disponible. Tus respuestas no se guardarán hasta que se habilite.";note(e.message,"error")}
  window.addEventListener("beforeunload",event=>{if(dirty){event.preventDefault();event.returnValue=""}});
  if(!ctx.isAdmin){
  const finish=el("button",done?"btn":"btn primary",done?"✓ Lección completada":"Marcar como completada");
  finish.disabled=done;finish.style.marginTop="22px";
  finish.addEventListener("click",async()=>{
   finish.disabled=true;
   try{
    await add("ggp_academy_progress",{course_id:c.id,lesson_id:current.id,student_id:ctx.user.id});
    note("Lección completada.","success");finish.textContent="✓ Lección completada";finish.className="btn";
   }catch(e){note(e.message,"error");finish.disabled=false}
  });
  content.append(finish);
  }
 }
 columns.append(sidebar,content);root.append(columns);
 if(c.slug==="la-mujer-del-faro"){
  const navigation=el("nav","mujer-lesson-navigation");navigation.setAttribute("aria-label","Navegación entre actividades");
  if(currentIndex>0)navigation.append(a("← Actividad anterior",lessonLink(c.id,d.lessons[currentIndex-1].id),"btn"));
  if(currentIndex<d.lessons.length-1)navigation.append(a("Siguiente actividad →",lessonLink(c.id,d.lessons[currentIndex+1].id),"btn primary"));
  content.append(navigation);
  if(canUseWorkbook){renderCertificatePanel();content.append(certificatePanel)}
 }
}
function profile(){
 title("Mi perfil","Gestiona tu información y la seguridad de tu cuenta.");
 const box=el("section","panel glass");
 box.append(el("span","kicker","CUENTA DE ALUMNO"),el("h2","",ctx.name),
   el("p","",ctx.user.email),pill(ctx.isAdmin?"Administrador académico":"Alumno","active"));
 const more=el("div","list-rows");more.style.marginTop="23px";
 const form=el("form","form-grid"),password=el("input");
 password.type="password";password.name="password";password.minLength=10;password.required=true;password.autocomplete="new-password";
 const wrapper=el("label","","Nueva contraseña (mínimo 10 caracteres)");wrapper.append(password);
 const submit=el("button","btn primary","Actualizar contraseña");
 form.append(wrapper,submit);
 form.addEventListener("submit",async e=>{
  e.preventDefault();submit.disabled=true;
  try{
   await updatePassword(password.value);
   password.value="";note("Tu contraseña se actualizó correctamente.","success");
  }catch(error){note(error.message,"error")}finally{submit.disabled=false}
 });
 const logout=el("button","btn","Cerrar sesión");
 logout.addEventListener("click",async()=>{await logOut();location.replace("./")});
 more.append(form,logout);box.append(more);
 root.append(box);
 const info=el("section","notice","Tus datos académicos son independientes de ETERNI. Un registro nuevo no da acceso automático a cursos, libros ni comunidad.");
 root.append(info);
}

async function uploadBook(book,file){
 if(!ctx.isAdmin)throw Error("Solo un administrador puede subir libros.");
 if(!file||file.type!=="application/pdf")throw Error("Selecciona un archivo PDF válido.");
 if(file.size>80*1024*1024)throw Error("El PDF supera el tamaño máximo permitido de 80 MB.");
 const filename=crypto.randomUUID()+".pdf",path=book.id+"/"+book.id+"/"+filename;
 const encoded=path.split("/").map(encodeURIComponent).join("/");
 const res=await fetch(API_URL+"/storage/v1/object/ggp-academy-private/"+encoded,{
  method:"POST",headers:{apikey:PUBLISHABLE_KEY,Authorization:"Bearer "+await accessToken(),
   "Content-Type":"application/pdf","x-upsert":"false"},body:file,cache:"no-store"
 });
 const response=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(response.message||response.error||"No se pudo almacenar el libro.");
 await patch("ggp_academy_books",book.id,{media_path:path});
}

async function admin(){
 if(!ctx.isAdmin){location.replace("./inicio.html");return}
 title("Administración de academia","Gestiona la formación, los alumnos, los libros y tu comunidad.");
 const access=el("div","split"),c=el("section","panel glass"),d=el("section","panel glass");
 c.append(el("span","kicker","EDITOR ACADÉMICO"),el("h2","","Cursos y matrículas"),
  el("p","","Crea cursos, organiza módulos y lecciones, sube materiales privados y asigna alumnos."),
  a("Abrir editor de cursos →","./aula.html","btn primary"));
 d.append(el("span","kicker","CONTENIDO Y COMUNIDAD"),el("h2","","Libros y publicaciones"),
  el("p","","Agrega libros a tu catálogo y comparte mensajes con tu comunidad desde este panel."));
 access.append(c,d);root.append(access);root.append(visualManager());
 const legacyNotice=el("section","panel glass");
 legacyNotice.append(el("span","kicker","INTEGRACIÓN DE CONTENIDO ORIGINAL"),el("h2","","Colecciones históricas de Guadalupe"),el("p","","Legado, La Mujer del Faro, libros, audiolibros e IXCHEL siguen registrados en el proyecto académico original. Esta administración todavía usa el catálogo nuevo; no vuelvas a crear estos materiales para evitar duplicados. La conexión segura y la verificación de permisos están pendientes."));
 root.append(legacyNotice);
 const books=el("section","panel glass"),form=el("form","form-grid");
 form.append(el("h3","","Añadir libro al catálogo"));
 form.append(label("Título","title"),label("Descripción","description",true));
 const author=label("Autor","author");author.querySelector("input").value="Guadalupe Gómez Pezuela";form.append(author);
 const save=el("button","btn primary","Crear libro como borrador");
 form.append(save);
 form.addEventListener("submit",async e=>{
  e.preventDefault();save.disabled=true;
  try{const d=new FormData(form);await add("ggp_academy_books",{
   title:String(d.get("title")).trim(),description:String(d.get("description")).trim(),author:String(d.get("author")).trim(),status:"draft"
  });form.reset();note("Libro creado como borrador. Podrás agregar el archivo antes de publicarlo.","success")}
  catch(err){note(err.message,"error")}finally{save.disabled=false}
 });
 books.append(form);
 const help=el("p","muted","La publicación de archivos y la entrega de libros requiere autorización. Los libros en borrador no aparecen a los alumnos.");
 books.append(help);
 for(const book of store.books){
  const line=el("div","list-row"),description=el("div");
  description.append(el("strong","",book.title),el("small","",book.status==="published"?" · Publicado":" · Borrador"));
  line.append(description);
  const actions=el("div","hero-actions");
  const input=el("input");input.type="file";input.accept=".pdf,application/pdf";input.style.maxWidth="170px";
  const upload=el("button","btn small","Subir PDF");
  upload.addEventListener("click",async()=>{
   upload.disabled=true;
   try{await uploadBook(book,input.files?.[0]);note("Libro guardado en espacio privado.","success");await refresh()}
   catch(e){note(e.message,"error")}finally{upload.disabled=false}
  });
  actions.append(input,upload);
  const publish=el("button","btn small",book.status==="published"?"Ocultar libro":"Publicar libro");
  publish.addEventListener("click",async()=>{
   if(book.status!=="published"&&!book.media_path){note("Antes de publicar agrega su archivo PDF.","error");return}
   publish.disabled=true;
   try{await patch("ggp_academy_books",book.id,{status:book.status==="published"?"draft":"published"});await refresh();note("Estado del libro actualizado.","success")}
   catch(e){note(e.message,"error")}finally{publish.disabled=false}
  });
  actions.append(publish);line.append(actions);books.append(line);
 }
 root.append(books);
 const students=await get("ggp_academy_students","user_id,display_name,email",{order:"created_at.desc",limit:"200"});
 if(students.length){
  const rights=el("section","panel glass"),options=el("form","form-grid");
  rights.append(el("h3","","Asignar accesos"));
  const person=el("select");person.name="student";
  for(const st of students){const opt=el("option","",st.display_name+" · "+st.email);opt.value=st.user_id;person.append(opt)}
  const who=el("label","","Alumno");who.append(person);options.append(who);
  if(store.books.length){
   const bookSelect=el("select");bookSelect.name="book";
   for(const b of store.books){const opt=el("option","",b.title);opt.value=b.id;bookSelect.append(opt)}
   const bookLabel=el("label","","Libro");bookLabel.append(bookSelect);options.append(bookLabel);
   const grant=el("button","btn","Asignar libro");
   grant.type="submit";grant.dataset.type="book";options.append(grant);
  }
  const community=el("button","btn primary","Activar comunidad para alumno");community.type="button";
  community.addEventListener("click",async()=>{
   community.disabled=true;
   try{
    const student=person.value;
    const old=store.memberships.find(m=>m.user_id===student);
    if(old)await patch("ggp_academy_community_members",old.id,{status:"active"});
    else await add("ggp_academy_community_members",{user_id:student,status:"active"});
    note("Membresía de comunidad activada.","success");await refresh();
   }catch(e){note(e.message,"error")}finally{community.disabled=false}
  });
  options.addEventListener("submit",async e=>{
   e.preventDefault();const btn=e.submitter;btn.disabled=true;
   try{
    const d=new FormData(options);
    const existing=store.bookGrants.find(g=>g.book_id===String(d.get("book"))&&g.student_id===String(d.get("student")));
    if(existing){note("Ese alumno ya tiene el libro asignado.","error");return}
    await add("ggp_academy_book_grants",{book_id:String(d.get("book")),student_id:String(d.get("student"))});
    note("Acceso al libro asignado.","success");await refresh();
   }catch(e){note(e.message,"error")}finally{btn.disabled=false}
  });
  options.append(community);rights.append(options);root.append(rights);
 }
 const communityBox=el("section","panel glass");
 communityBox.append(el("h3","","Comunidad"));
 communityBox.append(a("Crear publicaciones y responder →","./comunidad.html","btn"));
 root.append(communityBox);
}
async function refresh(){store=await loadData(ctx);root.replaceChildren();const warning=el("p","message");warning.id="notice";warning.setAttribute("role","status");root.append(warning);await admin();}

async function start(){
 try{
  await captureLink();
  if(!hasSession()){location.replace("./");return}
  ctx=await identity();
  store=page==="inicio"?{courses:[],enrollments:[]}:await loadData(ctx);
  if(page==="administracion"&&!ctx.isAdmin){location.replace("./inicio.html");return}
  if(page==="progreso"){
   const [faroProgress]=await Promise.all([ownedCourses().some(c=>c.id===campusFaroId)?loadCampusFaroStudy():null,loadLessonCounts()]);
   store.faroProgress=faroProgress;
  }
  if(page==="mi-curso")await loadStudyResume();
  if(ctx.isAdmin){
   document.getElementById("staffSection").hidden=false;document.getElementById("staffNav").hidden=false;
   document.querySelectorAll("[data-admin-only]").forEach(link=>{link.hidden=false});
  }
  root.replaceChildren();
  const warning=el("p","message");warning.id="notice";warning.setAttribute("role","status");root.append(warning);
  const handlers={"inicio":home,"cursos":courses,"mi-curso":myCourses,"cuaderno":workbookReview,"libros":books,
   "comunidad":community,"progreso":progress,"perfil":profile,"administracion":admin,"leccion":lesson};
  await (handlers[page]||home)();
  installPortalChrome({name:ctx.name,page});
  document.getElementById("loading").hidden=true;document.getElementById("privatePortal").hidden=false;
  const exit=document.getElementById("logoutSide");
  if(exit)exit.addEventListener("click",async()=>{await logOut();location.replace("./")});
 }catch(err){
  document.getElementById("loading").textContent="No se pudo abrir la academia: "+err.message+". Regresa al acceso para iniciar sesión.";
  const go=a("Volver al acceso","./","btn");go.style.marginLeft="15px";document.getElementById("loading").append(go);
 }
}
start();
