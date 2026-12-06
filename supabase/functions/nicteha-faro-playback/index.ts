import { createPrivateKey, sign } from "node:crypto";
const assets=["DGTewrsUQCFh4UA6zfJNdMD01lj2ncawGjGfqi9fNqWM","vq024qubYOG63TC01uh4v6POLJ6OFBfC500NRlNwkLZcTc","00iG9w01h300o7E00IUIbm5tg006J4Vd1oI98h5ExZNRTrVc","QO86zU3U02NhSdmnssXHYOrilDPsTG45A46GsPL5XuJw","AyRZ00eHqZvz4TDgBOQDmNvIoAOFGikYFSXNkVpJcWaM","NFxwif4KE01Fgyh22DWuqLK7WvTC501qAqRd2o02ZWxISs","P0102DNxGdGcbwbUGovaMEV6HwQRPPhC102w8kCsmp301p4","s6X02uP00y2a1Zjes8ZhVgqaMQvD6DTJHUH6nGyJxRVjk","h5DP79BsE76UsrMXJvTu4VxbE3MxqpyQWyZeYSjh6ck","u7yRe2le5rktkYvdPXy2xh2N8R6KKwaPWzs6xRczqcc","sb81shTA01iDxDaGU201yBNwVid1p8UUZ61b5qU6DzHWA","mDEBBVJjpNeu3Dne8s0200qTjsME3MJnFVbRAfaTJvLaQ"];
const base="https://qwxydjotwhniahaovrff.supabase.co";
const publicKey="sb_publishable_17NekbDHp_ssL_Pf-CnqPg_v0acxqn3";
const course="d65ab407-60dd-48ec-a372-8f953a7a5181";
const workspace="b4d3f140-3f81-4a75-a5ac-263333a58730";
const origins=new Set(["https://guadalupegomezpezuela.com","https://www.guadalupegomezpezuela.com"]);
const b64=(s:string)=>btoa(s).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
Deno.serve(async(req)=>{
 const origin=req.headers.get("Origin")||"";
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origins.has(origin)?origin:"","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!origins.has(origin))return reply({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 try{
 const auth=req.headers.get("Authorization")||"";
 if(!/^Bearer [^\s]+$/.test(auth))return reply({error:"unauthorized"},401);
 const authHeaders={apikey:publicKey,Authorization:auth};
 const userResponse=await fetch(base+"/auth/v1/user",{headers:authHeaders});
 if(!userResponse.ok)return reply({error:"unauthorized"},401);
 const user=await userResponse.json();
 if(typeof user.id!=="string"||user.is_anonymous===true)return reply({error:"unauthorized"},401);
 const body=await req.json().catch(()=>null);
 if(!body||!Number.isInteger(body.chapter)||body.chapter<1||body.chapter>12||body.courseId!==course)return reply({error:"invalid_chapter"},400);
 const query=new URLSearchParams({select:"status,expires_at",student_id:"eq."+user.id,course_id:"eq."+course,workspace_id:"eq."+workspace,status:"in.(active,completed)"});
 const enrollment=await fetch(base+"/rest/v1/ggp_academy_enrollments?"+query,{headers:authHeaders});
 if(!enrollment.ok)return reply({error:"enrollment_check_failed"},503);
 const rows=await enrollment.json();
 const now=Date.now();
 const valid=Array.isArray(rows)?rows.filter(r=>["active","completed"].includes(r.status)&&(r.expires_at===null||Date.parse(r.expires_at)>now)):[];
 if(!valid.length)return reply({error:"enrollment_required"},403);
 const exp=Math.min(Math.floor(now/1000)+3600,Math.max(...valid.map(r=>r.expires_at===null?Infinity:Math.floor(Date.parse(r.expires_at)/1000))));
 if(exp<=Math.floor(Date.now()/1000))return reply({error:"enrollment_required"},403);
 const id=Deno.env.get("MUX_TOKEN_ID"),secret=Deno.env.get("MUX_TOKEN_SECRET"),kid=Deno.env.get("MUX_SIGNING_KEY")?.trim(),raw=Deno.env.get("MUX_PRIVATE_KEY")?.trim();
 if(!id||!secret||!kid||!raw)return reply({error:"video_configuration_pending"},503);
 const assetId=assets[body.chapter-1];
 const res=await fetch("https://api.mux.com/video/v1/assets/"+encodeURIComponent(assetId),{headers:{Authorization:"Basic "+btoa(id+":"+secret)}});
 if(!res.ok)return reply({error:"video_unavailable"},502);
 const a=(await res.json()).data;
 const p=a?.playback_ids?.find((p:{policy:string,id:string})=>p.policy==="signed");
 if(a?.id!==assetId||a.status!=="ready"||!p)return reply({error:"private_video_not_ready"},409);
 const pem=raw.includes("-----BEGIN")?raw.replaceAll("\\n","\n"):atob(raw.replace(/\s/g,""));
 const key=createPrivateKey(pem);
 const url=new URL("https://player.mux.com/"+encodeURIComponent(p.id));
 for(const [name,aud] of [["playback-token","v"],["thumbnail-token","t"],["storyboard-token","s"]]){
 const input=b64(JSON.stringify({alg:"RS256",typ:"JWT",kid}))+"."+b64(JSON.stringify({sub:p.id,aud,exp}));
 url.searchParams.set(name,input+"."+sign("RSA-SHA256",new TextEncoder().encode(input),key).toString("base64url"));
 }
 return reply({url:url.toString(),expiresAt:exp});
 }catch{return reply({error:"request_failed"},500);}
});
