import test from "node:test";
import assert from "node:assert/strict";
import {runInNewContext} from "node:vm";
import {readFileSync,existsSync} from "node:fs";
const root="public/academia-guadalupe/";
const read=path=>readFileSync(root+path,"utf8");
const pages=["inicio","cursos","mi-curso","libros","comunidad","progreso","perfil","administracion","leccion"];

test("academy root is exclusively a login/registration entry",()=>{
 const home=read("index.html");
 assert.match(home,/id="authForm"/);
 assert.match(home,/id="registerTab"/);
 assert.match(home,/id="resetForm"/);
 assert.match(home,/portal-login\.js/);
 assert.doesNotMatch(home,/id="catalogGrid"/);
});
test("every academy section has an actual independent URL and sidebar",()=>{
 for(const page of pages){
  assert.equal(existsSync(root+page+".html"),true);
  const html=read(page+".html");
  assert.match(html,new RegExp('data-page="'+page+'"'));
  assert.match(html,/class="sidebar"/);
  assert.match(html,/portal-app\.js/);
  assert.match(html,/noindex,nofollow/);
 }
 const dashboard=read("inicio.html");
 for(const section of ["cursos","mi-curso","libros","comunidad","progreso","perfil"]){
  assert.match(dashboard,new RegExp('href="./'+section+'\\.html"'));
 }
});
test("glass styling includes responsive sidebar and reduced motion",()=>{
 const css=read("portal.css");
 for(const cls of [".glass",".sidebar",".hero-feature",".media-card",".mobile-nav",".auth-card"]){
  assert.ok(css.includes(cls));
 }
 assert.match(css,/backdrop-filter:blur/);
 assert.match(css,/prefers-reduced-motion/);
});
test("student rights are backed by Supabase RLS, not frontend unlock switches",()=>{
 const core=read("portal-core.js"),app=read("portal-app.js");
 for(const table of ["ggp_academy_courses","ggp_academy_enrollments","ggp_academy_progress","ggp_academy_book_grants","ggp_academy_community_members"])
  assert.ok(core.includes(table));
 assert.match(core,/Authorization:"Bearer "/);
 assert.match(app,/enrolled\(ctx,store,c\)/);
 assert.match(app,/secureMedia/);
 assert.match(app,/Mis cursos/);
 assert.doesNotMatch(app,/innerHTML\s*=/);
 assert.doesNotMatch(core,/service_role|sb_secret_/);
});
test("community and books have separate access control schema",()=>{
 const migration=readFileSync("supabase/migrations/202610180004_ggp_library_community.sql","utf8");
 for(const table of ["ggp_academy_books","ggp_academy_book_grants","ggp_academy_community_members","ggp_academy_community_posts","ggp_academy_community_replies"])
  assert.ok(migration.includes(table));
 assert.match(migration,/enable row level security/g);
 assert.match(migration,/ggp_book_private_download/);
});
test("login and app keep separate protected contexts",()=>{
 const login=read("portal-login.js"),app=read("portal-app.js");
 assert.match(login,/location\.replace\("\.\/inicio\.html"\)/);
 assert.match(app,/if\(!hasSession\(\)\)/);
 assert.match(app,/ctx\.isAdmin/);
 assert.match(login,/requestRecovery/);
});

test("home access lists only the signed-in student's valid enrollments",async()=>{
 const core=read("portal-core.js"),start=core.indexOf("const courseFields="),end=core.indexOf("export function hasBook(");
 const owned="a1000000-0000-4000-8000-000000000001",expired="a1000000-0000-4000-8000-000000000002",unowned="a1000000-0000-4000-8000-000000000003";
 const calls=[];
 const get=async(table,select,filters)=>{
  calls.push({table,select,filters});
  if(table==="ggp_academy_enrollments")return [
   {student_id:"learner",course_id:owned,status:"active"},
   {student_id:"learner",course_id:expired,status:"active",expires_at:"2000-01-01"},
   {student_id:"different",course_id:unowned,status:"active"},
  ];
  return [{id:owned},{id:unowned}];
 };
 const homeData=runInNewContext(core.slice(start,end).replaceAll("export ","")+"\nhomeData",{get});
 const result=await homeData({user:{id:"learner"},isAdmin:false});
 assert.equal(calls.length,2);
 assert.equal(calls[0].filters.student_id,"eq.learner");
 assert.equal(calls[1].filters.id,"in.("+owned+")");
 assert.equal(result.courses.length,1);
 assert.equal(result.courses[0].id,owned);
});

