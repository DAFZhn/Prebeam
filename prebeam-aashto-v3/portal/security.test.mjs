import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("Registro, contraseñas, permisos y sesiones rechazan abusos", async () => {
  process.env.PREBEAM_DATA = mkdtempSync(join(tmpdir(), "prebeam-security-"));
  process.env.VERCEL = "0";
  const { handle } = await import("./handler.mjs");
  const accounts = await import("./accounts.mjs");
  const { catalog } = await import("./catalog.mjs");
  const host = "localhost:" + (process.env.PREBEAM_PORT || 5173);
  const password = "test-password-2026";
  const tool = catalog[0].id;
  async function request(url, token = "", fields, origin = "http://" + host) {
    const response = { headers: {}, setHeader(k,v) { this.headers[k]=v; },
      writeHead(code, headers) { this.code=code; Object.assign(this.headers,headers); },
      end(body) { this.body=body; } };
    await handle({ url, method: fields ? "POST" : "GET", socket: {remoteAddress:"local"},
      headers: {host, origin, cookie: "prebeam_session="+token, "content-type":"application/x-www-form-urlencoded"},
      body: fields && new URLSearchParams(fields).toString() }, response);
    return response;
  }
  const register = name => request("/solicitar", "", {name,password});
  const fresh = await register("solicitante");
  const duplicate = await register("solicitante");
  const existingAdmin = await register("admin");
  for (const response of [fresh, duplicate, existingAdmin]) {
    assert.equal(response.code,201);
    assert.equal(response.body,fresh.body);
  }
  assert.equal(await accounts.verify("admin",password),null);
  assert.equal((await request("/solicitar","",{name:"bad<script>",password})).code,400);
  assert.equal((await request("/solicitar","",{name:"foreign",password},"https://evil.invalid")).code,403);
  assert.equal((await request("/solicitar","",{name:"missing",password},null)).code,403);
  assert.equal((await request("/solicitar","",{name:"nullorigin",password},"null")).code,403);
  assert.equal((await request("/crear","",{name:"intruder",password})).code,403);
  assert.equal((await request("/permiso/"+tool)).code,401);
  assert.equal((await request("/solicitar","",{name:"massassignment",password,role:"admin",active:"1",tool})).code,201);
  const pending=accounts.list().find(u=>u.name==="massassignment");
  assert.equal(pending.role,"user");
  assert.equal(pending.active,false);
  assert.deepEqual(pending.tools,[]);
  await accounts.create("engineer",password,true,[tool]);
  const token=await accounts.session("engineer");
  assert.equal((await request("/admin",token)).code,403);
  assert.equal((await request("/crear",token,{name:"privilege",password,role:"admin"})).code,403);
  for(let attempt=0;attempt<10;attempt++) {
    assert.equal((await request("/cuenta",token,{old:"wrong-password",password})).code,400);
  }
  assert.equal((await request("/cuenta",token,{old:password,password:"new-password-2026"})).code,429);
  assert.ok(await accounts.verify("engineer",password));

  await accounts.manage("engineer",true,[],"","keep");
  await accounts.manage("engineer",true,[tool],"","keep");
  assert.equal((await request("/permiso/"+tool,token)).code,401);
  const nextToken=await accounts.session("engineer");
  assert.equal((await request("/permiso/"+tool,nextToken)).code,200);
  await accounts.manage("engineer",true,[tool],"","1");
  assert.equal(await accounts.identify(nextToken),null);

  const seed=readFileSync(join(process.env.PREBEAM_DATA,"primer-acceso.txt"),"utf8").trim().split(" ").at(-1);
  const adminToken=await accounts.session("admin");
  assert.equal((await request("/cuenta",adminToken,{old:seed,password})).code,200);
  assert.equal(await accounts.identify(adminToken),null);
  assert.ok(await accounts.verify("admin",password));
});
