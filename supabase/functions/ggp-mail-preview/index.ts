import {renderMail} from "./academic-templates.mjs";
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async req=>{
 if(req.method!=="POST")return reply(405,{error:"method"});
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!service||req.headers.get("Authorization")!=="Bearer "+service)return reply(403,{error:"forbidden"});
 const body=await req.json().catch(()=>null);
 if(body?.action!=="send_preview")return reply(400,{error:"action"});
 const key=Deno.env.get("GGP_COMPAS_MAIL_API_KEY");
 if(!key)return reply(503,{error:"missing_mail_key"});
 try{
 const message=renderMail("academy_welcome",{firstName:"Rubén"});
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"ggp-preview-20261206-welcome-01"},body:JSON.stringify({from:"Guadalupe Gómez Pezuela | Academia Nicté Ha <notificaciones@mail.proyectocompas.app>",to:["wwjr.ventas@gmail.com"],...message,subject:"[PRUEBA] "+message.subject}),signal:AbortSignal.timeout(15000)});
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data?.id)return reply(502,{status:"provider_error",provider_status:response.status});
 return reply(200,{status:"accepted",id:data.id});
 }catch{return reply(502,{status:"unknown_outcome"});}
});