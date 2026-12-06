import { faroCertificateRequirements } from "./faro-certificate-v2.mjs";
import { renderMail } from "./academic-templates.mjs";
const workspace="b4d3f140-3f81-4a75-a5ac-263333a58730";
const origin="https://guadalupegomezpezuela.com";
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply(405,{error:"method"});
 if(Deno.env.get("GGP_MAIL_ENABLED")!=="true")return reply(503,{status:"disabled"});
 const cutoff=Date.parse(Deno.env.get("GGP_MAIL_START_AT")||"");
 const key=Deno.env.get("GGP_COMPAS_MAIL_API_KEY");
 const base=Deno.env.get("SUPABASE_URL");
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const anon=Deno.env.get("SUPABASE_ANON_KEY");
 if(!key||!base||!service||!anon||!Number.isFinite(cutoff))return reply(503,{error:"configuration"});
 const bearer=req.headers.get("Authorization")||"";
 if(!bearer.startsWith("Bearer "))return reply(401,{error:"unauthorized"});
 const db=async(path:string,method="GET",body?:unknown,prefer?:string)=>{
  const h:Record<string,string>={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
  if(prefer)h.Prefer=prefer;
  const r=await fetch(base+"/rest/v1/"+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("database");
  return r.status===204?null:await r.json();
 };
 let claimed:string|undefined;
 try{
  const check=await fetch(base+"/auth/v1/user",{headers:{apikey:anon,Authorization:bearer},signal:AbortSignal.timeout(10000)});
  if(!check.ok)return reply(401,{error:"unauthorized"});
  const user=await check.json();
  if(!user.id||!user.email||!user.email_confirmed_at)return reply(403,{error:"unconfirmed"});
  const rows=await db("ggp_academy_students?select=user_id,display_name,created_at&workspace_id=eq."+workspace+"&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
  const student=rows?.[0];
  if(!student)return reply(200,{status:"not_eligible"});
  const candidates:{type:string,key:string,bookTitle?:string,courseTitle?:string,progress?:number,requirementsMet?:boolean}[]=[];
  if(Date.parse(user.created_at)>=cutoff&&Date.parse(student.created_at)>=cutoff)candidates.push({type:"academy_welcome",key:"academy_welcome:"+user.id});
  const enrollments=await db("ggp_academy_enrollments?select=id,enrolled_at,expires_at&workspace_id=eq."+workspace+"&student_id=eq."+encodeURIComponent(user.id)+"&course_id=eq.d65ab407-60dd-48ec-a372-8f953a7a5181&status=eq.active&limit=100");
  for(const e of enrollments||[]){
   if(Date.parse(e.enrolled_at)>=cutoff&&Date.parse(e.enrolled_at)<=Date.now()&&(!e.expires_at||Date.parse(e.expires_at)>Date.now()))candidates.push({type:"faro_welcome",key:"faro_welcome:"+e.id});
  }
  // Legado: both commercial packages share a course. Do not infer package rights.
  const legadoCourse="5109325e-5524-44f3-926c-65b32b92e5a9";
  const publishedLegado=await db("ggp_academy_courses?select=id&workspace_id=eq."+workspace+"&id=eq."+legadoCourse+"&status=eq.published&limit=1");
  if(publishedLegado?.length){
   const legadoEnrollments=await db("ggp_academy_enrollments?select=id,enrolled_at,expires_at&workspace_id=eq."+workspace+"&student_id=eq."+encodeURIComponent(user.id)+"&course_id=eq."+legadoCourse+"&status=eq.active&limit=100");
   for(const e of legadoEnrollments||[]){
    if(Date.parse(e.enrolled_at)>=cutoff&&Date.parse(e.enrolled_at)<=Date.now()&&(!e.expires_at||Date.parse(e.expires_at)>Date.now()))candidates.push({type:"legado_welcome",key:"legado_welcome:"+e.id});
   }
  }
  const grants=await db("ggp_academy_book_grants?select=id,book_id,granted_at,expires_at&workspace_id=eq."+workspace+"&student_id=eq."+encodeURIComponent(user.id)+"&limit=100");
  for(const g of grants||[]){
   if(!(Date.parse(g.granted_at)>=cutoff&&Date.parse(g.granted_at)<=Date.now()&&(!g.expires_at||Date.parse(g.expires_at)>Date.now())))continue;
   const books=await db("ggp_academy_books?select=id,title,media_path&workspace_id=eq."+workspace+"&id=eq."+encodeURIComponent(g.book_id)+"&status=eq.published&limit=1");
   const book=books?.[0];
   if(!book?.media_path||!String(book.title||"").trim())continue;
   // Verify the recipient can actually access the private file.
   const objectPath=String(book.media_path).split("/").map(encodeURIComponent).join("/");
   const file=await fetch(base+"/storage/v1/object/authenticated/ggp-academy-private/"+objectPath,{method:"HEAD",headers:{apikey:anon,Authorization:bearer},signal:AbortSignal.timeout(10000)});
   if(!file.ok)continue;
   candidates.push({type:"book_acquired",key:"book_acquired:"+g.id,bookTitle:book.title});
  }
  // Self-reported academic completion only; never issue an official certificate.
  const faroCourse="d65ab407-60dd-48ec-a372-8f953a7a5181";
  const publishedFaro=await db("ggp_academy_courses?select=id,title&workspace_id=eq."+workspace+"&id=eq."+faroCourse+"&status=eq.published&limit=1");
  if(publishedFaro?.length){
   const activeFaro=await db("ggp_academy_enrollments?select=id,enrolled_at,expires_at&workspace_id=eq."+workspace+"&student_id=eq."+encodeURIComponent(user.id)+"&course_id=eq."+faroCourse+"&status=in.(active,completed)&limit=100");
   for(const e of activeFaro||[]){
    if(!(Date.parse(e.enrolled_at)>=cutoff&&Date.parse(e.enrolled_at)<=Date.now()&&(!e.expires_at||Date.parse(e.expires_at)>Date.now())))continue;
    const work=await db("ggp_faro_workbook_v2?select=chapter,status,response,updated_at&student_id=eq."+encodeURIComponent(user.id)+"&limit=13");
    if(faroCertificateRequirements(work).eligible&&work.every((r:any)=>Date.parse(r.updated_at)>=Date.parse(e.enrolled_at)&&Date.parse(r.updated_at)<=Date.now())){
     candidates.push({type:"course_completed",key:"course_completed:"+e.id,courseTitle:publishedFaro[0].title,progress:100,requirementsMet:true});
    }
   }
  }
  if(!candidates.length)return reply(200,{status:"not_eligible"});
  const outcomes:{event:string,status:string}[]=[];
  for(const candidate of candidates){
  claimed=undefined;
  const eventKey=candidate.key;
  const filter="workspace_id=eq."+workspace+"&event_key=eq."+encodeURIComponent(eventKey);
  const message=renderMail(candidate.type,{bookTitle:candidate.bookTitle,courseTitle:candidate.courseTitle,progress:candidate.progress,requirementsMet:candidate.requirementsMet,firstName:String(student.display_name||"").trim().split(/\s+/)[0]});
  await db("ggp_mail_outbox?on_conflict=workspace_id,event_key","POST",{workspace_id:workspace,event_key:eventKey,event_type:candidate.type,recipient_user_id:user.id},"resolution=ignore-duplicates,return=minimal");
  const claim=await db("ggp_mail_outbox?"+filter+"&status=eq.pending&select=id","PATCH",{status:"processing",updated_at:new Date().toISOString()},"return=representation");
  if(!claim?.length){outcomes.push({event:candidate.type,status:"already_registered"});continue;}
  claimed=claim[0].id;
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"ggp/"+claimed},body:JSON.stringify({from:"Guadalupe Gómez Pezuela | Academia Nicté Ha <notificaciones@mail.proyectocompas.app>",to:[user.email],...message}),signal:AbortSignal.timeout(15000)});
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result?.id){
   // Uncertain outcomes remain processing; no blind retry.
   if(response.status>=400&&response.status<500&&response.status!==429&&response.status!==409)await db("ggp_mail_outbox?id=eq."+claimed+"&workspace_id=eq."+workspace,"PATCH",{status:"failed",updated_at:new Date().toISOString()},"return=minimal");
   outcomes.push({event:candidate.type,status:"provider_error"});continue;
  }
  await db("ggp_mail_outbox?id=eq."+claimed+"&workspace_id=eq."+workspace,"PATCH",{status:"accepted",provider_message_id:result.id,updated_at:new Date().toISOString()},"return=minimal");
  outcomes.push({event:candidate.type,status:"accepted"});
  }
  return reply(200,{status:"processed",outcomes});
 }catch{return reply(502,{status:claimed?"review_required":"unavailable"});}
});
