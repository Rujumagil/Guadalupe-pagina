"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
const endpoint="https://qwxydjotwhniahaovrff.supabase.co/functions/v1/ggp-webinar-registration";
type Availability={status:string;starts_at?:string;site_key?:string};
type Turnstile={render:(element:HTMLElement,options:{sitekey:string;action:string;callback:(token:string)=>void;"expired-callback":()=>void;"error-callback":()=>void})=>string;remove:(id:string)=>void;reset:(id:string)=>void};
function turnstile(){return (window as Window & {turnstile?:Turnstile}).turnstile;}
export function WebinarRegistration(){
 const [availability,setAvailability]=useState<Availability>({status:"loading"});
 const [token,setToken]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const [accepted,setAccepted]=useState(false);
 const captcha=useRef<HTMLDivElement>(null);
 const widget=useRef<string|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(endpoint,{cache:"no-store",signal:controller.signal}).then(async r=>r.ok?await r.json():{status:"closed"}).then(data=>{if(!controller.signal.aborted)setAvailability(data.status==="open"&&data.site_key&&Number.isFinite(Date.parse(data.starts_at))?data:{status:"closed"});}).catch(()=>{if(!controller.signal.aborted)setAvailability({status:"closed"});});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  if(availability.status!=="open"||!availability.site_key)return;
  let stopped=false;
  const render=()=>{if(stopped||!captcha.current||!turnstile())return;widget.current=turnstile()!.render(captcha.current,{sitekey:availability.site_key!,action:"webinar_registration",callback:setToken,"expired-callback":()=>setToken(""),"error-callback":()=>{setToken("");setMessage("No se pudo validar el formulario. Actualiza la página.");}});};
  let script:HTMLScriptElement|undefined;
  if(turnstile())render();else{script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;script.onload=render;script.onerror=()=>setMessage("No se pudo cargar la protección del formulario.");document.head.appendChild(script);}
  return ()=>{stopped=true;if(widget.current!==null)turnstile()?.remove(widget.current);widget.current=null;script?.remove();};
 },[availability]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!token||busy)return;
  const form=new FormData(event.currentTarget),params=new URLSearchParams(location.search);
  setBusy(true);setMessage("");
  try{
   const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:form.get("name"),email:form.get("email"),phone:form.get("phone"),website:form.get("website"),consent:form.get("consent")==="on",token,utm_source:params.get("utm_source"),utm_medium:params.get("utm_medium"),utm_campaign:params.get("utm_campaign")})});
   const result=await response.json();
   if(response.ok&&result.status==="accepted"){setAccepted(true);setMessage("Tu solicitud de registro ha sido recibida. Conserva esta confirmación; el equipo compartirá los próximos pasos por los canales oficiales.");}
   else if(result.status==="closed"){setAvailability({status:"closed"});setMessage("La convocatoria todavía no está abierta.");}
   else setMessage("No pudimos confirmar tu registro. Verifica los datos o contacta al equipo.");
  }catch{setMessage("No pudimos confirmar tu registro. Inténtalo de nuevo.");}
  finally{setBusy(false);setToken("");if(widget.current!==null)turnstile()?.reset(widget.current);}
 }
 if(availability.status!=="open")return <div className="webinar-form"><span className="webinar-kicker">Próximo encuentro</span><h2>Inscripciones próximamente</h2><p role="status">{availability.status==="loading"?"Consultando disponibilidad…":"Estamos preparando la convocatoria. El registro se habilitará cuando se confirme la fecha y las condiciones."}</p></div>;
 return <div className="webinar-form"><span className="webinar-kicker">Encuentro en línea · sin costo</span><h2>Reserva tu lugar</h2><p>{new Intl.DateTimeFormat("es-MX",{dateStyle:"full",timeStyle:"short",timeZone:"America/Mexico_City"}).format(new Date(availability.starts_at!))} · hora de Ciudad de México</p>
 {!accepted?<form onSubmit={submit}><label>Nombre completo<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label><label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={180}/></label><label>WhatsApp (opcional)<input name="phone" type="tel" autoComplete="tel" maxLength={40}/></label><div className="webinar-honeypot" aria-hidden="true"><label>No completar<input name="website" tabIndex={-1} autoComplete="off"/></label></div><label className="webinar-consent"><input name="consent" type="checkbox" required/><span>He leído el <a href="/privacy.html" target="_blank" rel="noopener">aviso de privacidad</a> y autorizo el uso de mis datos para gestionar este encuentro y sus comunicaciones relacionadas.</span></label><div ref={captcha}/><button className="btn btn-gold" disabled={busy||!token} type="submit">{busy?"Registrando…":"Solicitar mi lugar"}</button></form>:null}<p role="status">{message}</p></div>;
}
