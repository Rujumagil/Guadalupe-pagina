import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const file=readFileSync("public/panel/commercial-webinars.js","utf8");
const {webinarCounts,commercialWebinarsSection}=await import("data:text/javascript;base64,"+Buffer.from(file).toString("base64"));
test("project attribution deduplicates contacts across events and excludes cancelled or unrelated rows",()=>{
 const rows=[{webinar_event_id:"a",contact_id:"x",status:"registered"},{webinar_event_id:"b",contact_id:"x",status:"attended"},{webinar_event_id:"b",contact_id:"y",status:"confirmed"},{webinar_event_id:"b",contact_id:"z",status:"cancelled"},{webinar_event_id:"other",contact_id:"q",status:"attended"}];
 assert.deepEqual(webinarCounts(rows,["a","b"]),{registrations:3,unique:2,uniqueAttendees:1,unresolved:0,attendance:50});
 assert.equal(webinarCounts([...rows,{webinar_event_id:"a",contact_id:null,status:"registered"}],["a","b"]).attendance,null);
});
test("draft webinars do not present campaign results as live",()=>{
 const state={role:"owner",commercialProjects:[{id:"p",name:"Test",status:"draft"}],commercialWebinarLinks:[{project_id:"p",webinar_event_id:"a"}],commercialWebinarEvents:[{id:"a",name:"Test webinar",status:"draft"}],commercialWebinarSessions:[{webinar_event_id:"a",starts_at:"2030-01-01T23:00:00Z",status:"scheduled"}]};
 const view=commercialWebinarsSection(state,String);assert.match(view,/registro público no habilitado/);assert.match(view,/No hay webinars publicados/);assert.doesNotMatch(view,/Prospectos únicos identificados/);
 assert.match(commercialWebinarsSection({...state,webinarsLimited:true},String),/No se muestran cifras parciales/);
 assert.doesNotMatch(commercialWebinarsSection({...state,role:"agent"},String),/Test webinar/);
});
