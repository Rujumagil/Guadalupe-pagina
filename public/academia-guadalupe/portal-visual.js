import {make as el,get,add,accessToken} from "./portal-core.js";
import {API_URL,PUBLISHABLE_KEY} from "./config.js";
const bucket="ggp-academy-visual";
const slots={
 welcome:{title:"Banner de bienvenida",width:2400,height:720,fallback:"/images/nicteha-mujer-del-faro.png"},
 legado:{title:"El Legado que Trasciende",width:1280,height:720,fallback:"/images/nicteha-legado-trasciende.webp"},
 faro:{title:"La Mujer del Faro",width:1280,height:720,fallback:"/images/nicteha-mujer-del-faro.png"},
 libros:{title:"Libros de Guadalupe",width:1280,height:720,fallback:"/images/nicteha-libros-guadalupe.webp"},
 ixchel:{title:"Comunidad IXCHEL",width:1280,height:720,fallback:"/images/nicteha-comunidad-ixchel.webp"}
};
const valid=(p,slot)=>typeof p==="string"&&Object.hasOwn(slots,slot)&&p.startsWith(slot+"/")&&/^[a-f0-9-]{36}[.]webp$/.test(p.slice(slot.length+1));
const url=(p,slot="welcome")=>valid(p,slot)?API_URL+"/storage/v1/object/public/"+bucket+"/"+p:slots[slot].fallback;
async function history(slot="welcome"){return get("ggp_academy_visual_images","id,storage_path,created_at,starts_at,ends_at",{slot:"eq."+slot,order:"created_at.desc,id.desc",limit:"100"})}
export async function applyCatalogCover(image,slot){
 if(!Object.hasOwn(slots,slot)||slot==="welcome")return;
 try{const row=active(await history(slot));if(valid(row?.storage_path,slot))image.src=url(row.storage_path,slot)}catch(e){console.warn("Portada personalizada no disponible",e.message)}
}
function active(rows){const now=Date.now();return rows.find(r=>Date.parse(r.starts_at)<=now&&(!r.ends_at||Date.parse(r.ends_at)>now))}
export async function applyWelcomeImage(hero){
 try{const row=active(await history());if(valid(row?.storage_path,"welcome"))hero.style.backgroundImage='linear-gradient(90deg,#172b24ef 0%,#172b24bb 32%,#172b2455 65%,#172b2410 100%),url("'+url(row.storage_path)+'")'}catch(e){console.warn("Banner personalizado no disponible",e.message)}
}
async function crop(file,slot){
 const {width,height}=slots[slot];
 if(!file||!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>20*1024*1024)throw Error("Selecciona JPG, PNG o WebP de hasta 20 MB.");
 const image=await createImageBitmap(file);
 try{if(image.width<width/2||image.height<height/2)throw Error("La imagen debe medir al menos "+width/2+" × "+height/2+" px.");
 const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
 const scale=Math.max(width/image.width,height/image.height),w=image.width*scale,h=image.height*scale;
 canvas.getContext("2d").drawImage(image,(width-w)/2,(height-h)/2,w,h);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.88));
 if(!blob||blob.type!=="image/webp"||blob.size>5242880)throw Error("No se pudo optimizar la imagen.");
 return blob;
 }finally{image.close()}
}
async function upload(blob,slot){
 const path=slot+"/"+crypto.randomUUID()+".webp";
 const res=await fetch(API_URL+"/storage/v1/object/"+bucket+"/"+path,{method:"POST",headers:{apikey:PUBLISHABLE_KEY,Authorization:"Bearer "+await accessToken(),"Content-Type":"image/webp","x-upsert":"false"},body:blob});
 if(!res.ok)throw Error("No se pudo subir la imagen ("+res.status+").");
 return path;
}
export function visualManager(){
 const section=el("section","panel glass");section.id="gestion-visual";
 section.append(el("span","kicker","IDENTIDAD VISUAL"),el("h2","","Gestión visual"),el("p","","Personaliza cada sección por separado. Solo imágenes decorativas, nunca documentos privados."));
 const nav=el("div","hero-actions"),panel=el("div");let selected="welcome",dispose=()=>{};
 const buttons=[];
 for(const [slot,config] of Object.entries(slots)){const button=el("button","btn",config.title);button.type="button";button.onclick=()=>show(slot);nav.append(button);buttons.push([slot,button])}
 function show(slot){dispose();selected=slot;for(const [key,button] of buttons){button.classList.toggle("primary",key===slot);button.setAttribute("aria-pressed",String(key===slot))}const editor=visualEditor(slot);panel.replaceChildren(editor.section);dispose=editor.dispose}
 section.append(nav,panel);show(selected);return section;
}
function visualEditor(slot){
 const config=slots[slot],fallback=config.fallback;
 const section=el("section","panel glass");
 section.append(el("h3","",config.title),el("p","",config.width+" × "+config.height+" px · Recorte automático centrado."));
 const current=el("img");current.alt="Banner activo";current.src=fallback;current.onerror=()=>{if(current.getAttribute("src")!=="/images/guadalupe-trayectoria.webp")current.src="/images/guadalupe-trayectoria.webp";else{current.hidden=true;message.textContent="No se pudo cargar el banner activo."}};current.style.cssText="display:block;width:100%;aspect-ratio:"+config.width+"/"+config.height+";object-fit:cover;border-radius:12px";
 const preview=el("img");preview.alt="Vista previa del recorte";preview.hidden=true;preview.style.cssText="width:100%;aspect-ratio:"+config.width+"/"+config.height+";object-fit:cover;border-radius:12px";
 const form=el("form","form-grid"),input=el("input");input.type="file";input.accept="image/jpeg,image/png,image/webp";
 const date=el("input");date.type="datetime-local";const end=el("input");end.type="datetime-local";
 const startLabel=el("label","","Inicio opcional (hora local)");startLabel.append(date);const endLabel=el("label","","Fin opcional (hora local)");endLabel.append(end);
 const save=el("button","btn primary","Publicar imagen");save.type="submit";save.disabled=true;
 const restore=el("button","btn","Restaurar imagen original");restore.type="button";restore.disabled=true;
 const message=el("p","");message.setAttribute("role","status");const list=el("div","list-rows");
 let blob=null,objectUrl=null,ready=false,revision=0,busy=false;
 preview.onerror=()=>{save.disabled=true;message.textContent="No se pudo mostrar la vista previa. Vuelve a seleccionar el archivo."};
 const refresh=async()=>{const rows=await history(slot);current.hidden=false;current.src=url(active(rows)?.storage_path,slot);list.replaceChildren();for(const r of rows.slice(0,10)){const line=el("div","list-row"),label=el("span","",new Date(r.created_at).toLocaleString("es-MX")+" · "+(r.storage_path?"Imagen":"Original"));const reuse=el("button","btn small","Publicar esta versión");reuse.type="button";reuse.onclick=async()=>{if(busy)return;busy=true;try{await add("ggp_academy_visual_images",{slot,storage_path:r.storage_path});await refresh();message.textContent="Versión publicada."}catch(e){message.textContent=e.message}finally{busy=false}};line.append(label,reuse);list.append(line)}ready=true;restore.disabled=false;save.disabled=!blob};
 input.onchange=async()=>{const v=++revision;blob=null;save.disabled=true;preview.hidden=true;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}try{const next=await crop(input.files[0],slot);if(v!==revision)return;blob=next;objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;preview.hidden=false;save.disabled=!ready;message.textContent="Recorte centrado listo: "+config.width+" × "+config.height+" px."}catch(e){if(v===revision)message.textContent=e.message}};
 form.onsubmit=async e=>{e.preventDefault();if(!ready||!blob||busy)return;busy=true;save.disabled=true;input.disabled=true;try{const starts=date.value?new Date(date.value):new Date(),ends=end.value?new Date(end.value):null;if(ends&&ends<=starts)throw Error("El fin debe ser posterior al inicio.");const storage_path=await upload(blob,slot);await add("ggp_academy_visual_images",{slot,storage_path,starts_at:starts.toISOString(),ends_at:ends?.toISOString()||null});await refresh();message.textContent="Imagen guardada. Se mostrará durante la vigencia indicada."}catch(e){message.textContent=e.message}finally{busy=false;input.disabled=false;save.disabled=!ready||!blob}};
 restore.onclick=async()=>{if(!ready||busy)return;busy=true;restore.disabled=true;try{await add("ggp_academy_visual_images",{slot,storage_path:null});await refresh();message.textContent="Imagen original restaurada."}catch(e){message.textContent=e.message}finally{busy=false;restore.disabled=!ready}};
 form.append(input,preview,startLabel,endLabel,save);section.append(current,form,restore,message,el("h3","","Historial reciente"),list);
 refresh().catch(()=>{message.textContent="Gestión visual pendiente de activar en la base de datos."});return {section,dispose:()=>{revision++;if(objectUrl)URL.revokeObjectURL(objectUrl)}};
}
