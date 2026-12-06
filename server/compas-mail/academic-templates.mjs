// Server-only rendering. Does not send mail or authorize events.
const origin = "https://guadalupegomezpezuela.com";
const campus = origin + "/academia-guadalupe/";
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function required(s){if(typeof s!=="string"||!s.trim())throw Error("Missing required text");return s.trim();}
const catalog = Object.freeze({
 academy_welcome:["¡Te damos la bienvenida a Academia Nicté Ha!","Hoy comienza una nueva etapa","Explora tus cursos, libros, actividades y progreso a tu propio ritmo.","Entrar a mi academia","inicio.html"],
 faro_welcome:["Bienvenida a La Mujer del Faro","Reconoce tu propia luz","Explora los 12 capítulos y realiza tus actividades a tu propio ritmo.","Explorar mi taller","mi-curso.html"],
 legado_welcome:["Bienvenida al Programa Legado","Comienza a construir tu legado","Consulta los materiales y actividades correspondientes a tu inscripción.","Explorar mi programa","mi-curso.html"],
 coaching_welcome:["Bienvenida a la Certificación en Coaching","Comienza tu formación profesional","Consulta la información de tu generación y los materiales correspondientes a tu inscripción.","Consultar mi formación","mi-curso.html"],
 book_acquired:["Tu nuevo libro te espera","Una nueva historia te espera","Ya tienes acceso a un nuevo libro en tu biblioteca digital.","Ir a mi biblioteca","libros.html"],
 learning_reminder:["Tu camino de aprendizaje te espera","Cada pequeño paso cuenta","Puedes retomar tu aprendizaje desde donde lo dejaste.","Continuar mi aprendizaje","mi-curso.html"],
 course_completed:["¡Felicidades por completar tu curso!","¡Lo has logrado!","Celebramos tu dedicación y el tiempo que has invertido en tu crecimiento.","Explorar mi academia","inicio.html"],
 ixchel_invite:["Descubre Comunidad IXCHEL","Un espacio para encontrarnos","Te invitamos a conocer un espacio de conexión, reflexión y crecimiento personal.","Conocer la comunidad","comunidad.html"]
});
export const eventTypes=Object.freeze(Object.keys(catalog));
export function renderMail(event,data={}){
 if(!Object.hasOwn(catalog,event))throw Error("Unknown mail event");
 const [subject,title,body,cta,path]=catalog[event];
 if(event==="ixchel_invite"||event==="learning_reminder"){
  if(data.communicationConsent!==true)throw Error("Consent required");
  if(event==="ixchel_invite"&&data.isMember!==false)throw Error("Membership exclusion required");
 }
 let details=[];
 if(event==="book_acquired")details.push(required(data.bookTitle));
 if(event==="learning_reminder"){
  const p=data.progress;
  if(!Number.isFinite(p)||p<0||p>=100)throw Error("Invalid progress");
  details.push(required(data.courseTitle), "Tu progreso: "+Math.round(p)+"%");
 }
 if(event==="course_completed"){
  if(data.progress!==100||data.requirementsMet!==true)throw Error("Completion not verified");
  details.push(required(data.courseTitle),"100% completado");
 }
 if(event==="coaching_welcome"&&data.cohortSchedule)details.push(required(data.cohortSchedule));
 const greeting=data.firstName?"Hola, "+String(data.firstName)+":":"¡Hola!";
 const url=campus+path;
 const preference=(event==="ixchel_invite"||event==="learning_reminder")?campus+"perfil.html":"";
 const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f4f1e9;color:#394d40;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellpadding="16" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="28" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px"><tr><td align="center" style="border-bottom:1px solid #ded8c9"><img src="${origin}/images/academia-nicte-ha-logo.webp" alt="Academia Nicté Ha" width="110" style="max-width:100%;height:auto"><p style="font-family:Georgia,serif;font-size:22px">Guadalupe Gómez Pezuela</p></td></tr><tr><td style="line-height:1.7"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px">${esc(title)}</h1><p>${esc(greeting)}</p><p>${esc(body)}</p>${details.length?'<table role="presentation" width="100%" cellpadding="16" style="background:#f4f1e9"><tr><td>'+details.map(esc).join("<br>")+"</td></tr></table>":""}<p style="text-align:center;margin:30px 0"><a href="${url}" style="display:inline-block;background:#394d40;color:white;padding:15px 24px;text-decoration:none;border-radius:6px">${esc(cta)}</a></p><p>Con cariño,<br>Guadalupe Gómez Pezuela</p></td></tr><tr><td align="center" style="background:#f4f1e9;font-size:12px">Academia Nicté Ha<br><a href="${origin}" style="color:#394d40">guadalupegomezpezuela.com</a>${preference?'<p><a href="'+preference+'">Mi perfil</a></p>':""}</td></tr></table></td></tr></table></body></html>`;
 return {subject,html,text:[greeting,title,body,...details,cta+": "+url,"Guadalupe Gómez Pezuela",preference].filter(Boolean).join("\n\n")};
}
