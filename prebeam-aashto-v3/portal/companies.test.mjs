import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("El portal distingue estudiantes y empresas y protege el último cupo", async () => {
  process.env.PREBEAM_DATA = mkdtempSync(join(tmpdir(),"prebeam-team-"));
  process.env.VERCEL = "0";
  const { handle } = await import("./handler.mjs");
  const { catalog } = await import("./catalog.mjs");
  const tool = catalog[0].id;
  const password = "prueba-local-1234";
  const host = "localhost:"+(process.env.PREBEAM_PORT || 5173);
  async function request(url,cookie="",fields) {
    const headers = {};
    const res = {
      setHeader(key,value){ headers[key]=value; },
      writeHead(code,extra){ this.code=code; Object.assign(headers,extra); },
      end(body){this.body=body || "";}
    };
    await handle({url,method:fields?"POST":"GET",socket:{remoteAddress:"local"},headers:{
      host,cookie,origin:"http://"+host,"content-type":"application/x-www-form-urlencoded"
    },body:fields && new URLSearchParams(fields).toString()},res);
    return {code:res.code,body:res.body,headers};
  }
  async function login(name,pass=password) {
    const response=await request("/acceso","",{name,password:pass});
    assert.equal(response.code,303);
    return response.headers["Set-Cookie"].split(";")[0];
  }
  const seed=readFileSync(join(process.env.PREBEAM_DATA,"primer-acceso.txt"),"utf8").trim().split(" ").at(-1);
  const admin=await login("admin",seed);
  for(const name of ["jefe","jefa","estudiante"]) {
    assert.equal((await request("/crear",admin,{name,password,term:"3",tool})).code,303);
  }
  for(const [title,manager,seats] of [["Norte","jefe","2"],["Sur","jefa","1"]]) {
    assert.equal((await request("/guardar-empresa",admin,{title,manager,seats})).code,303);
  }
  const lead=await login("jefe");
  const team=await request("/empresa",lead);
  assert.equal(team.code,200);
  assert.match(team.body,/Norte/);
  assert.match(team.body,/aria-label="Cupos ocupados"/);
  assert.match(team.body,/Administrador interno/);
  assert.doesNotMatch(team.body,/jefa/);
  const company=team.body.match(/name="company" value="([^"]+)"/)[1];
  const groups=await (await import("./accounts.mjs")).companies.groups();
  const south=groups.find(g=>g.title==="Sur").id;
  const add=(name,cookie,id=company)=>request("/agregar-integrante",cookie,{name,password,company:id});
  assert.equal((await add("intruso",lead,south)).code,403);
  assert.equal((await add("intruso",await login("estudiante"))).code,403);
  const attempts=await Promise.all([add("persona1",admin),add("persona2",lead)]);
  assert.deepEqual(attempts.map(r=>r.code).sort(),[303,400]);
  const winner=attempts[0].code===303?"persona1":"persona2";
  let employee=await login(winner);
  assert.equal((await request("/permiso/"+tool,employee)).code,200);
  assert.equal((await request("/empresa",employee)).code,403);
  assert.equal((await request("/empresas",lead)).code,403);
  assert.equal((await request("/guardar-empresa",admin,{title:"Norte",manager:"jefe",company,seats:"1"})).code,400);
  assert.equal((await request("/asignar",admin,{name:"jefe",company:""})).code,400);
  assert.equal((await request("/guardar-empresa",admin,{title:"Norte",manager:winner,company,seats:"2"})).code,303);
  assert.equal((await request("/permiso/"+tool,employee)).code,401);
  employee=await login(winner);
  assert.equal((await request("/empresa",lead)).code,403);
  assert.equal((await request("/empresa",employee)).code,200);
  assert.equal((await request("/asignar",admin,{name:"jefe",company:""})).code,303);
  assert.equal((await add("persona3",employee)).code,303);
  const remove=(cookie,name,confirm="yes")=>request("/eliminar-usuario",cookie,{name,confirm});
  const priorSession=await login("persona3");
  assert.equal((await remove(employee,"persona3")).code,403);
  assert.equal((await remove(admin,"admin")).code,400);
  assert.equal((await remove(admin,winner)).code,400);
  assert.equal((await remove(admin,"persona3","")).code,400);
  assert.equal((await remove(admin,"persona3")).code,303);
  assert.equal((await add("persona3",employee)).code,303);
  assert.equal((await request("/permiso/"+tool,priorSession)).code,401);
  const removeGroup=(cookie,confirm)=>request("/eliminar-empresa",cookie,{company,confirm});
  const memberSession=await login("persona3");
  assert.equal((await removeGroup(employee,"yes")).code,403);
  assert.equal((await removeGroup(admin,"")).code,400);
  assert.equal((await removeGroup(admin,"yes")).code,303);
  const accounts=await import("./accounts.mjs");
  for(const name of [winner,"persona3"]){
    const user=accounts.list().find(u=>u.name===name);
    assert.equal(user.active,false);
    assert.equal(user.companyId,null);
  }
  assert.equal((await request("/permiso/"+tool,memberSession)).code,401);
  assert.equal((await request("/permiso/"+tool,employee)).code,401);
  assert.deepEqual((await accounts.companies.groups()).map(g=>g.id),[south]);
  assert.equal((await request("/empresa",await login("jefa"))).code,200);
});


test("El equipo identifica cuentas vencidas e inactivas sin mostrar fechas",async()=>{
  const {teamPage}=await import("./views.mjs");
  const {companyService}=await import("./companies.mjs");
  const team=companyService(fn=>fn({
    one:async()=>({id:"demo",title:"Oficina",seats:3,manager:"jefe"}),
    all:async()=>[
      {name:"jefe",active:true,valid_until:null},
      {name:"ana.prueba",active:true,valid_until:1700000000000},
      {name:"luis",active:false,valid_until:1700000000000}
    ]
  }));
  const html=teamPage({name:"jefe",leadsCompany:true},await team.team("jefe"));
  assert.match(html,/ana\.<wbr>prueba<\/strong>[^]*?Vencida/);
  assert.match(html,/luis<\/strong>[^]*?Inactiva/);
  assert.doesNotMatch(html,/1700000000000/);
});