function campusFixture({owned=[],catalog=[],books=[],membership=false}={}){
 const source=read("portal-app.js");
 const code=source.slice(source.indexOf("const homeCoverImages="),source.indexOf("function home(){"));
 const el=(tag,cls,text)=>({tag,cls,textContent:text,attrs:{},children:[],
  append(...xs){this.children.push(...xs);},replaceChildren(...xs){this.children=xs;},setAttribute(k,v){this.attrs[k]=v;}});
 const a=(text,href,cls)=>Object.assign(el("a",cls,text),{href});
 let finishStudy;
 const box={el,a,ctx:{},store:null,homeData:async()=>({courses:owned,enrollments:[]}),ownedCourses:()=>owned,
  homeCatalog:async()=>catalog,enrolled:(_ctx,_store,c)=>owned.some(course=>course.id===c.id),
  homeLibrary:async()=>({mine:books,discover:true}),homeCommunity:async()=>membership,
  lessonLink:(c,l)=>"/leccion?course="+c+(l?"&lesson="+l:""),
  loadStudyResume:()=>new Promise(resolve=>{finishStudy=data=>{box.store.studyResume=data;resolve();}}),
 };
 const [draw,extras]=runInNewContext(code+"\n[populateHome,populateCampusExtras]",box);
 const render=(...fields)=>Object.fromEntries(fields.map(k=>[k,el("div")]));
 const view=render("courses","activities","discover","ownedBooks","bookHint","communityText","communityLink");
 return {view,pending:draw(view,()=>extras(view)),settle:data=>finishStudy(data)};
}
test("the campus welcomes the learner without opening a first lesson",async()=>{
 const course={id:"assigned",title:"La Mujer del Faro",slug:"la-mujer-del-faro",status:"published"};
 const {view,pending,settle}=campusFixture({owned:[course],catalog:[course,{id:"public",title:"Curso publicado",status:"published"},{id:"draft",title:"No anunciado",status:"draft"}]});
 await new Promise(resolve=>setImmediate(resolve));
 const assignedLink=view.courses.children[0].children[1].children.at(-1);
 assert.equal(assignedLink.textContent,"Continuar mi curso →");
 assert.equal(assignedLink.href,"./mi-curso.html?curso=assigned");
 assert.equal(view.discover.children.length,1);
 assert.equal(view.discover.children[0].children[1].children[1].textContent,"Curso publicado");
 settle({assigned:{next:{id:"first",title:"Mi acuerdo personal"},completed:0,drafts:0,total:15}});
 await pending;
 const activity=view.activities.children[0].children[0];
 assert.equal(activity.children[1].href,"./mi-curso.html?curso=assigned");
 assert.equal(activity.children[0].children[1].textContent,"0 de 15 actividades terminadas");
});
test("existing drafts can be resumed from activities and community/library stay separate",async()=>{
 const course={id:"assigned",title:"La Mujer del Faro",slug:"la-mujer-del-faro"};
 const {view,pending,settle}=campusFixture({owned:[course],books:[{title:"Cuentos para Sanar"}],membership:true});
 await new Promise(resolve=>setImmediate(resolve));
 settle({assigned:{next:{id:"actual-draft",title:"Mi reflexión"},completed:3,drafts:1,total:15}});
 await pending;
 assert.equal(view.activities.children[0].children[0].children[1].href,"/leccion?course=assigned&lesson=actual-draft");
 assert.equal(view.ownedBooks.children[0].children[0].textContent,"Cuentos para Sanar");
 assert.equal(view.communityLink.textContent,"Entrar a Comunidad IXCHEL →");
});
test("a new account sees truthful empty states without a lesson link",async()=>{
 const {view,pending}=campusFixture();
 await pending;
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(view.courses.children[0].textContent,"Todavía no tienes cursos asignados.");
 assert.equal(view.activities.children[0].textContent,"Aquí verás tus actividades cuando tengas un curso.");
 assert.equal(view.ownedBooks.children[0].textContent,"Todavía no tienes libros asignados.");
});
test("catalog, community and library actions use separate destinations",()=>{
 const app=read("portal-app.js");
 assert.match(read("inicio.html"),/href="\.\/campus-home\.css(?:\?[^"]+)?"/);
 assert.doesNotMatch(read("mi-curso.html"),/campus-home\.css/);
 assert.match(read("campus-home.css"),/@media\s*\(max-width:\s*640px\)/);
 assert.match(app,/Bienvenida a Nicté Ha/);
 assert.match(app,/libros\.html\?coleccion=mine/);
 assert.match(app,/libros\.html\?coleccion=discover/);
 assert.match(app,/Consultar cómo adquirir/);
 assert.match(app,/const selected=mine\.find\(course=>course\.id===requestedId\)/);
 assert.match(app,/coleccion"\);[\s\S]*?filter\.value=collection/);
 assert.match(app,/Conocer la comunidad →","\.\/comunidad\.html"/);
});
test("only the home bypasses catalog and progress on the initial render",()=>{
 const app=read("portal-app.js");
 assert.ok(app.includes('store=page==="inicio"?{courses:[],enrollments:[]}:await loadData(ctx)'));
 assert.match(app,/if\(page==="progreso"\)\{[\s\S]*?loadLessonCounts\(\)/);
 assert.ok(app.includes('if(page==="mi-curso")await loadStudyResume()'));
 assert.match(app,/courseDetail\(course\.id,\{summaryOnly:true\}\)/);
});

test("Faro opens its own welcome and counts the new chapter workbook",()=>{
 const app=read("portal-app.js"),code=app.slice(app.indexOf("const campusFaroId="),app.indexOf("async function loadCampusFaroStudy("));
 const [overview,draft]=runInNewContext(code+"\n[homeCourseOverview,homeDraftLink]",{});
 const summary=runInNewContext(read("faro-study.js").replace("export ","")+"\nsummarizeCampusFaro");
 const faro={id:"d65ab407-60dd-48ec-a372-8f953a7a5181"};
 assert.equal(overview(faro),"./faro-preview.html");
 const chapters=Array.from({length:12},(_,i)=>({n:i+1,title:"Capítulo "+(i+1)}));
 const data=summary([{chapter:1,status:"completed"},{chapter:3,status:"draft",updated_at:"2026-12-05"},{chapter:13,status:"completed"}],chapters);
 assert.equal(data.completed,1);
 assert.equal(data.total,12);
 assert.equal(data.drafts,1);
 assert.equal(data.next.id,3);
 assert.equal(draft(faro,data),"./faro-preview.html?chapter=3#faro-cuaderno");
 assert.equal(data.percent,8);
 assert.equal(summary([],chapters).next.id,1);
 const all=chapters.map(c=>({chapter:c.n,status:"completed"}));
 assert.equal(summary(all,chapters).percent,100);
 assert.equal(summary(all,chapters).next,null);
 assert.equal(summary([...all,{chapter:13,status:"draft"}],chapters).next.id,13);
 assert.equal(summary(null,chapters),null);
});

test("the private academy and the Faro workshop share the same chrome",()=>{
 const app=read("portal-app.js"),faro=read("faro-preview.js"),css=read("portal.css"),shared=read("portal-chrome.js");
 for(const s of [app,faro]){
  assert.match(s,/import \{installPortalChrome\} from "\.\/portal-chrome\.js"/);
  assert.ok(s.indexOf("installPortalChrome({")<s.indexOf('getElementById("privatePortal").hidden=false'));
 }
 for(const page of [...pages,"cuaderno","faro-preview"]){
  const html=read(page+".html");
  assert.match(html,/class="topbar"/);
  assert.match(html,/class="mobile-nav"/);
  assert.match(html,/href="\.\/portal\.css\?v=[^\"]+"/);
 }
 assert.match(shared,/logo.src="\.\.\/images\/academia-nicte-ha-logo\.webp"/);
 assert.match(css,/\.nh-campus-header-logo\{/);
 assert.match(css,/\.nh-nav-icon\{/);
 assert.match(faro,/installPortalChrome\(\{name:ctx\.name,page:"leccion"\}\)/);
});
test("Faro shows the approved SVGs and marks Mis cursos as the current area",()=>{
 const names=["inicio","cursos","mi-curso","libros","comunidad","progreso","perfil"];
 function el(tag,cls,text){
  return {tag,cls,textContent:text,dataset:{},attrs:{},children:[],classList:{toggle(k,value){this[k]=value;}},
   append(...items){this.children.push(...items);},prepend(item){this.children.unshift(item);},
   replaceChildren(...items){this.children=items;},setAttribute(k,v){this.attrs[k]=v;},
   removeAttribute(k){delete this.attrs[k];},
   querySelector(s){
    if(s===":scope > svg.nh-nav-icon")return this.children.find(x=>x.tag==="svg");
    if(s===":scope > span[aria-hidden='true']")return null;
    return this.children.find(x=>x.tag===s||"."+x.cls===s);
   }};
 }
 const links=names.map(n=>Object.assign(el("a",null,n),{href:"./"+n+".html"}));
 const header=el("header","topbar"),left=el("div","topbar-left"),right=el("div","topbar-right");
 const greeting=el("small"),avatar=el("span","avatar"),exit=el("button"),brand=el("strong",null,"Academia Nicté Ha");
 left.append(brand);right.append(avatar);header.append(left,right);
 const script=read("portal-chrome.js").replace(/^import .*;\n/,"").replace("export function","function");
 const run=runInNewContext(script+"\ninstallPortalChrome",{
  el,URL,location:{href:"https://example.com/academia-guadalupe/faro-preview?chapter=1"},
  document:{createElementNS:(_ns,name)=>el(name),getElementById:key=>({topGreeting:greeting,initialAvatar:avatar,logoutSide:exit})[key],
   querySelector:()=>header,querySelectorAll:()=>links}
 });
 run({name:"Alumna",page:"leccion"});
 run({name:"Alumna",page:"leccion"});
 assert.equal(links.filter(x=>x.classList.active).length,1);
 assert.equal(links[2].attrs["aria-current"],"location");
 assert.ok(links.every(x=>x.children.length===1&&x.children[0].tag==="svg"&&x.children[0].children.length>0));
 assert.equal(left.children[0].children[0].src,"../images/academia-nicte-ha-logo.webp");
 assert.equal(right.children[0].href,"./cursos.html");
 assert.equal(right.children[1].href,"./perfil.html");
 assert.equal(avatar.textContent,"A");
});

test("Faro avoids the legacy course counts in Mi curso and Mi progreso",()=>{
 const app=read("portal-app.js");
 const counts=app.slice(app.indexOf("async function loadLessonCounts("),app.indexOf("async function loadStudyResume("));
 const resume=app.slice(app.indexOf("async function loadStudyResume("),app.indexOf("function resumePanel("));
 const progress=app.slice(app.indexOf("function progress("),app.indexOf("async function lesson("));
 assert.match(counts,/if\(c.id===campusFaroId\)return/);
 assert.match(resume,/if\(course.id===campusFaroId\)\{store.studyResume\[course.id\]=await loadCampusFaroStudy\(\);return/);
 assert.match(progress,/study=faro\?store.faroProgress:null/);
 assert.match(progress,/study.percent/);
 assert.match(progress,/Avance no disponible/);
 assert.match(progress,/homeDraftLink\(c,study\)/);
});
test("the campus activity points to the chapter workbook while the course opens its welcome",()=>{
 const app=read("portal-app.js"),fakeId="d65ab407-60dd-48ec-a372-8f953a7a5181";
 const lesson=app.slice(app.indexOf("const campusFaroId="),app.indexOf("async function loadCampusFaroStudy("));
 const card=app.slice(app.indexOf("function homeActivityItem("),app.indexOf("async function populateHome("));
 const el=(tag,cls,text)=>({tag,cls,text,children:[],append(...items){this.children.push(...items);}});
 const [item,overview]=runInNewContext(lesson+card+"\n[homeActivityItem,homeCourseOverview]",{el,a:(text,href)=>({text,href})});
 const course={id:fakeId,title:"Faro"};
 assert.equal(overview(course),"./faro-preview.html");
 const next=item(course,{total:12,completed:0,next:{id:1,title:"Capítulo 1"}}).children.at(-1);
 assert.equal(next.href,"./faro-preview.html?chapter=1#faro-cuaderno");
 const done=item(course,{total:12,completed:12,next:null}).children.at(-1);
 assert.equal(done.href,"./faro-preview.html#faro-cierre");
 const faro=read("faro-preview.js");
 assert.match(faro,/workbook.id="faro-cuaderno"/);
});
