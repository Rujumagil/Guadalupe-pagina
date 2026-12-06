"use client";
import {useEffect,useRef,useState} from "react";
export default function AcademyNavigation(){
 const dialog=useRef<HTMLDialogElement>(null);
 const [query,setQuery]=useState("");
 const [category,setCategory]=useState("");
 const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 useEffect(()=>{
  const cards=Array.from(document.querySelectorAll<HTMLElement>("#programas [data-academy-course]"));
  let matches=0;
  for(const card of cards){const visible=normalize(card.textContent||"").includes(normalize(query.trim()))&&(!category||card.dataset.academyCourse===category);card.hidden=!visible;if(visible)matches++}
  const empty=document.getElementById("nh-search-empty");if(empty)empty.hidden=matches>0;
  const upcoming=document.querySelector<HTMLDetailsElement>(".nh-upcoming");
  if(upcoming&&(query.trim()||category))upcoming.open=Array.from(upcoming.querySelectorAll<HTMLElement>("[data-academy-course]")).some(c=>!c.hidden);
 },[query,category]);
 const go=(value:string)=>{setCategory(value);document.getElementById("programas")?.scrollIntoView({behavior:"smooth"})};
 return <>
 <div className="nh-public-tools">
 <form className="nh-public-search" role="search" onSubmit={e=>{e.preventDefault();document.getElementById("programas")?.scrollIntoView({behavior:"smooth"})}}>
 <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
 <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="¿Qué te gustaría aprender?" aria-label="Buscar programas"/>
 <button type="submit">Buscar</button></form>
 <button type="button" className="nh-side-trigger" onClick={()=>dialog.current?.showModal()} aria-label="Abrir menú lateral"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg><span>Menú</span></button>
 </div>
 <dialog ref={dialog} className="nh-public-drawer" aria-labelledby="nh-drawer-title" onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.currentTarget.close()}}}>
 <div className="nh-drawer-head"><div className="nh-drawer-brand"><img src="/images/academia-nicte-ha-logo.webp" alt="Logo oficial de Academia Nicté Ha" width={64} height={72}/><div><strong id="nh-drawer-title">Academia Nicté Ha</strong><small>Por Guadalupe Gómez Pezuela</small></div></div><button type="button" onClick={()=>dialog.current?.close()} aria-label="Cerrar menú">×</button></div>
 <nav aria-label="Menú lateral">{[["#programas","Explorar cursos"],["#beneficios","Beneficios"],["#comunidad","Comunidad IXCHEL"],["#guadalupe","Conoce a Guadalupe"],["#inscripcion","Cómo inscribirme"]].map(([href,label])=><a key={href} href={href} onClick={()=>dialog.current?.close()}>{label}</a>)}</nav>
 <div className="nh-drawer-access"><span>ACCESO DE ALUMNOS</span><p>Continúa tu formación en el campus privado.</p><a className="btn btn-primary" href="/academia-guadalupe/">Entrar a mi academia →</a></div>
 </dialog>
 <div className="nh-category-strip" aria-label="Filtrar por área de aprendizaje">{[["","Todos"],["personal","Desarrollo personal"],["coaching","Coaching"],["comunicacion","Comunicación y PNL"],["liderazgo","Liderazgo"],["legado","Escritura y legado"]].map(([value,label])=><button type="button" key={value} aria-pressed={category===value} onClick={()=>go(value)}>{label}</button>)}</div>
 </>;
}
