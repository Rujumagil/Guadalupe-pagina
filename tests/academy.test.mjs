import test from "node:test";
import assert from "node:assert/strict";
import {runInNewContext} from "node:vm";
import {readFileSync} from "node:fs";

const root="public/academia-guadalupe/";
const file=name=>readFileSync(root+name,"utf8");
const landing=file("index.html"),app=file("aula.html"),js=file("aula.js"),catalog=file("catalog.js"),config=file("config.js"),css=file("academy.css");
const migration=readFileSync("supabase/migrations/202610180001_ggp_academy_foundation.sql","utf8");

test("Academia Nicté Ha has its own branding and access",()=>{
 assert.match(landing,/Academia Nicté Ha/);
 assert.match(app,/Mi aprendizaje/);
 assert.match(landing,/academia-nicte-ha-logo\.webp/);
 assert.match(app,/signUpTab/);
 assert.match(app,/forgotPassword/);
 assert.match(app,/id="adminTab"/);
 assert.match(css,/\.academy-hero/);
});
test("Course catalog only shows published programs",()=>{
 assert.match(catalog,/status:"eq.published"/);
 assert.match(catalog,/createElement/);
 assert.doesNotMatch(catalog,/innerHTML\s*=/);
});
test("Authorizations use Supabase RLS and no elevated credentials",()=>{
 assert.match(js,/workspace_members/);
 assert.match(js,/ggp_academy_enrollments/);
 assert.match(js,/hasCourse/);
 assert.match(js,/\/auth\/v1\/user/);
 assert.match(js,/Bearer/);
 assert.match(config,/panel\/config\.js/);
 assert.doesNotMatch(config,/sb_secret_|service_role/);
 assert.doesNotMatch(js,/sb_secret_|service_role/);
});
test("Courses, lessons, matriculation and progress all implemented",()=>{
 for(const table of ["ggp_academy_courses","ggp_academy_modules","ggp_academy_lessons","ggp_academy_students","ggp_academy_enrollments","ggp_academy_progress"]){
  assert.match(migration,new RegExp(table));
 }
 assert.match(migration,/enable row level security/);
});

test("Public Faro syllabus matches the four official sessions",()=>{
 const detail=readFileSync("app/academia/programas/la-mujer-del-faro/page.tsx","utf8");
 const officialFaro=file("official-curricula.js").split('slug:"el-legado-que-trasciende"')[0];
 const extract=(source,name,topics)=>[...source.matchAll(new RegExp(String.raw`\{\s*${name}:\s*("[^"]+"),\s*${topics}:\s*(\[[^\]]+\])\s*\}`,"g"))]
  .map(([,title,lessons])=>[JSON.parse(title),JSON.parse(lessons)]);
 const sessions=extract(officialFaro,"title","lessons");
 assert.equal(sessions.length,4);
 assert.deepEqual(extract(detail,"name","topics"),sessions);
 assert.match(detail,/Consultar disponibilidad/);
 assert.match(detail,/href="#temario"/);
 assert.match(detail,/id="temario"/);
 assert.match(detail,/href="\/academia-guadalupe\/"/);
});

