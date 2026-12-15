import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {build} from "esbuild";
import {unzipSync,strFromU8} from "fflate";

const bundle=await build({
  stdin:{contents:'export * from "./engine"; export * from "./workbook"; export * from "./model";',resolveDir:fileURLToPath(new URL("../src/tools/bridgeDeck/",import.meta.url))},
  bundle:true,write:false,format:"esm",platform:"browser"
});
const {solveDeck,shearChecks,populateWorkbook,sheets}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
const close=(a,b)=>assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),a+" ≠ "+b);
const base=solveDeck({});
const edited={"6:E126":60,"7:F117":5,"7:F118":1,"4:E105":"TL-3","5:E165":"TL-4","6:C41":8,"1:C10":5,"5:F239":2};
test("Losa · paridad de las diez hojas con Excel",()=>{
  assert.equal(sheets.length,10);
  for(const s of sheets)for(const c of s.cells.filter(c=>c.f)){
    const v=base[s.id+":"+c.a];
    if(typeof c.v==="number")close(v,c.v);else assert.equal(v,c.v,s.name+" "+c.a);
  }
});
test("Franjas, peralte útil y distribución",()=>{
  close(base["6:C94"],(26+6.6*4.92)/12);
  close(base["6:C95"],5.23);
  const v=solveDeck({"6:C41":16,"8:C9":120,"6:C24":50});
  close(v["6:C94"],(26+6.6*16)/12);
  close(v["8:C61"],v["8:C60"]);
  close(v["9:C63"],v["9:C22"]*2.2/Math.sqrt(v["9:C59"]/12));
  close(v["9:C18"],v["9:C10"]-0.984-v["9:C12"]/2);
});
test("Voladizo · S pendiente, excesiva y acero insuficiente",()=>{
  assert.equal(base["7:F120"],"Pendiente");
  assert.equal(solveDeck({"7:F117":12})["7:F120"],"Excede S máx.");
  const v=solveDeck({...edited,"7:C109":0});
  close(v["7:C109"],5);
  close(v["7:F109"],0.143836152577);
  close(v["7:F119"],0.11);
  assert.equal(v["7:F120"],"Falta Av");
  assert.equal(shearChecks(v)[0].status,"No cumple");
  assert.ok(v["7:F129"]>0);
  assert.throws(()=>solveDeck({"7:F117":-1}));
  assert.throws(()=>solveDeck({"7:F118":1.1}));
  assert.throws(()=>solveDeck({"6:C94":1}));
});
test("Diafragmas · independencia de la barrera y mínimos",()=>{
  const v=solveDeck({"4:E21":8000,"4:E22":80,"2:F120":23});
  for(const key of ["2:F103","3:F101"])close(v[key],base[key]);
  assert.notEqual(solveDeck({"1:C10":4})["2:F103"],base["2:F103"]);
  assert.equal(v["2:F127"],"Falta mínimo");
});
test("Poste · detectar ambas insuficiencias sin acreditar impacto",()=>{
  const c=shearChecks(base).find(c=>c.name==="Poste");
  close(c.provided,0.22);close(c.required,0.29827121898);
  assert.ok(c.spacing>c.limit && c.demand>c.resistance);
  assert.equal(c.status,"No cumple");
  assert.equal(base["5:E192"],"Revisar postes");
});
test("Exportación · conserva fórmulas, objetos y VBA de la plantilla",()=>{
  const file=readFileSync(new URL("../local/bridge-deck.xlsm",import.meta.url));
  const original=unzipSync(file);
  const result=unzipSync(populateWorkbook(file,solveDeck(edited)));
  assert.deepEqual(Object.keys(result),Object.keys(original));
  for(const [path,data] of Object.entries(result)){
    if(!/^xl\/worksheets\/sheet\d+\.xml$/.test(path))assert.deepEqual(data,original[path]);
    else {
      const formulas=b=>strFromU8(b).match(/<f\b[^>]*(?:\/>|>[^<]*<\/f>)/g);
      assert.deepEqual(formulas(data),formulas(original[path]));
    }
  }
  assert.match(strFromU8(result["xl/worksheets/sheet7.xml"]),/Falta Av/);
});