import { Webhook } from "npm:svix@1.76.1";
const workspace="b4d3f140-3f81-4a75-a5ac-263333a58730";
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
// Conditional updates are idempotent and cannot regress delivery to accepted.
const transitions:Record<string,{status:string,from:string[]}>={
 "email.delivered":{status:"delivered",from:["accepted","processing"]},
 "email.failed":{status:"failed",from:["accepted","processing"]},
 "email.bounced":{status:"bounced",from:["accepted","processing","delivered","failed"]},
 "email.suppressed":{status:"suppressed",from:["accepted","processing","delivered","failed","bounced"]},
 "email.complained":{status:"suppressed",from:["accepted","processing","delivered","failed","bounced"]}
};
Deno.serve(async(req)=>{
 if(req.method!=="POST")return reply(405,{error:"method"});
 const secret=Deno.env.get("GGP_RESEND_WEBHOOK_SECRET");
 const base=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!secret||!base||!service)return reply(503,{error:"configuration"});
 const id=req.headers.get("svix-id"),ts=req.headers.get("svix-timestamp"),signature=req.headers.get("svix-signature");
 if(!id||!ts||!signature)return reply(401,{error:"signature_required"});
 const raw=await req.text();
 if(raw.length>262144)return reply(413,{error:"payload_size"});
 let event:any;
 try{event=new Webhook(secret).verify(raw,{"svix-id":id,"svix-timestamp":ts,"svix-signature":signature});}catch{return reply(401,{error:"invalid_signature"});}
 const transition=Object.hasOwn(transitions,event?.type)?transitions[event.type]:null;
 if(!transition)return reply(200,{status:"ignored"});
 const emailId=event?.data?.email_id;
 if(typeof emailId!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(emailId))return reply(400,{error:"invalid_email_id"});
 const q=new URLSearchParams({workspace_id:"eq."+workspace,provider_message_id:"eq."+emailId,status:"in.("+transition.from.join(",")+")",select:"id"});
 try{
  const res=await fetch(base+"/rest/v1/ggp_mail_outbox?"+q,{method:"PATCH",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({status:transition.status,updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(10000)});
  if(!res.ok)return reply(503,{error:"database_unavailable"});
  const rows=await res.json();
  return reply(200,{status:rows.length?"updated":"ignored_or_already_applied"});
 }catch{return reply(503,{error:"database_unavailable"});}
});
