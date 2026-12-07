import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderWebinarMail,approvedMeetingUrl} from "../supabase/functions/ggp-webinar-mail/templates.mjs";
const job={name:"<script> Ana",event_name:"Encuentro de prueba",starts_at:"2030-01-02T01:00:00Z",meeting_url:"https://zoom.us/j/123456789"};
test("all four templates provide HTML and plain text without injecting participant names",()=>{for(const event_type of ["registration_confirmation","reminder_24h","reminder_1h","post_event_thanks"]){const m=renderWebinarMail({...job,event_type});assert.ok(m.subject&&m.text&&m.html);assert.doesNotMatch(m.html,/<script>/);assert.match(m.html,/guadalupe-logo-oficial-invertido/);}});
test("only recognized meeting links can appear in reminders",()=>{for(const url of ["javascript:alert(1)","https://zoom.us.evil.example/j/123","https://evil.example","http://zoom.us/j/123","https://zoom.us/redirect"])assert.equal(approvedMeetingUrl(url),null);assert.throws(()=>renderWebinarMail({...job,event_type:"reminder_1h",meeting_url:null}));assert.ok(approvedMeetingUrl(job.meeting_url));});
test("dispatcher requires private token and enabled flag, and handles uncertain outcomes without retry",()=>{const code=readFileSync("supabase/functions/ggp-webinar-mail/index.ts","utf8");assert.match(code,/GGP_WEBINAR_MAIL_ENABLED.*!=="true"/);assert.match(code,/GGP_WEBINAR_MAIL_RUN_TOKEN/);assert.match(code,/Idempotency-Key/);assert.match(code,/review_required/);});
