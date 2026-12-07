import { renderWebinarMail } from "./templates.mjs";
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async req=>{
 if(req.method!=="POST")return reply(405,{status:"unavailable"});
 const runToken=Deno.env.get("GGP_WEBINAR_MAIL_RUN_TOKEN");
 if(!runToken||runToken.length<32||req.headers.get("Authorization")!=="Bearer "+runToken)return reply(401,{status:"unauthorized"});
 const base=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),key=Deno.env.get("GGP_COMPAS_MAIL_API_KEY");
 if(Deno.env.get("GGP_WEBINAR_MAIL_ENABLED")!=="true"||!base||!service||!key)return reply(200,{status:"disabled"});
 const db=async(path:string,body:unknown,method="POST")=>{
  const r=await fetch(base+"/rest/v1/"+path,{method,headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("database");return await r.json();
 };
 let accepted=0,review=0,failed=0;
 for(let i=0;i<5;i++){
  let job;
  try{job=await db("rpc/ggp_claim_reinvention_webinar_mail",{});}catch{return reply(503,{status:"unavailable",accepted,review,failed});}
  if(!job?.id)break;
  const update=async(status:string,providerId?:string)=>db("ggp_webinar_mail_outbox?id=eq."+encodeURIComponent(job.id)+"&status=eq.processing",{status,updated_at:new Date().toISOString(),...(providerId?{provider_message_id:providerId}:{})},"PATCH");
  try{
   const message=renderWebinarMail(job);
   const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"ggp-webinar/"+job.id},body:JSON.stringify({from:"Guadalupe Gómez Pezuela <notificaciones@mail.proyectocompas.app>",to:[job.email],...message}),signal:AbortSignal.timeout(15000)});
   const result=await response.json().catch(()=>null);
   if(response.ok&&result?.id){await update("accepted",result.id);accepted++;}
   else if(response.status>=400&&response.status<500&&![408,409,429].includes(response.status)){await update("failed");failed++;}
   else{await update("review_required");review++;}
  }catch{
   // Uncertain provider outcomes are never automatically retried.
   try{await update("review_required");}catch{/* claimed row remains processing */}
   review++;
  }
 }
 return reply(200,{status:"processed",accepted,review,failed});
});
