const site="https://guadalupegomezpezuela.com/webinar/";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function approvedMeetingUrl(raw){
 try{
  const u=new URL(raw);
  if(u.protocol!=="https:"||u.username||u.password||u.port)return null;
  if(u.hostname!=="zoom.us"&&!u.hostname.endsWith(".zoom.us")&&u.hostname!=="meet.google.com")return null;
  if(!/^\/(?:j\/\d+|my\/[\w.-]+|[a-z]{3}-[a-z]{4}-[a-z]{3})\/?$/.test(u.pathname))return null;
  return u.href;
 }catch{return null;}
}
export function renderWebinarMail(job){
 const first=String(job.name||"").trim().split(/\s+/)[0].slice(0,60)||"";
 const greeting=first?"Hola, "+first+".":"Hola.";
 const event=String(job.event_name||"Encuentro con Guadalupe");
 const date=new Intl.DateTimeFormat("es-MX",{dateStyle:"full",timeStyle:"short",timeZone:"America/Mexico_City"}).format(new Date(job.starts_at));
 const access=approvedMeetingUrl(job.meeting_url);
 let subject,title,paragraphs,cta;
 switch(job.event_type){
 case "registration_confirmation":
  subject="Tu registro al encuentro está confirmado";title="Bienvenida a tu siguiente capítulo";
  paragraphs=[greeting,"Tu registro para «"+event+"» ha quedado confirmado.","Nos encontraremos el "+date+" (hora de Ciudad de México). Reserva este espacio para ti; los detalles de acceso se comunicarán por los canales oficiales.","Gracias por permitirte explorar nuevas posibilidades."];cta={label:"Consultar el encuentro",url:site};break;
 case "reminder_24h":
  if(!access)throw Error("Approved access link required");
  subject="Mañana nos encontramos: prepara este espacio para ti";title="Falta un día para nuestro encuentro";
  paragraphs=[greeting,"Te espero en «"+event+"». Nuestro encuentro será el "+date+" (hora de Ciudad de México).","Ten a mano una libreta y busca un lugar tranquilo para participar."];cta={label:"Acceso al encuentro",url:access};break;
 case "reminder_1h":
  if(!access)throw Error("Approved access link required");
  subject="Nuestro encuentro comienza pronto";title="Estamos por comenzar";
  paragraphs=[greeting,"En breve iniciaremos «"+event+"». El horario es "+date+" (hora de Ciudad de México).","Utiliza el acceso del encuentro cuando llegue la hora."];cta={label:"Entrar al encuentro",url:access};break;
 case "post_event_thanks":
  subject="Gracias por compartir este encuentro";title="Gracias por estar presente";
  paragraphs=[greeting,"Gracias por acompañarme en «"+event+"». Espero que este espacio te haya invitado a reconocer lo que has aprendido y mirar con claridad tu siguiente paso.","Te propongo dedicar unos minutos a escribir qué te llevas del encuentro y qué acción concreta deseas realizar."];cta={label:"Volver al sitio",url:site};break;
 default:throw Error("Unsupported email");
 }
 const text=[title,...paragraphs,cta.label+": "+cta.url,"Con afecto, Guadalupe Gómez Pezuela","Este mensaje corresponde al encuentro que solicitaste."].join("\n\n");
 const html='<!doctype html><html lang="es"><body style="margin:0;background:#faf9f6;font-family:Arial,sans-serif;color:#202827"><table role="presentation" width="100%"><tr><td align="center" style="padding:24px 10px"><table role="presentation" width="100%" style="max-width:600px;background:#fff;border:1px solid #dce6e0;border-radius:14px;overflow:hidden"><tr><td style="background:#315f59;color:#fff;padding:24px"><img src="https://guadalupegomezpezuela.com/images/guadalupe-logo-oficial-invertido.webp" width="165" alt="Guadalupe Gómez Pezuela"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:30px;line-height:1.2;margin:20px 0 0">'+esc(title)+'</h1></td></tr><tr><td style="padding:26px;line-height:1.7">'+paragraphs.map(p=>'<p>'+esc(p)+'</p>').join("")+'<p style="margin:28px 0"><a href="'+esc(cta.url)+'" style="background:#315f59;color:white;padding:13px 20px;border-radius:8px;text-decoration:none">'+esc(cta.label)+'</a></p><p>Con afecto,<br><strong>Guadalupe Gómez Pezuela</strong></p><p style="font-size:12px;color:#54645f">Este mensaje corresponde al encuentro que solicitaste.</p></td></tr></table></td></tr></table></body></html>';
 return {subject,text,html};
}
