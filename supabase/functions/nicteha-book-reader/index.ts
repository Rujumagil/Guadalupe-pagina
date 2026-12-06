import {createClient} from "npm:@supabase/supabase-js@2.49.4";
const base="https://qwxydjotwhniahaovrff.supabase.co", key="sb_publishable_17NekbDHp_ssL_Pf-CnqPg_v0acxqn3", workspace="b4d3f140-3f81-4a75-a5ac-263333a58730";
const books:Record<string,{folder:string,total:number}>={"f5d13ef5-4e41-4d12-8ddc-8c2107a91a01":{folder:"libro-cuentos-sanar",total:84},"f5d13ef5-4e41-4d12-8ddc-8c2107a91a02":{folder:"libro-mujer-faro",total:67}};
Deno.serve(async req=>{
 const origin=req.headers.get("origin")||"";
 const allowed=["https://guadalupegomezpezuela.com","https://www.guadalupegomezpezuela.com"];
 const headers={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Origin":allowed.includes(origin)?origin:"","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!allowed.includes(origin))return reply({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 try{
 const auth=req.headers.get("authorization")||"";
 if(!/^Bearer [^\s]+$/.test(auth))return reply({error:"unauthorized"},401);
 const h={apikey:key,Authorization:auth};
 const u=await fetch(base+"/auth/v1/user",{headers:h});
 if(!u.ok)return reply({error:"unauthorized"},401);
 const user=await u.json();
 if(!user.id||user.is_anonymous)return reply({error:"unauthorized"},401);
 const b=await req.json().catch(()=>null);
 if(!b||typeof b.bookId!=="string"||!Object.hasOwn(books,b.bookId))return reply({error:"invalid_book"},400);
 const book=books[b.bookId];
 if(!Number.isInteger(b.page)||b.page<1||b.page>book.total)return reply({error:"invalid_page"},400);
 const q=(table:string,params:Record<string,string>)=>fetch(base+"/rest/v1/"+table+"?"+new URLSearchParams(params),{headers:h});
 const [catalog,grants]=await Promise.all([q("ggp_academy_books",{select:"id",id:"eq."+b.bookId,workspace_id:"eq."+workspace,status:"eq.published"}),q("ggp_academy_book_grants",{select:"expires_at",book_id:"eq."+b.bookId,student_id:"eq."+user.id,workspace_id:"eq."+workspace})]);
 if(!catalog.ok||!grants.ok)return reply({error:"authorization_unavailable"},503);
 const c=await catalog.json(),g=await grants.json();
 const valid=g.filter((v:{expires_at:string|null})=>v.expires_at===null||Date.parse(v.expires_at)>Date.now());
 if(!c.length||!valid.length)return reply({error:"book_access_required"},403);
 const ttl=Math.min(300,Math.floor(Math.max(...valid.map((v:{expires_at:string|null})=>v.expires_at===null?Infinity:(Date.parse(v.expires_at)-Date.now())/1000))));
 if(ttl<1)return reply({error:"book_access_required"},403);
 const storage=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const pages=[b.page,...(b.page<book.total?[b.page+1]:[])];
 const result=await Promise.all(pages.map(async n=>{const {data,error}=await storage.storage.from("eterni-private").createSignedUrl(book.folder+"/page-"+String(n).padStart(3,"0")+".webp",ttl);if(error||!data?.signedUrl)throw Error("storage");return {page:n,url:data.signedUrl};}));
 return reply({pages:result,total:book.total});
 }catch{return reply({error:"reader_unavailable"},503);}
});