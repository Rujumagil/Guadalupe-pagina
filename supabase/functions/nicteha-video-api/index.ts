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
 if(body.action==="upload"){
 const title=typeof body.title==="string"?body.title.trim():"";
 if(!origins.has(origin)||title.length<3||title.length>160)return reply({error:"invalid_parameters"},400);
 const res=await mux("uploads",{method:"POST",body:JSON.stringify({cors_origin:origin,timeout:3600,new_asset_settings:{playback_policies:["signed"],video_quality:"basic",passthrough:title}})});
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