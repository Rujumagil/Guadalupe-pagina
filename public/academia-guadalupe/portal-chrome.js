import {make as el} from "./portal-core.js";

// Nicté Ha's existing Minimal Outline set. All icon geometry is local.
const navigationIcons={
"inicio.html":'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z"/>',
"cursos.html":'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
"mi-curso.html":'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
"libros.html":'<path d="M12 6c-3-3-6-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2zm0 0v15"/>',
"comunidad.html":'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v1"/>',
"progreso.html":'<path d="M4 20V13m6 7V8m6 12V4m4 16H2"/>',
"perfil.html":'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
"administracion.html":'<circle cx="12" cy="12" r="3"/><path d="m10 2-.7 3-2 .9-2.7-1.6-2.1 3.6 2.2 2.2v2.8L2.5 15l2.1 3.6 2.7-1.6 2 .9.7 3h4l.7-3 2-.9 2.7 1.6 2.1-3.6-2.2-2.2v-2.8l2.2-2.2-2.1-3.6-2.7 1.6-2-.9L14 2z"/>',
"cuaderno.html":'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4M3 12h4M3 17h4m9-10h3m-3 4h3"/>',
logout:'<path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m5-14 5 5-5 5m5-5H9"/>'
};

function navigationIcon(key){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 for(const [name,value] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",focusable:"false",class:"nh-nav-icon"})){
  svg.setAttribute(name,value);
 }
 for(const match of navigationIcons[key].matchAll(/<(path|rect|circle)\s+([^>]+)\/>/g)){
  const shape=document.createElementNS("http://www.w3.org/2000/svg",match[1]);
  for(const attr of match[2].matchAll(/([a-z]+)="([^"]*)"/g)){
   if(["d","x","y","width","height","rx","cx","cy","r"].includes(attr[1]))shape.setAttribute(attr[1],attr[2]);
  }
  svg.append(shape);
 }
 return svg;
}

function installNavigation(page){
 const selected=page==="leccion"?"mi-curso.html":page+".html";
 for(const link of document.querySelectorAll(".sidebar .nav-link,.mobile-nav a")){
  const route=new URL(link.href,location.href).pathname.split("/").pop();
  const current=route===selected;
  link.classList.toggle("active",current);
  if(current)link.setAttribute("aria-current",page==="leccion"?"location":"page");
  else link.removeAttribute("aria-current");
  if(!Object.hasOwn(navigationIcons,route)||link.querySelector(":scope > svg.nh-nav-icon"))continue;
  const old=link.querySelector(":scope > span[aria-hidden='true']");
  if(old)old.replaceWith(navigationIcon(route));
  else link.prepend(navigationIcon(route));
 }
 const exit=document.getElementById("logoutSide");
 if(exit){exit.textContent="Cerrar sesión";exit.prepend(navigationIcon("logout"));}
}

function installEditorialHeader(name,greeting,avatar){
 const header=document.querySelector(".topbar");
 if(!header||header.dataset.nhChrome==="ready"||!greeting||!avatar)return;
 const left=header.querySelector(".topbar-left"),right=header.querySelector(".topbar-right"),brand=left?.querySelector("strong");
 if(!left||!right||!brand)return;
 const brandLink=el("a","nh-header-brand");
 brandLink.href="./inicio.html";
 const logo=el("img","nh-campus-header-logo");
 logo.src="../images/academia-nicte-ha-logo.webp";logo.alt="";logo.width=40;logo.height=38;
 brandLink.append(logo,brand,el("span","nh-header-byline","por Guadalupe Gómez Pezuela"));
 left.replaceChildren(brandLink);
 const catalog=el("a","nh-header-action");
 catalog.href="./cursos.html";catalog.setAttribute("aria-label","Explorar cursos");
 catalog.append(navigationIcon("cursos.html"),el("span","","Explorar cursos"));
 const profile=el("a","nh-header-profile");
 profile.href="./perfil.html";profile.setAttribute("aria-label","Mi cuenta: "+name);
 const identity=el("span","nh-header-identity");
 identity.append(greeting,el("span","nh-header-account","Mi cuenta"));
 avatar.setAttribute("aria-hidden","true");
 profile.append(avatar,identity,navigationIcon("perfil.html"));
 right.replaceChildren(catalog,profile);
 header.dataset.nhChrome="ready";
}

export function installPortalChrome({name,page}){
 const greeting=document.getElementById("topGreeting"),avatar=document.getElementById("initialAvatar");
 const displayName=name||"Estudiante";
 if(greeting)greeting.textContent="Hola, "+displayName;
 if(avatar)avatar.textContent=displayName[0].toUpperCase();
 installNavigation(page);
 installEditorialHeader(displayName,greeting,avatar);
}
