import { FARO_FINAL_PROMPTS, faroCertificateRequirements } from "./faro-certificate-v2.js";
import { renderFaroWorkbook } from "./faro-workbook-preview.js";
import {applyWelcomeImage,applyCatalogCover,visualManager} from "./portal-visual.js";
import {
 make as el, note, shortDate, accessToken, hasSession, captureLink, identity, logOut,
 get,add,patch,updatePassword,data as loadData,enrolled,hasBook,hasCommunity,courseDetail,secureMedia,uploadLegadoPhoto,signedLegadoPhoto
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
function lessonLink(courseId,lessonId){return "./leccion.html?course="+encodeURIComponent(courseId)+(lessonId?"&lesson="+encodeURIComponent(lessonId):"")+(new URLSearchParams(location.search).get("faro_preview")==="1"?"&faro_preview=1":"")}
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
 if(own){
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
 if(own){
  const bar=el("div","progress-track"),inner=el("div","progress-fill");inner.style.width=learnerProgress(c).pct+"%";bar.append(inner);body.append(bar);
 }
 box.append(art,body);return box;
}
function mediaGrid(items){const grid=el("div","media-row");for(const c of items)grid.append(card(c,enrolled(ctx,store,c)));return grid}
async function loadLessonCounts(){
 const mine=ownedCourses().slice(0,50);store.lessonCounts={};
 await Promise.all(mine.map(async c=>{
  try{const detail=await courseDetail(c.id);store.lessonCounts[c.id]=detail.lessons.map(x=>x.id)}
  catch{store.lessonCounts[c.id]=[]}
 }));
}
async function loadStudyResume(){
 store.studyResume={};
 await Promise.all(ownedCourses().slice(0,50).map(async course=>{
  try{
   const [detail,entries]=await Promise.all([
    courseDetail(course.id),
    get("ggp_academy_workbook_entries","lesson_id,status,updated_at",{course_id:"eq."+course.id,student_id:"eq."+ctx.user.id,limit:"1000"})
   ]);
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
 body.append(el("p","",finished?"¡Terminaste todas las actividades de tu cuaderno!":data.next?.title||"Primera lección disponible"));
 const progress=el("div","progress-track"),fill=el("div","progress-fill");fill.style.width=pct+"%";progress.append(fill);
 progress.setAttribute("role","progressbar");progress.setAttribute("aria-label","Avance de "+c.title);progress.setAttribute("aria-valuenow",String(pct));progress.setAttribute("aria-valuemin","0");progress.setAttribute("aria-valuemax","100");
 const details=el("div","nh-learning-details");details.append(el("span","",data.completed+" de "+data.total+" actividades"),el("strong","",pct+"%"));
 body.append(progress,details);
 if(data.drafts)body.append(el("p","resume-detail",data.drafts+" borrador(es) guardado(s)"));
 body.append(a(finished?"Repasar lecciones →":data.drafts?"Continuar mi borrador →":"Continuar programa →",lessonLink(c.id,data.next?.id),"btn primary"));
 return panel;
}
async function home(){
 const mine=ownedCourses(),published=visibleCourses();
 const myLessons=new Set(mine.flatMap(c=>store.lessonCounts?.[c.id]||[]));
 const completed=store.progress.filter(p=>p.student_id===ctx.user.id&&myLessons.has(p.lesson_id)).length;
 const total=mine.reduce((n,c)=>n+(store.lessonCounts?.[c.id]?.length||0),0);
 const pct=total?Math.min(100,Math.round(100*completed/total)):0;
 const feature=el("section","hero-feature glass nh-welcome-hero"),copy=el("div","hero-copy");
 const heading=el("h1","","Comencemos con tu");
 heading.append(el("em","","transformación"));
 copy.append(heading,el("div","nh-welcome-rule"),el("p","","Un espacio para reconectar contigo, expandir tu potencial y construir una vida con sentido, libertad y legado."));
 feature.append(copy);root.append(feature);await applyWelcomeImage(feature);
 const welcomeActions=el("div","nh-welcome-actions");
 welcomeActions.append(a(mine.length?"Continuar donde me quedé →":"Explorar cursos →",mine.length?"./mi-curso.html":"./cursos.html","btn primary"),a("Mi progreso","./progreso.html","btn"));
 root.append(welcomeActions);
 const study=mine.map(c=>store.studyResume?.[c.id]);
 const known=study.every(Boolean),activityTotal=study.reduce((n,d)=>n+(d?.total||0),0),activityDone=study.reduce((n,d)=>n+(d?.completed||0),0);
 const activityPct=activityTotal?Math.round(activityDone*100/activityTotal):0;
 const stats=metrics([
  ["Mis programas",mine.length,"Programas inscritos","▦"],
  ["Actividades completadas",known?activityDone:"—",known?"De "+activityTotal+" actividades":"Avance no disponible","✓"],
  ["Mi progreso",known?activityPct+"%":"—","Avance del cuaderno","◉"],
  ["Programas terminados",known?study.filter(d=>d.total>0&&d.completed===d.total).length:"—","Actividades finalizadas","✧"],
 ]);
 stats.classList.add("nh-learning-stats");root.append(stats);
 if(mine.length){const panels=el("div","resume-grid");for(const c of mine.slice(0,3))panels.append(resumePanel(c));block("Continúa tu aprendizaje",panels,"./mi-curso.html","Ver mis cursos →")}
 else block("Continúa tu aprendizaje",empty("Tu camino comienza aquí","Todavía no tienes cursos asignados. Puedes revisar el catálogo y consultar cómo inscribirte.",a("Explorar catálogo →","./cursos.html","btn primary")));
 const recommended=published.filter(c=>!enrolled(ctx,store,c)).slice(0,3);
 const discovery=el("div","nh-discovery-section");
 discovery.append(el("p","nh-discovery-intro","Experiencias diseñadas para acompañar tu crecimiento. Explora los programas y las colecciones de la academia."));
 if(recommended.length)discovery.append(mediaGrid(recommended));
 discovery.append(originalCollections());
 block("Descubre tu próximo camino",discovery,"./cursos.html","Explorar catálogo →");
 const panels=el("div","split"),b=el("div","panel glass"),community=el("div","panel glass");
 b.append(el("span","kicker","MI BIBLIOTECA"),el("h2","","Historias para acompañar tu proceso"),
  el("p","","Accede a los libros digitales que Guadalupe te haya asignado."),
  a("Ir a mis libros →","./libros.html","btn"));
 community.append(el("span","kicker","MI COMUNIDAD"),el("h2","","Crecer también es compartir"),
  el("p","","Un espacio para reflexionar, conversar y conectar con otros participantes."),
  a("Entrar a la comunidad →","./comunidad.html","btn"));
 panels.append(b,community);root.append(panels);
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
 title("Explora tus próximos cursos","Programas publicados, contenido disponible y acceso según tu matrícula.");
 const featured=[
  {slug:"la-mujer-del-faro",title:"La Mujer del Faro",summary:"Conoce los objetivos y los temas de sus cuatro sesiones.",url:"/academia/programas/la-mujer-del-faro/"},
  {slug:"el-legado-que-trasciende",title:"El Legado que Trasciende",summary:"Explora los seis módulos y las 36 clases del programa curricular.",url:"/academia/programas/el-legado-que-trasciende/"}
 ];
 const links=el("div","split");
 for(const item of featured){
  const info=el("article","panel glass");
  info.append(el("span","kicker","TEMARIO Y OBJETIVOS PÚBLICOS"),el("h2","",item.title),el("p","",item.summary),a("Conocer el programa →",item.url,"btn primary"));
  links.append(info);
 }
 block("Conoce nuestros dos programas",links);
 const list=visibleCourses();
 const active=list.filter(c=>enrolled(ctx,store,c)),locked=list.filter(c=>!enrolled(ctx,store,c));
 block("Disponibles para ti",active.length?mediaGrid(active):
  empty("Sin cursos habilitados","Aquí verás los programas donde tienes matrícula activa.",a("Ir a mis cursos →","./mi-curso.html","btn")));
 block("Otros programas · Requieren inscripción",locked.length?mediaGrid(locked):
  empty("No hay programas adicionales por ahora","Nuevos cursos aparecerán cuando Guadalupe los publique.",externalConsult()));
 if(ctx.isAdmin){
  const draft=store.courses.filter(c=>c.status!=="published");
  block("Borradores de administración",draft.length?mediaGrid(draft):
   empty("No hay borradores","Puedes crear tu primer curso desde Administración."));
 }
}
function myCourses(){
 title("Mis cursos","Toda tu formación disponible, organizada según tu acceso.");
 const mine=ownedCourses();
 block("Programas en los que estás inscrito",mine.length?mediaGrid(mine):
  empty("Sin matrículas todavía","Tu cuenta está lista. Cuando se confirme la inscripción aparecerán aquí tus programas.",a("Ver catálogo →","./cursos.html","btn primary")));
 if(mine.length){const panels=el("div","resume-grid");for(const c of mine)panels.append(resumePanel(c));block("Continuar mis actividades",panels)}
 if(mine.length)root.append(a("Revisar mi libro de legado →","./cuaderno.html","btn"));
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
function externalConsult(){
 const link=a("Consultar información ↗",WHATSAPP,"btn primary");link.target="_blank";link.rel="noopener noreferrer";return link;
}
async function books(){
 title("Mi biblioteca digital","Historias y lecturas para acompañar tu proceso de transformación.");
 const list=store.books.filter(x=>x.status==="published"),mine=list.filter(b=>hasBook(ctx,store,b)),ready=mine.filter(b=>b.media_path);
 const banner=el("section","nh-library-banner glass"),art=el("img");art.src="/images/nicteha-libros-guadalupe.webp";art.alt="Biblioteca Nicté Ha";art.onerror=()=>{art.onerror=null;art.src="/images/guadalupe-hero.webp"};void applyCatalogCover(art,"libros");
 const intro=el("div","nh-library-banner-copy");intro.append(el("span","kicker","TU ESPACIO DE LECTURA"),el("h2","","Cada historia abre un nuevo camino"),el("p","","Descubre las lecturas de Guadalupe y vuelve a tus libros cuando quieras."));banner.append(art,intro);root.append(banner);
 const stats=metrics([["Colección",list.length,"Títulos publicados","▤"],["Mis libros",mine.length,"Accesos autorizados","✓"],["Listos para leer",ready.length,"Archivos disponibles","◉"],["Por descubrir",list.length-mine.length,"Requieren acceso","✧"]]);stats.classList.add("nh-learning-stats");root.append(stats);
 const controls=el("div","nh-library-controls"),search=el("input"),filter=el("select"),results=el("div");
 search.type="search";search.placeholder="Buscar por título o autor";search.setAttribute("aria-label","Buscar libros");
 filter.setAttribute("aria-label","Filtrar colección");
 for(const [value,label] of [["all","Todos los libros"],["mine","Mi biblioteca"],["discover","Por descubrir"]]){const opt=el("option","",label);opt.value=value;filter.append(opt)}
 controls.append(search,filter);root.append(controls);
 const normalize=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 function renderBook(b){
  const own=hasBook(ctx,store,b),article=el("article","media-card glass nh-library-card"),cover=el("div","nh-library-cover"),copy=el("div","media-copy");
  const typography=el("div","nh-library-cover-title");typography.append(el("span","","ACADEMIA NICTÉ HA"),el("strong","",b.title),el("small","",b.author||"Guadalupe Gómez Pezuela"));cover.append(typography);
  if(b.cover_url){try{const u=new URL(b.cover_url,location.origin);if(u.origin===location.origin||u.origin===new URL(API_URL).origin&&u.pathname.startsWith("/storage/v1/object/public/")){const img=el("img");img.alt="Portada de "+b.title;img.loading="lazy";img.onerror=()=>img.remove();img.src=u.href;cover.append(img)}}catch{}}
  copy.append(el("span","kicker",b.author||"Guadalupe Gómez Pezuela"),el("strong","",b.title),el("p","",b.description||""));
  const line=el("div","nh-library-actions");
  if(own&&b.media_path){line.append(pill("Listo para leer","active"));const open=el("button","btn primary","Leer libro ↗");open.type="button";open.onclick=async()=>{open.disabled=true;const tab=window.open("about:blank","_blank");if(tab)tab.opener=null;try{const url=await secureMedia(b.media_path);if(tab)tab.location.href=url;else location.assign(url)}catch(e){if(tab)tab.close();note(e.message,"error")}finally{open.disabled=false}};line.append(open)}
  else if(own)line.append(pill("Asignado · archivo pendiente","active"));
  else line.append(pill("Requiere acceso","locked"),externalConsult());
  copy.append(line);article.append(cover,copy);return article;
 }
 function paint(){
  const q=normalize(search.value),selected=filter.value,visible=list.filter(b=>(selected==="all"||(selected==="mine"?hasBook(ctx,store,b):!hasBook(ctx,store,b)))&&normalize(b.title+" "+(b.author||"")).includes(q));
  results.replaceChildren();
  if(!visible.length){results.append(empty(list.length?"No encontramos libros":"Tu biblioteca está en preparación",list.length?"Prueba otra búsqueda o filtro.":"Los títulos aparecerán cuando Guadalupe los publique."));return}
  const grid=el("div","nh-library-grid");for(const b of visible)grid.append(renderBook(b));results.append(grid);
 }
 search.addEventListener("input",paint);filter.addEventListener("change",paint);paint();block("Explora la colección",results);
}
async function community(){
 title("Mi comunidad","Un lugar para compartir reflexiones y participar en nuevas conversaciones.");
 if(!ctx.isAdmin&&!hasCommunity(ctx,store)){
  block("Espacio para miembros",empty("Aún no tienes acceso a la comunidad","La membresía se gestiona por separado de tus cursos. Consulta la invitación con Guadalupe.",externalConsult()));
  return;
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
  const p=learnerProgress(c),box=el("div","report-course glass"),head=el("div","section-title");
  head.append(el("h3","",c.title),pill(p.pct+"%","active"));box.append(head);
  box.append(el("p","",p.done+" de "+p.all+" lecciones completadas"));
  const track=el("div","progress-track"),fill=el("div","progress-fill");fill.style.width=p.pct+"%";track.append(fill);box.append(track);
  box.append(a("Seguir aprendiendo →","./leccion.html?course="+encodeURIComponent(c.id),"btn small"));
  grid.append(box);
 }
 root.append(grid);
}

// Provisional video-to-activity correspondence. Existing workbook IDs and prompts remain untouched.
const FARO_VIDEO_BY_LESSON=Object.freeze({"f06932ba-834f-46ce-8086-93bec063555f":1,"799e6ef9-320f-42cc-9be2-41f83bf463a5":2,"f2ad28c6-1fa6-4012-a157-c08997ab8ad0":3,"e7ea89f6-5e9b-41af-8b8c-2746b64aead1":4,"9f58c5db-8839-4ca7-be34-21917e80cf5e":5,"87e1b229-4574-4057-a2be-bc6724dba804":6,"5a992a22-32fb-4120-b8ef-2744f3c3fd95":7,"0ea7a21a-c9b6-4f40-bb75-422a13324fee":8,"fdae389a-7fc8-47b3-a9ae-7cb2503f08e9":9,"7dead0f3-770f-43a3-b69f-33e602dec6a5":10,"a5453773-7fe8-45dd-ab5c-721b2366d650":11,"20c30b67-2846-47fc-b74b-2a8357058d87":12});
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

async function lesson(){
 const id=new URLSearchParams(location.search).get("course");
 const c=store.courses.find(x=>x.id===id);
 if(!c||!ctx.isAdmin&&!enrolled(ctx,store,c)){
  title("No tienes acceso a este curso","Solicita una matrícula válida para consultar sus lecciones.");
  root.append(empty("Curso protegido","Puedes revisar tus programas asignados desde Mis cursos.",a("Mis cursos →","./mi-curso.html","btn")));return;
 }
 title(c.title,c.summary,a("Revisar mi libro →","./cuaderno.html","btn"));
 const d=await courseDetail(c.id);
 if(d.faroPreview)root.append(el("p","message","Vista previa del nuevo temario. Las respuestas nuevas se guardan por separado para alumnas matriculadas; no modifican el cuaderno anterior ni las constancias."));
 if(!d.lessons.length){root.append(empty("Curso en preparación","Todavía no hay lecciones para consultar."));return}
 const qs=new URLSearchParams(location.search),lessonId=qs.get("lesson");
 const current=d.lessons.find(l=>l.id===lessonId)||d.lessons[0];
 const isMujerManual=c.slug==="la-mujer-del-faro"&&String(current.content||"").startsWith("MANUAL DE ACTIVIDADES");
 const currentModule=d.modules.find(m=>m.id===current.module_id);
 const currentIndex=d.lessons.findIndex(l=>l.id===current.id);
 const isMujerFinal=c.slug==="la-mujer-del-faro"&&(d.faroPreview?current.id==="64ad5d9d-930d-4f61-b297-dd0670a4eaaa":currentIndex===d.lessons.length-1);
 const canUseWorkbook=!d.faroPreview&&(!ctx.isAdmin||enrolled(ctx,store,c));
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
   b.addEventListener("click",()=>{location.href=lessonLink(c.id,l.id)});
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
 const faroChapter=d.faroPreview?current.faroChapter?.n:null;
 if(faroChapter)content.append(faroVideoPanel(faroChapter,c.id,enrolled(ctx,store,c)));
 if(current.faroChapter){const ch=current.faroChapter,manual=el("section","lesson-body");manual.append(el("h3","","Objetivo de aprendizaje"),el("p","",ch.objective),el("h3","","Manual de aprendizaje"),el("p","",ch.intro),el("h3","","Conceptos fundamentales"));for(const concept of ch.concepts)manual.append(el("p","",concept));manual.append(el("h3","",ch.activity));for(const prompt of ch.prompts)manual.append(el("p","",prompt));manual.append(el("h3","","Compromiso personal"),el("p","",ch.commitment));content.append(manual)}else content.append(isMujerManual?renderManualLesson(current.content,manualActivityPrompts(current.content).length>0):el("p","lesson-body",current.content||"Contenido en preparación."));
 if(isMujerManual&&!faroChapter)content.append(el("div","mujer-media-pending","Los videos y audios de esta sesión se incorporarán cuando estén listos. Puedes comenzar ahora con la lectura y las actividades del manual."));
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
 const faroTracking=d.faroPreview&&enrolled(ctx,store,c)?faroProgressPanel(d,c.id,ctx.user.id):null;
 if(faroTracking)root.append(faroTracking.panel);
 if(d.faroPreview&&current.faroChapter)content.append(renderFaroWorkbook(current.faroChapter,faroTracking?faroWorkbookStorage(current.faroChapter.n,ctx.user.id,faroTracking.refresh):null));
 if(d.faroPreview&&current.id==="64ad5d9d-930d-4f61-b297-dd0670a4eaaa")content.append(renderFaroWorkbook({n:13,title:"Evaluación final",activity:"Mi reflexión de cierre",prompts:FARO_FINAL_PROMPTS},faroTracking?faroWorkbookStorage(13,ctx.user.id,faroTracking.refresh):null));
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

 // Minimal Outline: local SVG geometry, no external assets or icon fonts.
 const navigationIcons={
 "inicio.html":'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z"/>',
 "cursos.html":'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 "mi-curso.html":'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
 "libros.html":'<path d="M12 6c-3-3-6-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2zm0 0v15"/>',
 "comunidad.html":'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v1"/>',
 "progreso.html":'<path d="M4 20V13m6 7V8m6 12V4m4 16H2"/>',
 "perfil.html":'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
 "administracion.html":'<circle cx="12" cy="12" r="3"/><path d="m10 2-.7 3-2 .9-2.7-1.6-2.1 3.6 2.2 2.2v2.8L2.5 15l2.1 3.6 2.7-1.6 2 .9.7 3h4l.7-3 2-.9 2.7 1.6 2.1-3.6-2.2-2.2v-2.8l2.2-2.2-2.1-3.6-2.7 1.6-2-.9L14 2z"/>',
 "cuaderno.html":'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4M3 12h4M3 17h4m9-10h3m-3 4h3"/>',
 logout:'<path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m5-14 5 5-5 5m5-5H9"/>'
 };
 function navigationIcon(key){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 for(const [k,v] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",focusable:"false",class:"nh-nav-icon"}))svg.setAttribute(k,v);
 // Parse only the local, constant icon geometry; build SVG nodes without HTML injection.
 const geometry=navigationIcons[key];
 for(const match of geometry.matchAll(/<(path|rect|circle)\s+([^>]+)\/>/g)){
  const shape=document.createElementNS("http://www.w3.org/2000/svg",match[1]);
  for(const attr of match[2].matchAll(/([a-z]+)="([^"]*)"/g)){
   if(["d","x","y","width","height","rx","cx","cy","r"].includes(attr[1]))shape.setAttribute(attr[1],attr[2]);
  }
  svg.append(shape);
 }
 return svg;
 }
 function installNavigationIcons(){
 document.querySelectorAll(".sidebar .nav-link,.mobile-nav a").forEach(link=>{
 const key=new URL(link.href,location.href).pathname.split("/").pop();
 if(!Object.hasOwn(navigationIcons,key))return;
 const old=link.querySelector(":scope > span[aria-hidden='true']");
 if(old)old.replaceWith(navigationIcon(key));else link.prepend(navigationIcon(key));
 });
 const exit=document.getElementById("logoutSide");
 if(exit){exit.textContent="Cerrar sesión";exit.prepend(navigationIcon("logout"));}
 }


function installEditorialHeader(){
 const header=document.querySelector(".topbar");
 if(!header)return;
 const left=header.querySelector(".topbar-left"),right=header.querySelector(".topbar-right");
 if(!left||!right)return;
 const brand=left.querySelector("strong"),greeting=document.getElementById("topGreeting"),avatar=document.getElementById("initialAvatar");
 if(!brand||!greeting||!avatar)return;
 const marker=left.querySelector(".avatar");if(marker)marker.remove();
 const brandLink=el("a","nh-header-brand");brandLink.href="./inicio.html";
 brandLink.append(brand,el("span","nh-header-byline","por Guadalupe Gómez Pezuela"));
 left.replaceChildren(brandLink);
 const catalog=el("a","nh-header-action");catalog.href="./cursos.html";catalog.append(navigationIcon("cursos.html"),el("span","","Explorar cursos"));catalog.setAttribute("aria-label","Explorar cursos");
 const profile=el("a","nh-header-profile");profile.href="./perfil.html";profile.setAttribute("aria-label","Mi cuenta: "+ctx.name);
 const identity=el("span","nh-header-identity");identity.append(greeting,el("span","nh-header-account","Mi cuenta"));
 avatar.setAttribute("aria-hidden","true");profile.append(avatar,identity,navigationIcon("perfil.html"));
 right.replaceChildren(catalog,profile);
}

async function start(){
 try{
  await captureLink();
  if(!hasSession()){location.replace("./");return}
  await accessToken();ctx=await identity();store=await loadData(ctx);
  if(page==="administracion"&&!ctx.isAdmin){location.replace("./inicio.html");return}
  if(["inicio","cursos","progreso","mi-curso"].includes(page))await loadLessonCounts();
  if(["inicio","mi-curso"].includes(page))await loadStudyResume();
  document.getElementById("topGreeting").textContent="Hola, "+ctx.name;
  document.getElementById("initialAvatar").textContent=ctx.name[0]?.toUpperCase()||"G";
  if(ctx.isAdmin){
   document.getElementById("staffSection").hidden=false;document.getElementById("staffNav").hidden=false;
   document.querySelectorAll("[data-admin-only]").forEach(link=>{link.hidden=false});
  }
  root.replaceChildren();
  const warning=el("p","message");warning.id="notice";warning.setAttribute("role","status");root.append(warning);
  const handlers={"inicio":home,"cursos":courses,"mi-curso":myCourses,"cuaderno":workbookReview,"libros":books,
   "comunidad":community,"progreso":progress,"perfil":profile,"administracion":admin,"leccion":lesson};
  await (handlers[page]||home)();
  installNavigationIcons();
  installEditorialHeader();
  document.getElementById("loading").hidden=true;document.getElementById("privatePortal").hidden=false;
  const exit=document.getElementById("logoutSide");
  if(exit)exit.addEventListener("click",async()=>{await logOut();location.replace("./")});
 }catch(err){
  document.getElementById("loading").textContent="No se pudo abrir la academia: "+err.message+". Regresa al acceso para iniciar sesión.";
  const go=a("Volver al acceso","./","btn");go.style.marginLeft="15px";document.getElementById("loading").append(go);
 }
}
start();
