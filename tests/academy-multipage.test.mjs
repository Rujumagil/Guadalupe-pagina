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

test("the home course link is usable while workbook and catalog are still loading",async()=>{
 const source=read("portal-app.js");
 const code=source.slice(source.indexOf("async function populateHome("),source.indexOf("function home(){"));
 const el=(tag,cls,text)=>({tag,cls,textContent:text,children:[],append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs}});
 const a=(text,href,cls)=>Object.assign(el("a",cls,text),{href});
 let finishStudy,finishCatalog;
 const record={id:"assigned",title:"La Mujer del Faro"};
 const box={el,a,ctx:{},store:null,homeData:async()=>({courses:[record],enrollments:[{course_id:"assigned"}]}),ownedCourses:()=>[record],
  homeStudyStats:(_mine,pending)=>el("div","stats",pending?"Cargando avance…":"0 de 15 actividades"),lessonLink:(c,l)=>"/leccion?course="+c+(l?"&lesson="+l:""),
  homeCatalog:()=>new Promise(resolve=>{finishCatalog=resolve}),isPublished:()=>true,enrolled:()=>false,mediaGrid:()=>el("div"),originalCollections:()=>el("div"),resumePanel:()=>el("article"),
  loadStudyResume:()=>new Promise(resolve=>{finishStudy=()=>{box.store.studyResume={assigned:{next:{id:"leccion1"},completed:0,drafts:0,total:15}};resolve();}}),
 };
 const draw=runInNewContext(code+"\npopulateHome",box);
 const [status,actions,study,catalog]=["p","div","div","div"].map(tag=>el(tag));
 const pending=draw(status,actions,study,catalog);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(status.textContent,"La Mujer del Faro");
 assert.equal(actions.children[0].href,"/leccion?course=assigned");
 assert.equal(study.children[0].textContent,"Cargando avance…");
 finishStudy();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(actions.children[0].href,"/leccion?course=assigned&lesson=leccion1");
 assert.equal(actions.children[0].textContent,"Empezar mi primera clase →");
 finishCatalog([]);
 await pending;
 assert.equal(study.children[0].textContent,"0 de 15 actividades");
 assert.equal(catalog.children.length,1);
});

test("only the home bypasses catalog and progress on the initial render",()=>{
 const app=read("portal-app.js");
 assert.ok(app.includes('store=page==="inicio"?{courses:[],enrollments:[]}:await loadData(ctx)'));
 assert.ok(app.includes('if(["cursos","progreso"].includes(page))await loadLessonCounts()'));
 assert.ok(app.includes('if(page==="mi-curso")await loadStudyResume()'));
 assert.match(app,/courseDetail\(course\.id,\{summaryOnly:true\}\)/);
});
