import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const page=readFileSync("app/webinar/page.tsx","utf8");
const form=readFileSync("app/webinar/registration.tsx","utf8");
const edge=readFileSync("supabase/functions/ggp-webinar-registration/index.ts","utf8");
test("landing is noindex and uses official images",()=>{assert.match(page,/index:false,follow:false/);assert.match(page,/guadalupe-hero.webp/);});
test("closed availability prevents rendering the public form",()=>{assert.match(form,/availability.status!=="open"\)return/);assert.match(form,/disabled=\{busy\|\|!token\}/);assert.match(form,/name="consent" type="checkbox" required/);});
test("edge requires explicit enablement, captcha and consent before registration",()=>{assert.match(edge,/GGP_WEBINAR_ENABLED.*!=="true"/);assert.match(edge,/body.consent!==true/);assert.match(edge,/check.hostname!=="guadalupegomezpezuela.com"/);assert.match(edge,/check.action!=="webinar_registration"/);assert.ok(edge.indexOf("check.success!==true")<edge.indexOf('rpc("ggp_register_reinvention_webinar"'));assert.match(edge,/return reply\(200,\{status:"accepted"\}\)/);});
