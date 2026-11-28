import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("public/panel/web-traffic.js", "utf8");
const panel = readFileSync("public/panel/panel.js", "utf8");
const config = readFileSync("public/panel/config.js", "utf8");
const { renderWebTraffic } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64"),
);

const utilities = {
  heading: (title, description) => title + ": " + description,
  panel: (title, value) => title + " | " + value,
  stat: (title, value) => title + "=" + (value ?? "—"),
  niceDate: value => value,
};
const state = (overrides = {}) => ({
  cloudflare: null,
  traffic: [],
  sources: [],
  devices: [],
  pages: [],
  countries: [],
  warnings: [],
  role: "owner",
  trafficDays: 30,
  ...overrides,
});

test("shows owner-only connection form without fake traffic data", () => {
  const output = renderWebTraffic(state(), utilities);
  assert.match(output, /webTrafficConnectForm/);
  assert.match(output, /API Token/);
  assert.match(output, /Visitas=—/);
  assert.doesNotMatch(output, /Visitas=0/);
  assert.doesNotMatch(renderWebTraffic(state({ role: "agent" }), utilities), /webTrafficConnectForm/);
});

test("shows only scoped real metrics and escapes untrusted dimensions", () => {
  const today = new Date().toISOString().slice(0, 10);
  const output = renderWebTraffic(state({
    cloudflare: { status: "connected", last_synced_at: new Date().toISOString() },
    traffic: [{ metric_date: today, visits: 5, pageviews: 9 }],
    pages: [{ dimension_value: "<script>alert(1)</script>", pageviews: 4 }],
    sources: [{ dimension_value: "facebook.com", pageviews: 3 }],
  }), utilities);
  assert.match(output, /Visitas=5/);
  assert.match(output, /Páginas vistas=9/);
  assert.match(output, /traffic-sync/);
  assert.match(output, /facebook\.com/);
  assert.doesNotMatch(output, /<script>/);
  assert.match(output, /&lt;script&gt;/);
});

test("the browser uses a scoped authenticated endpoint and never stores Cloudflare API tokens", () => {
  assert.match(panel, /sendTrafficAction\("sync"\)/);
  assert.match(panel, /sendTrafficAction\("connect", credentials\)/);
  assert.match(panel, /Authorization": "Bearer " \+ bearer/);
  assert.match(panel, /form\.elements\.apiToken\.value = ""/);
  assert.match(config, /ANALYTICS_API_URL/);
  assert.doesNotMatch(config, /sb_secret_|service_role|apiToken\s*=/i);
  assert.doesNotMatch(source, /localStorage\.setItem|sessionStorage\.setItem|document\.cookie/);
});
