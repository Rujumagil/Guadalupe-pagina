import test from "node:test";
import assert from "node:assert/strict";
import {renderMail,eventTypes} from "../server/compas-mail/academic-templates.mjs";
const data={firstName:"Ana <script>",bookTitle:"Cuentos para Sanar",courseTitle:"La Mujer del Faro",progress:42,communicationConsent:true,isMember:false};
for(const event of eventTypes)test("Render: "+event,()=>{
 const result=renderMail(event,event==="course_completed"?{...data,progress:100,requirementsMet:true}:data);
 assert.ok(result.subject&&result.text);
 assert.match(result.html,/academia-nicte-ha-logo\.webp/);
 assert.match(result.html,/guadalupegomezpezuela\.com/);
 assert.doesNotMatch(result.html,/<script>/);
 assert.match(result.html,/Ana &lt;script&gt;/);
});
test("Reject missing consent",()=>assert.throws(()=>renderMail("ixchel_invite",{})));
test("Reject existing community member",()=>assert.throws(()=>renderMail("ixchel_invite",{...data,isMember:true})));
test("Reject completed-course reminder",()=>assert.throws(()=>renderMail("learning_reminder",{...data,progress:100})));
test("Reject unverified completion",()=>assert.throws(()=>renderMail("course_completed",{...data,progress:100})));
test("Reject unknown event",()=>assert.throws(()=>renderMail("toString",data)));
test("Reject missing book title",()=>assert.throws(()=>renderMail("book_acquired",{})));
