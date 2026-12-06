// Proposed V2 participation eligibility, independent of historical certificates.
export const FARO_FINAL_PROMPTS=Object.freeze([
 "¿Qué descubrí sobre mí a lo largo de estos cuatro módulos?",
 "¿Qué creencia, hábito o carga deseo transformar?",
 "¿Qué acciones concretas sostendré durante los próximos 30 días?",
 "¿Qué significa para mí reconocer y cuidar mi propia luz?"
]);
export function faroCertificateRequirements(rows){
 const byChapter=new Map((Array.isArray(rows)?rows:[]).map(r=>[r.chapter,r]));
 const fields=n=>{const r=byChapter.get(n);return r?.response?.version===2&&Array.isArray(r.response.fields)?r.response.fields:[]};
 const value=(n,label)=>{const f=fields(n).find(x=>x.label===label);return typeof f?.value==="string"?f.value.trim():""};
 const completed=Array.from({length:12},(_,i)=>i+1).filter(n=>byChapter.get(n)?.status==="completed"&&fields(n).some(f=>typeof f.value==="string"&&f.value.trim())).length;
 const reflection=FARO_FINAL_PROMPTS.map(p=>value(13,p)).join(" ").trim();
 const evaluation=byChapter.get(13)?.status==="completed"&&reflection.length>=100;
 const commitment=Boolean(value(12,"Redacta una carta para ti misma: reconoce tu recorrido, expresa lo que necesitas y formula un compromiso realista."));
 const plan=[1,2,3].some(n=>value(12,"Compromiso "+n+" · Acción")&&value(12,"Compromiso "+n+" · Frecuencia o momento"));
 return {completed,evaluation,commitment,plan,eligible:completed===12&&evaluation&&commitment&&plan};
}
