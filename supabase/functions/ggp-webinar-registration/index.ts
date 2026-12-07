// Public edge endpoint. Deploy only after Turnstile configuration and review.
const origin="https://guadalupegomezpezuela.com";
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"content-type","Cache-Control":"no-store","Vary":"Origin"};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers});
const text=(v:unknown,max:number)=>typeof v==="string"?v.trim().slice(0,max):"";
const tracking=(v:unknown,max:number)=>text(v,max).replace(/[^a-zA-Z0-9_.-]/g,"");
Deno.serve(async req=>{
 if(req.headers.get("Origin")!==origin)return reply(403,{status:"unavailable"});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","POST"].includes(req.method))return reply(405,{status:"unavailable"});
 const base=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),siteKey=Deno.env.get("GGP_WEBINAR_TURNSTILE_SITE_KEY"),secret=Deno.env.get("GGP_WEBINAR_TURNSTILE_SECRET");
 if(Deno.env.get("GGP_WEBINAR_ENABLED")!=="true"||!base||!service||!siteKey||!secret)return reply(200,{status:"closed"});
 const rpc=async(name:string,body:unknown={})=>{
  const r=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("database");return await r.json();
 };
 try{
  const availability=await rpc("ggp_reinvention_webinar_availability");
  if(availability?.status!=="open")return reply(200,{status:"closed"});
  if(req.method==="GET")return reply(200,{status:"open",starts_at:availability.starts_at,site_key:siteKey});
  const raw=await req.text();if(raw.length>8192)return reply(413,{status:"invalid"});
  const body=JSON.parse(raw);
  const name=text(body.name,120),email=text(body.email,180).toLowerCase(),phone=text(body.phone,40).replace(/[\s()-]/g,""),token=text(body.token,2048);
  if(body.consent!==true||name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone&&!/^\+?\d{7,15}$/.test(phone)||!token||body.website)return reply(400,{status:"invalid"});
  const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(10000)});
  const check=await verification.json();
  if(!verification.ok||check.success!==true||check.hostname!=="guadalupegomezpezuela.com"||check.action!=="webinar_registration")return reply(400,{status:"verification_failed"});
  const result=await rpc("ggp_register_reinvention_webinar",{p_name:name,p_email:email,p_phone:phone||null,p_source:tracking(body.utm_source,80),p_medium:tracking(body.utm_medium,80),p_campaign:tracking(body.utm_campaign,120)});
  if(result.status==="closed")return reply(200,{status:"closed"});
  if(result.status!=="accepted")return reply(409,{status:"review_required"});
  // No confirmation email until transactional mail is separately authorized.
  // Never return IDs, contact details or whether the address already existed.
  return reply(200,{status:"accepted"});
 }catch{return reply(503,{status:"unavailable"});}
});
