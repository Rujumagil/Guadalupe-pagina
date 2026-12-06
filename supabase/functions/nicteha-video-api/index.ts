import { createPrivateKey, sign } from "node:crypto";
const b64url = (s: string) => btoa(s).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
function playbackToken(playbackId:string,aud:string) {
 const kid=Deno.env.get("MUX_SIGNING_KEY")?.trim();
 const raw=Deno.env.get("MUX_PRIVATE_KEY")?.trim();
 if(!kid||!raw)throw Error("signing_configuration_pending");
 const pem=raw.includes("-----BEGIN")?raw.replaceAll("\\n","\n"):atob(raw.replace(/\s/g,""));
 const key=createPrivateKey(pem);
 const header=b64url(JSON.stringify({alg:"RS256",typ:"JWT",kid}));
 const payload=b64url(JSON.stringify({sub:playbackId,aud,exp:Math.floor(Date.now()/1000)+3600}));
 const input=header+"."+payload;
 return input+"."+sign("RSA-SHA256",new TextEncoder().encode(input),key).toString("base64url");
}
const origins = new Set(["https://guadalupegomezpezuela.com","https://www.guadalupegomezpezuela.com"]);
Deno.serve(async (req: Request) => {
 const origin=req.headers.get("Origin") || "";
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":origins.has(origin)?origin:"","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!origins.has(origin))return reply({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 try {
 const auth=req.headers.get("Authorization")||"";
 if(!auth.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const admin=Deno.env.get("NICTEHA_ADMIN_USER_ID");
 const key=Deno.env.get("SUPABASE_ANON_KEY");
 const base=Deno.env.get("SUPABASE_URL");
 if(!admin||!key||!base)return reply({error:"admin_configuration_pending"},503);
 const check=await fetch(base+"/auth/v1/user",{headers:{apikey:key,Authorization:auth}});
 if(!check.ok)return reply({error:"unauthorized"},401);
 const user=await check.json();
 if(user.id!==admin)return reply({error:"forbidden"},403);
 const id=Deno.env.get("MUX_TOKEN_ID"),secret=Deno.env.get("MUX_TOKEN_SECRET");
 if(!id||!secret)return reply({error:"mux_configuration_pending"},503);
 const mux=async(path:string,init:RequestInit={})=>fetch("https://api.mux.com/video/v1/"+path,{...init,headers:{Authorization:"Basic "+btoa(id+":"+secret),"Content-Type":"application/json"}});
 const body=await req.json();
 if(body.action==="check"){
 const res=await mux("assets?limit=1");
 return reply({connected:res.ok,provider:"mux"},res.ok?200:502);
 }
 if(body.action==="list"){
 const page=Number(body.page??1);
 if(!Number.isSafeInteger(page)||page<1||page>1000)return reply({error:"invalid_page"},400);
 const res=await mux("assets?limit=25&page="+page);
 if(!res.ok)return reply({error:"mux_list_failed"},502);
 const {data}=await res.json();
 return reply({assets:data.map((a:any)=>({id:a.id,title:a.meta?.title||a.passthrough||a.id,status:a.status,duration:a.duration??null,private:Boolean(a.playback_ids?.some((p:any)=>p.policy==="signed"))})),hasMore:data.length===25});
 }
 if(body.action==="preview"){
 if(typeof body.assetId!=="string"||!/^[A-Za-z0-9_-]{1,150}$/.test(body.assetId))return reply({error:"invalid_id"},400);
 const res=await mux("assets/"+encodeURIComponent(body.assetId));
 if(!res.ok)return reply({error:"asset_not_found"},404);
 const a=(await res.json()).data;
 const p=a.playback_ids?.find((p:any)=>p.policy==="signed");
 if(a.status!=="ready"||!p)return reply({error:"private_video_not_ready"},409);
 try{
 const url=new URL("https://player.mux.com/"+encodeURIComponent(p.id));
 for(const [name,aud] of [["playback-token","v"],["thumbnail-token","t"],["storyboard-token","s"]])url.searchParams.set(name,playbackToken(p.id,aud));
 return reply({url:url.toString()});
 }catch{return reply({error:"signing_configuration_invalid"},503);}
 }
 if(body.action==="upload"){
 const title=typeof body.title==="string"?body.title.trim():"";
 if(!origins.has(origin)||title.length<3||title.length>160)return reply({error:"invalid_parameters"},400);
 const res=await mux("uploads",{method:"POST",body:JSON.stringify({cors_origin:origin,timeout:3600,new_asset_settings:{playback_policies:["signed"],video_quality:"basic",passthrough:title,meta:{title}}})});
 if(!res.ok)return reply({error:"mux_upload_creation_failed"},502);
 const {data}=await res.json();
 return reply({uploadId:data.id,url:data.url},201);
 }
 if(body.action==="status"){
 if(typeof body.uploadId!=="string"||!/^[A-Za-z0-9_-]{1,150}$/.test(body.uploadId))return reply({error:"invalid_id"},400);
 const res=await mux("uploads/"+encodeURIComponent(body.uploadId));
 if(!res.ok)return reply({error:"mux_status_failed"},502);
 const {data}=await res.json();
 if(!data.asset_id)return reply({status:data.status});
 const asset=await mux("assets/"+encodeURIComponent(data.asset_id));
 if(!asset.ok)return reply({error:"mux_asset_status_failed"},502);
 const a=(await asset.json()).data;
 return reply({status:a.status,assetId:a.id,duration:a.duration??null});
 }
 return reply({error:"unknown_action"},400);
 } catch {return reply({error:"request_failed"},500);}
});