const base="https://ylvwfmcbbfaaeyadndhn.supabase.co",key="sb_publishable_HIHNWZnB_oe2Fgp6qfwzJw_X_uio7sL";
const $=s=>document.querySelector(s);let session=null,uploadId=null,blockedHost="";
window.addEventListener("securitypolicyviolation",e=>{if(e.effectiveDirective==="connect-src"){try{blockedHost=new URL(e.blockedURI).hostname;}catch{blockedHost="destino externo";}}});
const message=s=>$("#status").textContent=s;
async function json(url,options){const r=await fetch(url,options);const j=await r.json();if(!r.ok)throw Error(j.error||"HTTP "+r.status);return j;}
function api(action,extra={}){return json(base+"/functions/v1/nicteha-video-api",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action,...extra})});}
$("#loginForm").onsubmit=async e=>{e.preventDefault();$("#loginButton").disabled=true;try{const d=new FormData(e.target);session=await json(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email:d.get("email"),password:d.get("password")})});e.target.reset();await api("check");$("#loginPanel").hidden=true;$("#videoPanel").hidden=false;message("Conexión Mux verificada.");$("#libraryPanel").hidden=false;await refreshLibrary();}catch(err){session=null;message("Acceso o conexión no disponible: "+err.message);}finally{$("#loginButton").disabled=false;}};
$("#videoForm").onsubmit=async e=>{e.preventDefault();$("#uploadButton").disabled=true;$("#logoutButton").disabled=true;try{const d=new FormData(e.target),file=d.get("video");if(!(file instanceof File)||!file.size||file.size>2*1024**3)throw Error("Selecciona un archivo de hasta 2 GB.");const ticket=await api("upload",{title:d.get("title")});uploadId=ticket.uploadId;blockedHost="";const host=new URL(ticket.url).hostname;const progress=$("#uploadProgress");progress.hidden=false;progress.value=0;await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open("PUT",ticket.url);x.upload.onprogress=ev=>{if(ev.lengthComputable)progress.value=100*ev.loaded/ev.total;};x.onload=()=>x.status>=200&&x.status<300?resolve():reject(Error("Carga HTTP "+x.status));x.onerror=()=>setTimeout(()=>reject(Error(blockedHost?"Bloqueo CSP: "+blockedHost:"Carga interrumpida (red o CORS): "+host+" | ID: "+uploadId)),200);x.send(file);});message("Archivo recibido. ID de carga: "+uploadId);const status=await api("status",{uploadId});message("Estado: "+status.status+" | ID de carga: "+uploadId+(status.assetId?" | Video: "+status.assetId:"")+" | No publicado.");await refreshLibrary();}catch(err){message("Error: "+err.message);}finally{$("#uploadButton").disabled=false;$("#logoutButton").disabled=false;}};
$("#logoutButton").onclick=()=>{session=null;uploadId=null;libraryEpoch++;closePreview();$("#libraryPanel").hidden=true;$("#assetList").replaceChildren();$("#libraryStats").replaceChildren();$("#videoPanel").hidden=true;$("#loginPanel").hidden=false;message("Sesión cerrada.");};
let page=1,libraryEpoch=0,previewEpoch=0;
function closePreview(){previewEpoch++;$("#previewFrame").replaceChildren();$("#closePreview").hidden=true;}
async function refreshLibrary(){
 const epoch=++libraryEpoch;
 try{
 const data=await api("list",{page});
 if(epoch!==libraryEpoch||!session)return;
 const list=$("#assetList");list.replaceChildren();
 const rows=data.assets;
 $("#libraryStats").textContent="Página "+page+" · "+rows.length+" videos · "+Math.round(rows.reduce((n,a)=>n+(Number(a.duration)||0),0)/60*10)/10+" minutos en esta página";
 $("#prevPage").disabled=page<=1;$("#nextPage").disabled=!data.hasMore;
 if(!rows.length)list.textContent="No hay videos en esta página.";
 for(const a of rows){
 const row=document.createElement("div");row.className="asset-row";
 const name=document.createElement("strong");name.textContent=a.title;row.append(name);
 const desc=document.createElement("p");desc.textContent=(a.status==="ready"?"Listo":a.status==="preparing"?"Procesando":a.status)+" · "+(a.duration==null?"Duración pendiente":Math.floor(a.duration/60)+":"+String(Math.floor(a.duration%60)).padStart(2,"0"))+" · "+(a.private?"Privado":"Sin reproducción firmada");row.append(desc);
 const btn=document.createElement("button");btn.type="button";btn.textContent="Vista previa privada";btn.disabled=a.status!=="ready"||!a.private;
 btn.onclick=async()=>{closePreview();const id=previewEpoch;btn.disabled=true;try{const result=await api("preview",{assetId:a.id});if(id!==previewEpoch||!session)return;const url=new URL(result.url);if(url.origin!=="https://player.mux.com")throw Error("Reproductor inválido");const iframe=document.createElement("iframe");iframe.title="Vista previa de video";iframe.referrerPolicy="no-referrer";iframe.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";iframe.allowFullscreen=true;iframe.src=url.href;$("#previewFrame").replaceChildren(iframe);$("#closePreview").hidden=false;}catch(e){message("Vista previa: "+e.message);}finally{btn.disabled=false;}};
 row.append(btn);list.append(row);
 }
 }catch(e){if(epoch===libraryEpoch)message("Biblioteca: "+e.message);}
}
$("#refreshLibrary").onclick=refreshLibrary;
$("#prevPage").onclick=()=>{if(page>1){page--;refreshLibrary();}};
$("#nextPage").onclick=()=>{page++;refreshLibrary();};
$("#closePreview").onclick=closePreview;
