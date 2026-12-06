const base="https://ylvwfmcbbfaaeyadndhn.supabase.co",key="sb_publishable_HIHNWZnB_oe2Fgp6qfwzJw_X_uio7sL";
const $=s=>document.querySelector(s);let session=null,uploadId=null,blockedHost="";
window.addEventListener("securitypolicyviolation",e=>{if(e.effectiveDirective==="connect-src"){try{blockedHost=new URL(e.blockedURI).hostname;}catch{blockedHost="destino externo";}}});
const message=s=>$("#status").textContent=s;
async function json(url,options){const r=await fetch(url,options);const j=await r.json();if(!r.ok)throw Error(j.error||"HTTP "+r.status);return j;}
function api(action,extra={}){return json(base+"/functions/v1/nicteha-video-api",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({action,...extra})});}
$("#loginForm").onsubmit=async e=>{e.preventDefault();$("#loginButton").disabled=true;try{const d=new FormData(e.target);session=await json(base+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email:d.get("email"),password:d.get("password")})});e.target.reset();await api("check");$("#loginPanel").hidden=true;$("#videoPanel").hidden=false;message("Conexión Mux verificada.");$("#libraryPanel").hidden=false;await refreshLibrary();}catch(err){session=null;message("Acceso o conexión no disponible: "+err.message);}finally{$("#loginButton").disabled=false;}};
$("#videoForm").onsubmit=async e=>{e.preventDefault();$("#uploadButton").disabled=true;$("#logoutButton").disabled=true;try{const d=new FormData(e.target),file=d.get("video");if(!(file instanceof File)||!file.size||file.size>2*1024**3)throw Error("Selecciona un archivo de hasta 2 GB.");const ticket=await api("upload",{title:d.get("title")});uploadId=ticket.uploadId;blockedHost="";const host=new URL(ticket.url).hostname;const progress=$("#uploadProgress");progress.hidden=false;progress.value=0;await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open("PUT",ticket.url);x.upload.onprogress=ev=>{if(ev.lengthComputable)progress.value=100*ev.loaded/ev.total;};x.onload=()=>x.status>=200&&x.status<300?resolve():reject(Error("Carga HTTP "+x.status));x.onerror=()=>setTimeout(()=>reject(Error(blockedHost?"Bloqueo CSP: "+blockedHost:"Carga interrumpida (red o CORS): "+host+" | ID: "+uploadId)),200);x.send(file);});message("Archivo recibido. ID de carga: "+uploadId);const status=await api("status",{uploadId});message("Estado: "+status.status+" | ID de carga: "+uploadId+(status.assetId?" | Video: "+status.assetId:"")+" | No publicado.");await refreshLibrary();}catch(err){message("Error: "+err.message);}finally{$("#uploadButton").disabled=false;$("#logoutButton").disabled=false;}};
$("#logoutButton").onclick=()=>{session=null;uploadId=null;libraryEpoch++;closePreview();$("#libraryPanel").hidden=true;$("#assetList").replaceChildren();$("#faroAssociationOutput").replaceChildren();$("#libraryStats").replaceChildren();$("#videoPanel").hidden=true;$("#loginPanel").hidden=false;message("Sesión cerrada.");};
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

const faroChapters=[{"chapter":1,"title":"La mujer y sus múltiples roles"},{"chapter":2,"title":"Reconectando con la esencia femenina"},{"chapter":3,"title":"Las heridas emocionales de la mujer"},{"chapter":4,"title":"Las creencias que limitan el poder femenino"},{"chapter":5,"title":"El poder de las emociones"},{"chapter":6,"title":"Sanando la historia personal"},{"chapter":7,"title":"El poder de poner límites"},{"chapter":8,"title":"Reconectando con tu propósito de vida"},{"chapter":9,"title":"El poder de la mujer consciente"},{"chapter":10,"title":"La resiliencia femenina"},{"chapter":11,"title":"Crear una vida en equilibrio"},{"chapter":12,"title":"Renacer, vivir desde la conciencia plena"}];
const normalizedTitle=value=>String(value||"").normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("es");
async function exportFaroAssociations(button){
 const epoch=libraryEpoch;button.disabled=true;$("#faroAssociationOutput").replaceChildren();
 try{
  const assets=[];let p=1;
  for(;p<=100;p++){
   const result=await api("list",{page:p});
   if(epoch!==libraryEpoch||!session)return;
   assets.push(...result.assets);
   if(!result.hasMore)break;
  }
  if(p>100)throw Error("Biblioteca demasiado extensa; no se generó el mapa.");
  const mapping=faroChapters.map(ch=>{
   const matches=assets.filter(a=>normalizedTitle(a.title)===normalizedTitle(ch.title));
   if(matches.length!==1)throw Error("Capítulo "+ch.chapter+": se requiere exactamente un video con el título oficial.");
   const a=matches[0];
   if(a.status!=="ready"||!a.private||typeof a.id!=="string"||!/^[A-Za-z0-9_-]{1,150}$/.test(a.id))throw Error("Capítulo "+ch.chapter+": activo privado no disponible.");
   return {...ch,assetId:a.id,duration:a.duration};
  });
  if(new Set(mapping.map(a=>a.assetId)).size!==12)throw Error("Identificadores duplicados.");
  const output=document.createElement("textarea");output.readOnly=true;output.rows=12;output.value=JSON.stringify({course:"la-mujer-del-faro",assets:mapping},null,2);output.setAttribute("aria-label","Mapa de activos Mux para La Mujer del Faro");output.style.width="100%";
  $("#faroAssociationOutput").replaceChildren(output);output.focus();output.select();
  message("12 asociaciones verificadas. Copia el mapa para configurar la reproducción en el servidor. No contiene claves ni tokens.");
 }catch(e){if(epoch===libraryEpoch)message("Asociación Faro: "+e.message);}
 finally{button.disabled=false;}
}
function setupFaroAssociation(){
 const panel=$("#libraryPanel"),button=document.createElement("button"),output=document.createElement("div");
 button.type="button";button.className="secondary";button.textContent="Generar mapa de 12 capítulos del Faro";output.id="faroAssociationOutput";
 button.onclick=()=>exportFaroAssociations(button);
 $("#refreshLibrary").after(button,output);
}
setupFaroAssociation();
