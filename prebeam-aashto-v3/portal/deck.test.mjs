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
test("Barrera · FHWA cap. 7, mecanismo de 22 pulgadas",async()=>{
  // Fijar las resistencias publicadas en una copia aislada del modelo antes de compilar sus fórmulas.
  const fixture=await build({
    stdin:{resolveDir:fileURLToPath(new URL("../src/tools/bridgeDeck/",import.meta.url)),contents:`
      import {sheets} from "./model";
      for(const [a,v] of Object.entries({E26:22,E66:65.21,E102:11.8,E109:4})){
        const c=sheets[3].cells.find(c=>c.a===a);
        Object.assign(c,{formula:undefined,v});
      }
      export const result=(await import("./engine")).solveDeck({});
    `},bundle:true,write:false,format:"esm",platform:"browser"
  });
  const {result}=await import("data:text/javascript;base64,"+Buffer.from(fixture.outputFiles[0].contents).toString("base64"));
  assert.ok(Math.abs(result["4:E116"]-11.22)<0.01);
  assert.ok(Math.abs(result["4:E120"]-144.4)<0.1);
  close(result["4:E224"],5.75918836654);
  close(result["4:E225"],74.13646115475);
});
test("Barrera · extremo crítico, anclaje y contribución de la viga superior",()=>{
  assert.ok(base["4:E183"]>base["4:E106"]);
  close(base["4:E228"],28.77651527027);
  assert.equal(base["4:E229"],"No cumple");
  assert.equal(base["4:E230"],"Pendiente");
  assert.ok(base["4:E165"]<base["4:E163"]);
  const v=solveDeck({"4:E114":5});
  for(const a of ["E120","E183","E225","E227"])assert.ok(v["4:"+a]>base["4:"+a]);
  const strong=solveDeck({"4:E21":10000});
  assert.ok(strong["4:E165"]>=strong["4:E163"]);
  close(strong["4:E169"],strong["4:E134"]);
  assert.throws(()=>solveDeck({"4:E114":-1}));
  assert.throws(()=>solveDeck({"4:P124":0}));
});
test("Baranda · ADOT ejemplo 4, modos impares y pares",()=>{
  const inputs={"5:E165":"TL-4","5:E28":6.67,"5:E291":12.65,"5:E292":11.24};
  const v=solveDeck(inputs);
  [20.57,21.67,21.97,28.12,31.67,37.91].forEach((r,i)=>assert.ok(Math.abs(v["5:E"+(293+i)]-r)<0.005));
  close(v["5:E299"],v["5:E293"]);
  assert.equal(v["5:E300"],1);
  assert.equal(v["5:E301"],"No cumple");
  assert.equal(base["5:E299"],"Pendiente");
  assert.equal(solveDeck({...inputs,"5:E292":0})["5:E301"],"Pendiente");
  assert.equal(solveDeck({...inputs,"5:E28":2})["5:E301"],"Revisar Lt");
  assert.equal(solveDeck({...inputs,"5:E291":2000})["5:E301"],"Ampliar modos");
  assert.throws(()=>solveDeck({"5:E291":-1}));
});
test("Losa · luz efectiva del ejemplo ADOT y acciones externas",()=>{
  const geom={"6:C41":9,"6:C45":40};
  const v=solveDeck({...geom,"6:E146":7.08});
  close(v["9:C59"],68);
  close(v["9:C60"],220/Math.sqrt(7.08));
  assert.equal(v["6:E149"],"Actualizar acciones");
  assert.equal(base["6:E148"],"Luz libre provisional");
  for(const se of [-1,5,10])assert.throws(()=>solveDeck({...geom,"6:E146":se}));
});

const face={"4:E247":0.251,"4:E245":0.448,"4:P126":22};
const wallData={...face,"4:E264":8,"4:E265":6,"4:E288":10,"4:E270":4,"4:E271":2,"4:E249":2,"4:E250":1,"4:E251":10};
test("CDOT 6.4 · vertical en la cara y separación de combinaciones",()=>{
  const v=solveDeck(face);
  close(v["4:E259"],0.251+22*0.448/18);
  // Las entradas publicadas están redondeadas.
  assert.ok(Math.abs(v["4:E259"]-0.798)<0.001);
  assert.equal(v["4:E260"],"Pendiente");
  assert.equal(base["4:E284"],"Pendiente");
  const u=solveDeck({...wallData,"4:E240":2,"6:C126":90,"4:E248":0.5});
  close(u["4:E260"],1.25*2+1.5+2*10);
  close(u["4:E259"],v["4:E259"]+0.5);
  close(u["4:E280"],0.751+u["4:E274"]*u["4:E26"]/12);
  assert.equal(u["4:E262"],"No cumple");
  assert.equal(u["5:E330"],"Pendiente");
});
test("Interfaz · reparto por posición, límites y gancho",()=>{
  const v=solveDeck(wallData), h=v["4:E26"]/12;
  close(v["4:E274"],v["4:E120"]/(v["4:E116"]+2*h));
  close(v["4:E275"],v["4:E225"]/(v["4:E224"]+h));
  close(v["4:E276"],Math.hypot(v["4:E274"],18/4));
  close(v["4:E277"],Math.hypot(v["4:E275"],18/2));
  assert.equal(v["4:E273"],"Geometría parcial");
  assert.equal(v["4:E278"],"Corte parcial");
  assert.equal(solveDeck({...wallData,"4:E265":5.9})["4:E273"],"No cumple");
  assert.equal(solveDeck({...wallData,"4:E264":7})["4:E279"],"No cumple");
  assert.equal(solveDeck({...wallData,"4:E269":0.1})["4:E278"],"No cumple");
  assert.equal(solveDeck({...wallData,"4:E271":0})["4:E279"],"Pendiente");
  const limited=solveDeck({...wallData,"4:E268":0.01});
  close(limited["4:E272"],limited["4:E133"]*0.01);
  assert.equal(limited["4:E279"],"No cumple");
});
test("Desarrollo · mínimos después de modificadores y armado de voladizo",()=>{
  const v=solveDeck({"4:E21":10000,"4:E162":1,"7:C13":1});
  close(v["4:E163"],6);
  close(v["4:E200"],0.31);
  close(v["4:E201"],20/2.54-7.5/2.54-0.625/2);
  close(solveDeck({"4:E22":80})["4:E156"],9.5*80/60);
  for(const [key,value] of [["4:E288",1],["4:E264",9],["4:E241",1.1],["5:E307",0],["5:E334",-1],["4:E270",-2],["4:E266",0]])
    assert.throws(()=>solveDeck({[key]:value}));
});
test("Poste · transferencia biaxial, punzonamiento y resistencias de diseño",()=>{
  const p={"5:E292":4,"5:E334":2,"5:E335":4,"5:E336":3,"5:E337":2,"5:E338":6,
    "5:E339":9,"5:E340":5,"5:E341":5,"5:E315":1,"5:E317":2,"5:E319":1,"5:E321":4};
  const v=solveDeck(p);
  close(v["5:E342"],5);close(v["5:E343"],10);
  close(v["5:E348"],4);close(v["5:E329"],5);close(v["5:E330"],8.25);
  assert.equal(v["5:E344"],"Corte parcial");
  assert.equal(v["5:E345"],"No cumple");
  assert.equal(v["5:E346"],"No cumple");
  assert.equal(v["5:E301"],"Pendiente");
  assert.equal(solveDeck({...p,"5:E336":0})["5:E345"],"Pendiente");
  close(solveDeck({...p,"5:E307":1.5})["5:E343"],15);
});
