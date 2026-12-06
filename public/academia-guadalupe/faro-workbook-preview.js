// Versioned Faro workbook; persistence is enabled only for enrolled students.
import {faroPdfAnswers,makeFaroAnswersPdf} from './faro-respuestas-pdf.js';

export function renderFaroWorkbook(ch,storage=null){
 const node=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x};
 const panel=node("section");panel.className="workbook-panel";
 panel.append(node("h3",ch.activity),node("p",storage?"Tu cuaderno privado. Puedes guardar tus respuestas y retomarlas después.":"Vista previa interactiva. Tus respuestas no se guardan. Puedes omitir preguntas y copiar tus reflexiones."));
 const fields=[];
 function field(label,type="textarea",target=panel,visibleLabel=label){
  const wrap=node("label",visibleLabel),input=node(type==="textarea"?"textarea":"input");
  if(type==="textarea"){input.rows=2;input.className="mujer-question-answer"}else input.type=type;
  wrap.append(input);target.append(wrap);fields.push({label,input});return input;
 }
 function rating(label,target,visibleLabel){const input=field(label,"number",target,visibleLabel);input.min="1";input.max="10";input.step="1";input.placeholder="—";return input}
 if(ch.n===1){
  const section=node("details"),grid=node("div"),hint=node("p","Indica cuánta energía requiere cada rol, del 1 al 10. Puedes dejarlo en blanco.");
  section.className="faro-workbook-ratings";grid.className="faro-rating-rows";
  const summary=node("summary","Valora tus roles (opcional)");
  hint.id="faro-rating-scale";section.append(summary,hint,grid);panel.append(section);
  for(const name of ["Madre","Pareja","Hija","Profesional","Emprendedora","Amiga","Cuidadora","Identidad personal","Otro"]){
   const input=rating("Energía que demanda: "+name+" (1–10, opcional)",grid,name);
   input.setAttribute("aria-describedby",hint.id);
  }
  panel.append(node("h4","Reflexiona"));
 }
 if(ch.n===4)rating("Convicción en la creencia elegida (1–10)");
 if(ch.n===5)rating("Intensidad de la emoción elegida (1–10)");
 if(ch.n===6)for(let i=1;i<=3;i++)for(const label of ["Etapa o acontecimiento","Aprendizaje","Fortalezas y apoyos"])field("Momento "+i+" · "+label);
 if(ch.n===7)for(const label of ["Tiempo","Energía","Espacio personal","Emociones","Privacidad","Decisiones"])rating("Respeto percibido de mis límites: "+label);
 if(ch.n===9)for(let i=1;i<=3;i++){field("Alternativa "+i);field("Beneficios y dificultades de la alternativa "+i);rating("Congruencia de la alternativa "+i);rating("Viabilidad de la alternativa "+i)}
 if(ch.n===11){
  const dimensions=ch.dimensions||[],inputs=dimensions.map(label=>rating(label));
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 340 340");svg.setAttribute("role","img");svg.setAttribute("aria-label","Rueda de satisfacción personal");svg.style.width="100%";svg.style.maxWidth="420px";
  const polar=(i,r)=>[170+r*Math.cos(-Math.PI/2+i*2*Math.PI/dimensions.length),170+r*Math.sin(-Math.PI/2+i*2*Math.PI/dimensions.length)];
  const draw=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));svg.append(e);return e};
  const paint=()=>{svg.replaceChildren();for(const r of [22,44,66,88,110])draw("polygon",{points:dimensions.map((_,i)=>polar(i,r).join(",")).join(" "),fill:"none",stroke:"#a5b7ae"});inputs.forEach((input,i)=>{const [x,y]=polar(i,110);draw("line",{x1:170,y1:170,x2:x,y2:y,stroke:"#a5b7ae"});const [lx,ly]=polar(i,134);draw("text",{x:lx,y:ly,"text-anchor":"middle","font-size":12,fill:"currentColor"}).textContent=String(i+1);if(input.value&&input.validity.valid){const [px,py]=polar(i,Number(input.value)*11);draw("line",{x1:170,y1:170,x2:px,y2:py,stroke:"#638d79","stroke-width":4});draw("circle",{cx:px,cy:py,r:4,fill:"#234e43"})}});if(inputs.every(x=>x.value&&x.validity.valid))draw("polygon",{points:inputs.map((x,i)=>polar(i,Number(x.value)*11).join(",")).join(" "),fill:"#638d79","fill-opacity":".22",stroke:"#638d79"})};
  inputs.forEach(x=>x.addEventListener("input",paint));panel.append(svg);paint();panel.append(node("p",dimensions.map((d,i)=>(i+1)+". "+d).join(" · ")));
 }
 ch.prompts.forEach(q=>field(q));
 if(ch.n===12&&ch.plan){for(let i=1;i<=3;i++)for(const label of ch.plan.fields)field("Compromiso "+i+" · "+label);for(const cp of ch.plan.checkpoints)field("Día "+cp.day+" · "+cp.focus);const days=node("div");days.className="faro-days";for(let i=1;i<=30;i++){const label=node("label","Día "+i+" "),input=node("input");input.type="checkbox";label.append(input);days.append(label);fields.push({label:"Práctica día "+i,input})}panel.append(days)}
 const status=node("p"),exports=node("div"),copy=node("button","Copiar mis reflexiones");copy.type="button";copy.className="btn";
 status.setAttribute("role","status");exports.className="faro-workbook-actions";exports.append(copy);
 copy.onclick=async()=>{if(fields.some(f=>!f.input.validity.valid)){status.textContent="Revisa las valoraciones: deben estar entre 1 y 10.";return}const output=[ch.title,...fields.map(({label,input})=>label+": "+(input.type==="checkbox"?(input.checked?"Sí":"No"):input.value))].join("\n\n");try{await navigator.clipboard.writeText(output);status.textContent="Reflexiones copiadas."}catch{status.textContent="No se pudo copiar. Selecciona tus respuestas manualmente."}};
 if(storage){
  const save=node("button","Guardar borrador"),complete=node("button","Terminar actividad"),saveActions=node("div");
  save.type=complete.type="button";save.className="btn";complete.className="btn primary";
  saveActions.className="faro-workbook-actions";saveActions.append(complete,save);
  const download=node("button","Descargar respuestas en PDF");download.type="button";download.className="btn";
  exports.prepend(download);copy.classList.add("faro-copy-action");
  panel.append(saveActions,exports,status);
  let loaded=false,busy=false,dirty=false,exporting=false;
  const lock=value=>{for(const f of fields)f.input.disabled=value;save.disabled=complete.disabled=copy.disabled=value;download.disabled=value||exporting};
  download.onclick=async()=>{
   if(!loaded||busy||exporting)return;
   const answers=faroPdfAnswers(fields);
   if(!answers.length){status.textContent="Escribe una respuesta para descargar tu PDF.";return;}
   exporting=true;download.disabled=true;status.textContent="Preparando tu PDF…";
   try{
    const blob=await makeFaroAnswersPdf({title:ch.title,activity:ch.activity,answers});
    const url=URL.createObjectURL(blob),link=node("a");
    link.href=url;link.download=ch.n===13?"la-mujer-del-faro-evaluacion-final.pdf":"la-mujer-del-faro-capitulo-"+String(ch.n).padStart(2,"0")+".pdf";
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    if(status.textContent==="Preparando tu PDF…")status.textContent="PDF listo. Revisa tus descargas.";
   }catch{if(status.textContent==="Preparando tu PDF…")status.textContent="No se pudo generar el PDF. Intenta de nuevo.";}
   finally{exporting=false;download.disabled=busy;}
  };
  lock(true);status.textContent="Recuperando tu cuaderno privado…";
  const snapshot=()=>({version:2,fields:fields.map(({label,input})=>({label,value:input.type==="checkbox"?input.checked:input.value}))});
  for(const {input} of fields)input.addEventListener("input",()=>{dirty=true;status.textContent="Cambios sin guardar."});
  window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});
  storage.load().then(row=>{
   if(row){if(row.response?.version!==2||!Array.isArray(row.response.fields))throw Error("Formato no compatible");const previous=new Map(row.response.fields.map(f=>[f.label,f.value]));for(const {label,input} of fields){const v=previous.get(label);if(input.type==="checkbox")input.checked=v===true;else if(typeof v==="string")input.value=v;input.dispatchEvent(new Event("input"))}}
   dirty=false;loaded=true;status.textContent=row?"Cuaderno recuperado · "+(row.status==="completed"?"Terminada":"Borrador"):"Tu cuaderno está listo.";lock(false);
  }).catch(()=>{status.textContent="No se pudo recuperar tu cuaderno. Recarga antes de editar para proteger tus respuestas."});
  const persist=async next=>{if(!loaded||busy)return;const invalid=fields.find(f=>!f.input.validity.valid)?.input;if(invalid){const section=invalid.closest("details");if(section)section.open=true;invalid.focus();status.textContent="Revisa las valoraciones del 1 al 10.";return}if(next==="completed"&&!fields.some(f=>f.input.type!=="checkbox"&&f.input.value.trim())){status.textContent="Escribe al menos una reflexión antes de terminar.";return}busy=true;lock(true);status.textContent="Guardando…";try{await storage.save(snapshot(),next);dirty=false;status.textContent=next==="completed"?"Actividad terminada y guardada.":"Borrador guardado."}catch{status.textContent="No se guardaron los cambios. Intenta nuevamente."}finally{busy=false;lock(false)}};
  save.onclick=()=>persist("draft");complete.onclick=()=>persist("completed");
 }else panel.append(exports,status);
 return panel;
}