function faroElement(tag,cls,text){
 return {tag,cls,textContent:text,children:[],attrs:{},handlers:{},style:{},classList:{add(){}},append(...items){this.children.push(...items);},replaceChildren(...items){this.children.splice(0,this.children.length,...items);},
  addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(name,value){this.attrs[name]=value;}};
}
test("Faro displays the private player inside the chapter without autoplay",async()=>{
 const s=file("faro-preview.js"),body=s.slice(s.indexOf("function faroVideoPanel("),s.indexOf("function faroIndex("));
 const frames=[],calls=[];
 const input="https://player.mux.com/preview?playback-token=mock-test-value&autoplay=true&controls=false";
 const get=runInNewContext(body+"\nfaroVideoPanel",{el:faroElement,URL,JSON,requestAnimationFrame:fn=>frames.push(fn),
  fetch:async(url,opts)=>{calls.push([url,opts.body]);return {ok:true,json:async()=>({url:input})}},accessToken:async()=>"mock-session"});
 const locked=get(1,"curso",false);
 assert.equal(frames.length,0);
 assert.match(locked.children[0].children[0].children[0].textContent,/matrícula activa/);
 const open=get(1,"curso",true),stage=open.children[0];
 assert.equal(frames.length,1);
 frames[0]();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,1);
 assert.deepEqual(JSON.parse(calls[0][1]),{courseId:"curso",chapter:1});
 const iframe=stage.children[1],url=new URL(iframe.src);
 assert.equal(iframe.tag,"iframe");
 assert.equal(url.searchParams.get("playback-token"),"mock-test-value");
 assert.equal(url.searchParams.has("autoplay"),false);
 assert.equal(url.searchParams.has("controls"),false);
 assert.equal(iframe.allow.includes("autoplay"),false);
 iframe.handlers.load();
 assert.equal(stage.children[0].hidden,true);
});
test("the chapter prioritizes video and keeps the manual, notebook and navigation",()=>{
 const s=file("faro-preview.js"),body=s.slice(s.indexOf("function faroChapterPage("),s.indexOf("function faroFinalPage("));
 const root=faroElement("main"),a=(text,href,cls)=>Object.assign(faroElement("a",cls,text),{href});
 const draw=runInNewContext(body+"\nfaroChapterPage",{el:faroElement,a,root,document:{},courseId:"faro",ctx:{user:{id:"test"}},
  faroVideoCurriculum:Array(12),lessonLink:(_course,n)=>"?chapter="+n,
  faroVideoPanel:()=>faroElement("div","fake-player"),faroIndex:()=>faroElement("div","fake-index"),
  renderFaroWorkbook:(chapter,storage)=>faroElement("div",storage?"fake-notebook":"read-only",chapter.title),
  faroWorkbookStorage:()=>({load(){}})});
 draw({title:"Capítulo",n:1,objective:"Objetivo editorial",intro:"Texto del manual",concepts:["Concepto"],commitment:"Compromiso"},true);
 const main=root.children[0];
 assert.deepEqual(main.children.map(x=>x.tag),["header","div","details","div","nav"]);
 assert.equal(main.children[1].cls,"fake-player");
 assert.equal(main.children[2].children[1].children[3].textContent,"Texto del manual");
 assert.equal(main.children[3].cls,"fake-notebook");
 assert.equal(main.children[4].children[0].href,"./faro-preview.html#faro-modulos");
 assert.equal(main.children[4].children[0].textContent,"Volver al recorrido");
 assert.doesNotMatch(body,/faroIndex|Capítulo siguiente|Capítulo anterior|Ver capítulos/);
 assert.doesNotMatch(body,/faroCertificateRequirements|faroProgressPanel/);
});
test("Faro welcome directs a new learner to the index without opening chapter one",()=>{
 const s=file("faro-preview.js"),body=s.slice(s.indexOf("async function renderWelcome("),s.indexOf("function faroChapterPage("));
 assert.match(body,/a\("Ver mi recorrido","#faro-modulos"/);
 assert.match(body,/done>0\|\|drafts>0/);
 assert.doesNotMatch(file("faro-preview.html"),/<title>[^<]*Vista previa/);
 assert.match(file("faro-welcome.css"),/aspect-ratio:16\/9/);
 assert.match(s,/MUESTRA SIN VALIDEZ/);
});

test("Faro welcome replaces chapter count with real completion percentage and keeps navigation",async()=>{
 const s=file("faro-preview.js"),body=s.slice(s.indexOf("async function renderWelcome("),s.indexOf("function faroChapterPage("));
 const a=(text,href,cls)=>Object.assign(faroElement("a",cls,text),{href});
 const catalog=Array.from({length:12},(_,i)=>({n:i+1}));
 const completed=n=>Array.from({length:n},(_,i)=>({chapter:i+1,status:"completed"}));
 for(const [rows,allowed,label,percent,button,href] of [
  [[],true,"0% completado",0,"Ver mi recorrido","#faro-modulos"],
  [[...completed(1),{chapter:2,status:"draft"}],true,"8% completado",8,"Retomar capítulo","?chapter=2"],
  [completed(12),true,"100% completado",100,"Ver el cierre","#faro-cierre"],
  [null,true,"No se pudo consultar tu avance.",undefined,"Ver mi recorrido","#faro-modulos"],
  [null,false,"El avance está disponible con matrícula activa.",undefined,"Ver mi recorrido","#faro-modulos"]
 ]){
  const root=faroElement("main");let reads=0;
  const draw=runInNewContext(body+"\nrenderWelcome",{el:faroElement,a,root,document:{},ctx:{user:{id:"test"}},
   summarizeCampusFaro:runInNewContext(file("faro-study.js").replace("export ","")+"\nsummarizeCampusFaro"),
   faroVideoCurriculum:catalog,faroProgressRows:async()=>{reads++;if(!rows)throw Error("offline");return rows;},
   faroIndex:()=>faroElement("div"),faroClosing:()=>faroElement("div"),lessonLink:(_course,n)=>"?chapter="+n,courseId:"faro"});
  await draw({},allowed);
  const [hero,index]=root.children[0].children,[,status,meter]=index.children[0].children;
  const copy=hero.children[0];
  assert.equal(copy.children[0].textContent,"La Mujer del Faro");
  assert.equal(copy.children.at(-1).textContent,button);
  assert.equal(copy.children.at(-1).href,href);
  assert.equal(status.textContent,label);
  assert.equal(meter.value,percent);
  assert.equal(meter.hidden,percent===undefined);
  assert.equal(reads,allowed?1:0);
 }
 assert.doesNotMatch(s,/[→←↗]|TU TALLER EN NICTÉ HA/);
});

test("Faro PDF contains only answered fields, wraps long responses and paginates locally",async()=>{
 const pages=[],drawn=[];
 const context={scale(){},fillRect(){},fillText(text,x,y){drawn.push({text,x,y});},measureText(text){return {width:[...text].length*6}}};
 const canvas={getContext:()=>context,toBlob:cb=>{pages.push(drawn.splice(0));cb(new Blob([new Uint8Array([0xff,0xd8,0xff,0xd9])],{type:"image/jpeg"}));}};
 const source=file("faro-respuestas-pdf.js").replace(/^export /gm,"");
 const api=runInNewContext(source+"\n({makeFaroAnswersPdf,faroPdfAnswers})",{Blob,TextEncoder,document:{createElement:()=>canvas}});
 const fields=[
  {label:"¿Qué me inspira?",input:{type:"textarea",value:"  Decisión con propósito.\nUna línea nueva y café.  "}},
  {label:"Vacío",input:{type:"textarea",value:" "}},
  {label:"Día 1",input:{type:"checkbox",checked:true}},
  {label:"Día 2",input:{type:"checkbox",checked:false}},
  {label:"Respuesta extensa",input:{type:"textarea",value:"Reflexión ".repeat(660)+"final de la respuesta"}}
 ];
 const answers=api.faroPdfAnswers(fields);
 assert.equal(answers.length,3);assert.equal(answers[1].value,"Sí");
 assert.equal(answers[0].value,"Decisión con propósito.\nUna línea nueva y café.");
 const pdf=await api.makeFaroAnswersPdf({title:"La prueba · Capítulo 1",activity:"Mi reflexión",answers});
 const text=await pdf.text(),bytes=new Uint8Array(await pdf.arrayBuffer());
 assert.equal(pdf.type,"application/pdf");assert.match(text,/^%PDF-1\.4/);
 assert.ok(pages.length>1);assert.match(text,new RegExp("/Count "+pages.length+" /Kids"));
 const xref=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(new TextDecoder().decode(bytes.slice(xref,xref+4)),"xref");
 assert.ok(pages.flat().some(x=>x.text==="Decisión con propósito."));
 assert.ok(pages.flat().some(x=>x.text.includes("final de la respuesta")));
 assert.ok(pages.flat().every(x=>x.y<842));
 await assert.rejects(api.makeFaroAnswersPdf({answers:[]}),/No hay respuestas/);
});
test("private workbook keeps persisted field labels and PDF download does not save changes",()=>{
 const source=file("faro-workbook-preview.js");
 assert.match(source,/rating\("Energía que demanda: "\+name\+" \(1–10, opcional\)",grid,name\)/);
 const download=source.split("download.onclick=async()=>{")[1].split("lock(true)")[0];
 assert.match(download,/faroPdfAnswers\(fields\)/);
 assert.match(download,/link\.download=/);
 assert.doesNotMatch(download,/storage\.save|fetch\(/);
});
