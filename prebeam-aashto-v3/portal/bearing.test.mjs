import {fileURLToPath} from "node:url";
import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
import {unzipSync,strFromU8} from "fflate";

const bundle=await build({
  stdin:{resolveDir:fileURLToPath(new URL("../src/tools/bearing/",import.meta.url)),contents:
    'export {calculateAashto,DEFAULT_AASHTO} from "../aashto/engine";export * from "./engine";export {nominalBoltShear} from "./anchorage";export * from "./design";export * from "./memoria";export * from "./exportXlsx";export * from "./fromAashto";export * from "./sampleAashto";export {buildXlsx} from "../../lib/xlsx";'},
  bundle:true,write:false,format:"esm",platform:"browser"
});
const {nominalBoltShear,bearingEdit,calculateAashto,DEFAULT_AASHTO,DEFAULT_BEARING:base,analyzeBearing,designBearing,buildMemoria,bearingCsv,buildBearingSheets,buildXlsx,
  bearingInputsFromAashto,sampleAashto}=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
const calc=(inputs={})=>{
  const r=analyzeBearing({...base,...inputs});
  assert.ok(r.ok,r.errors?.join(" "));
  return r;
};
const row=(r,id)=>r.checks.find(c=>c.id===id);
const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<t,a+" ≠ "+b);

test("Apoyo · ambos signos y ejes en métodos A y B",()=>{
  for(const method of ["A","B"]){
    const x=calc({method,thPerm:0.005,thLL:0.002,thPermZ:0.001,thLLZ:0.0002});
    const y=calc({method,thPerm:-0.005,thLL:-0.002,thPermZ:-0.001,thLLZ:-0.0002});
    near(y.rotation.thx,0.012);near(y.rotation.thz,0.0012);
    near(x.combined.total,y.combined.total);
    near(row(x,method+"-uplift").dc,row(y,method+"-uplift").dc);
  }
  near(row(calc({thPerm:-0.005}),"B-uplift").dc,1.46826,1e-5);
  const beam=bearingInputsFromAashto(sampleAashto());
  assert.ok(beam.inputs.thPerm<0);near(beam.inputs.thPerm,beam.detail.thetaPermEst);
});

test("Apoyo · la carga viva no justifica el contacto permanente",()=>{
  const a=calc(),b=calc({PLL:180});
  const st=row(a,"B-uplift-static");
  assert.ok(!st.ok && row(a,"B-uplift").ok);
  near(st.capacity,(base.PDC+base.PDW)/(base.L*base.W));
  near(st.dc,row(b,"B-uplift-static").dc);
  assert.equal(a.parts.elastomer,"No cumple");
  assert.equal(a.parts.plates,"Dentro de límites");
  assert.equal(a.allOk,false);
});

test("FHWA paso 6 · giro de servicio del apoyo fijo",()=>{
  const r=calc({fixity:"fixed",PDC:160.6,PDW:0,PLL:129.9,Gtol:0,L:7.5,nInt:2,hs:0.12,
    thTol:0,thLL:0.005944,Lexp:0,Hext:20,anchorQty:4});
  near(r.geom.S,5.71,0.01);
  near(r.loads.sTL,1.614,0.001);
  near(row(r,"B-uplift").dc*r.geom.nEff,0.710,0.002);
});

test("Anclaje · demanda desconocida, sin pernos y envolvente de frenado",()=>{
  const fixed={fixity:"fixed",thTol:0,Hbr:5,Hext:0};
  const missing=calc(fixed);
  assert.equal(missing.status,"Requiere revisión");
  assert.ok(!missing.allOk && missing.anchor.pending);
  near(missing.anchor.Hslip,5);near(missing.anchor.strength.load,0);
  assert.equal(missing.anchor.nReq,null);
  for(const props of [{anchorDia:0},{anchorQty:0},{anchorDia:0,anchorQty:0,Hbr:0}]){
    const r=calc({...fixed,...props});
    assert.equal(r.parts.anchor,"No cumple");assert.ok(!r.allOk);
  }
  const br=calc({...fixed,Hext:2});
  near(br.anchor.Hslip,5);near(br.anchor.strength.load,2);
  assert.equal(br.parts.anchor,"Requiere revisión");assert.ok(!br.allOk);
  assert.equal(designBearing({...base,...fixed,Hext:2}).candidates.length,0);
  const overload=calc({...fixed,Hext:30});
  assert.equal(overload.governing.id,"anchor");
  near(overload.util,30/(base.anchorQty*overload.anchor.strength.perBolt));
  assert.ok(overload.bearingOk&&!overload.allOk);
});

test("Deformación · excedencias estimadas, de curva y estados independientes",()=>{
  const data={method:"A",epsFactor:10};
  const r=calc(data);
  assert.ok(!row(r,"A-defl").ok && !row(r,"joint").ok);
  assert.equal(r.status,"Requiere revisión");
  assert.equal(calc({...data,epsTL:0.08}).status,"No cumple");
  const partial=calc({...data,epsTL:0.03,epsLL:0.01});
  assert.equal(partial.status,"Requiere revisión");
  assert.ok(!row(partial,"A-defl-cover").ok && row(partial,"A-defl-cover").estimated);
  assert.equal(calc({...data,epsTL:0.03,epsLL:0.01,epsTLcover:0.03,epsLLcover:0.01}).status,"Dentro de límites");
  assert.equal(calc({...data,hs:0.04}).parts.plates,"No cumple");
  assert.equal(calc({...data,hs:0.04}).status,"No cumple");
});

test("Diseño · descarta anclajes pendientes, sobrecarga y estimaciones fuera de rango",()=>{
  for(const params of [{fixity:"fixed"},{Hext:50},{epsFactor:100}]){
    assert.equal(designBearing({...base,...params}).candidates.length,0);
  }
  const d=designBearing({...base,epsLL:0.001,epsTL:0.02});
  assert.ok(d.candidates.length>0);
  for(const c of d.candidates){
    assert.ok(c.result.allOk && c.util<=0.95);
    assert.ok(calc(c.inputs).allOk);
    if(c.L!==base.L||c.W!==base.W||c.nInt!==base.nInt)assert.equal(c.inputs.epsLL,0);
  }
});

test("Informes · edición, revisión y demanda pendiente en XLSX, memoria y CSV",()=>{
  const r=calc({fixity:"fixed",thTol:0,edition:"Contrato 17"});
  const sheets=buildBearingSheets(r,null);
  assert.equal(sheets.length,5);
  const book=unzipSync(buildXlsx(sheets));
  const xml=Object.entries(book).filter(([k])=>k.startsWith("xl/")).map(([,b])=>strFromU8(b)).join("");
  for(const text of [xml,bearingCsv(r),JSON.stringify(buildMemoria(r))]){
    assert.match(text,/Contrato 17/);assert.match(text,/Requiere revisión/);
    assert.doesNotMatch(text,/NaN|requeridos null/);
  }
  assert.match(xml,/Falta Hext/);
  assert.match(JSON.stringify(buildBearingSheets(calc({edition:undefined}),null)),/Sin especificar/);
});

test("Apoyo · rechaza magnitudes inválidas y opciones fuera de catálogo",()=>{
  for(const bad of [{thTol:-0.1},{Hbr:-3},{Hext:-1},{anchorQty:1.5},{G:NaN},{epsLL:-1},{hardness:10},{anchorGrade:"otro"}])
    assert.equal(analyzeBearing({...base,...bad}).ok,false);
});

test("FHWA 6.1.2.4 · componente estática y combinación del apoyo fijo",()=>{
  const fixed={fixity:"fixed",PDC:160.6,PDW:0,PLL:129.9,Gtol:0,L:7.5,nInt:2,hs:0.12,
    thTol:0.005,thLL:0.000944,Hext:20,anchorQty:4};
  const r=calc(fixed);
  near(r.combined.gaSt,1.45,0.01);
  near(r.combined.gaCy,1.18,0.01);
  near(r.combined.grSt,0.281,0.001);
  near(r.combined.grCy,0.0531,0.001);
  near(r.combined.total,3.89,0.015);
  near(r.movement.dS,0);
  const residual=calc({...fixed,dExtra:0.3,dTrans:0.4,Hbr:4,Hext:3});
  near(residual.movement.dS,0.5);
  near(residual.anchor.Hslip,Math.hypot(residual.movement.k*0.3+4,residual.movement.k*0.4));
  near(residual.anchor.strength.load,3);assert.equal(residual.parts.anchor,"Requiere revisión");
  const high=calc({...fixed,PDC:350,PLL:0,thTol:0,thLL:0});
  assert.ok(!row(high,"B-axial-static").ok && row(high,"B-gamma").ok);
});

test("CDOT ejemplo 2 · campo de A, placas, estabilidad y servicio",()=>{
  const r=calc({method:"A",L:12,W:25,Lmax:0,Wmax:0,nInt:5,hri:0.5,hre:0.125,hs:0.125,
    G:0,hardness:50,PDC:102,PDW:0,PLL:42,epsTL:0.026});
  near(r.geom.S,8.11,0.005);
  near(row(r,"A-applic").demand,13.15,0.01);
  near(row(r,"A-stab").demand,3.5); near(row(r,"A-stab").capacity,4);
  near(r.reinf.hsSvc,0.020);near(r.reinf.hsFat,0.006,0.0005);
  near(r.reinf.hsReq,0.0625);
});

test("Método A · crédito opcional, recomendación y orientación",()=>{
  const props={method:"A",nInt:3,L:12,Lmax:12,W:24,hri:0.5,hre:0.25,thTol:0};
  const r=calc(props);
  near(row(r,"A-applic").demand,64/3);
  assert.ok(row(r,"A-applic").ok && !row(r,"A-guide").ok);
  assert.equal(r.parts.elastomer,"Requiere revisión");
  const credit=calc({...props,creditCoversA:true});
  near(row(credit,"A-applic").demand,16);
  near(row(calc({...props,creditCoversA:true,hre:0.249}),"A-applic").demand,64/3);
  assert.equal(row(calc({...props,creditCoversA:true,nearlySquareA:true}),"A-guide").ok,false);
  assert.equal(row(calc({...props,nInt:2}),"A-applic").ok,false);
  assert.equal(row(calc({...props,thLLZ:-0.002}),"A-axis").ok,false);
  assert.equal(row(calc({...props,W:12}),"A-guide").capacity,16);
  assert.match(JSON.stringify(buildMemoria(r)),/Recomendación por geometría/);
});

test("Placa perforada · resistencia, límites, versiones antiguas y diseño",()=>{
  const r=calc(), p=calc({plateNetRatio:0.5});
  near(p.reinf.hsSvc,4*r.reinf.hsSvc);near(p.reinf.hsFat,4*r.reinf.hsFat);
  assert.equal(p.parts.plates,"No cumple");
  for(const plateNetRatio of [0,-1,1.01,NaN,null])assert.equal(analyzeBearing({...base,plateNetRatio}).ok,false);
  const old={...base};delete old.plateNetRatio;delete old.nearlySquareA;delete old.creditCoversA;
  assert.deepEqual(analyzeBearing(old).reinf,r.reinf);
  const design=designBearing({...base,plateNetRatio:0.8});
  assert.ok(design.candidates.length);
  for(const c of design.candidates){
    near(c.result.reinf.factor,2.5);
    assert.ok(c.hs>=c.result.reinf.hsReq/0.95);
  }
});

test("WSDOT 10.4 y 10.7 · restricción independiente del deslizamiento",()=>{
  const model={method:"B",L:8,W:20,hri:0.5,hre:0.25,nInt:2,hs:0.075,G:0.165,Gtol:0,
    thTol:0,thPerm:0.01174,thLL:0.00303,PDC:1.34*160,PDW:0,PLL:0.316*160,Lexp:0};
  const r=calc(model);
  near(r.restraint.E,32.33,0.01);near(r.restraint.combined,0.184,0.001);
  near(r.reinf.hsSvc,0.069,0.0005);near(r.reinf.hsFat,0.013,0.0005);
  assert.equal(r.restraint.n,3);assert.ok(!r.anchor.required);
  const low=calc({...model,PDC:10});
  assert.ok(low.restraint.combined<1 && low.restraint.permanent>=1);
  assert.ok(low.anchor.required && low.anchor.pending && !low.allOk);
  near(low.anchor.Hslip,0);
  assert.match(bearingCsv(low),/Restricción por giro/);
  assert.match(JSON.stringify(buildBearingSheets(low,null)),/Giro · índice permanente/);
  assert.equal(calc({...model,hre:0.249}).restraint.n,2);
  assert.equal(calc({...model,method:"A"}).restraint,null);
});

test("WSDOT PGSuper 10.5 · γ por eje, giros, traslación y media cubierta",()=>{
  const data={L:8,W:20,nInt:2,hri:0.5,hre:0.25,hs:0.075,G:0.165,Gtol:0,PDC:215.6,PDW:0,PLL:50.51,
    thPerm:0.01174,thTol:0,thLL:0.00303,thTolZ:0.01,Lexp:0,dExtra:0.644};
  const r=calc(data);
  const [l,w]=r.axes;
  near(l.lambda,0.190,0.001);near(l.Da,1.395,0.002);near(w.Da,1.11,0.006);
  near(l.Dr,0.5);
  // La expresión publicada (NCHRP 596) da 0.300924, no el 0.302 impreso en WSDOT.
  near(w.Dr,0.300924,0.000001);assert.equal(l.n,3);
  near(l.gaSt,1.994,0.003);near(l.grSt,0.501,0.001);near(l.gsSt,0.429,0.001);
  near(l.grCy,0.129,0.001);near(w.grSt,1.60,0.01);
  near(l.total,3.97,0.012);near(w.total,3.85,0.015);
  near(row(r,"B-gamma-W").demand,w.total);
  const b=calc({...data,dTrans:-0.3,Hbr:2});
  near(b.axes[1].gsSt,0.2);near(b.axes[1].gsCy,0);near(b.axes[0].gsCy,2/(0.165*160));
  near(calc({...data,hre:0.249}).axes[0].grSt,l.grSt*1.5);
  assert.equal(r.supplementalStatus,"No cumple");
  assert.ok(!r.allOk);
});

test("CDOT ejemplo 2 · curvas y asentamientos independientes para cada capa",()=>{
  const c={method:"A",L:12,W:25,Lmax:0,Wmax:0,nInt:5,hri:0.5,hre:0.125,hs:0.125,
    G:0,hardness:50,PDC:102,PDW:0,PLL:43,epsTL:0.026,epsTLcover:0.026,epsD:0.0175,epsDcover:0.0175,epsLL:0.005,epsLLcover:0.005};
  const r=calc(c);
  near(r.strain.dDL,0.048125);near(r.strain.dLongTerm,0.06015625);near(r.strain.dLL,0.01375);
  near(r.strain.dTL,0.0715);assert.equal(r.strain.estimated,false);
  near(calc({...c,epsTL:0.04}).strain.dDL,r.strain.dDL);
  const cover=calc({...c,epsTLcover:0.08});
  assert.ok(!row(cover,"A-defl-cover").ok && row(cover,"A-defl").ok);
  assert.equal(cover.status,"No cumple");
  const partial=calc({...c,epsLL:0.06,epsLLcover:0});
  assert.ok(row(partial,"joint").estimated);
  assert.equal(partial.status,"No cumple");
  assert.ok(row(calc({...c,epsTLcover:0.07}),"A-defl-cover").ok);
  assert.equal(analyzeBearing({...base,...c,epsDcover:0.04}).ok,false);
});

test("G · tolerancia, dureza y estado del control complementario",()=>{
  const r=calc({G:0.16,Gtol:15});
  near(r.G.min,0.136);near(r.G.max,0.184);
  assert.ok(r.strain.dLL>calc({G:0.16,Gtol:0}).strain.dLL);
  const h=calc({G:0,thTol:0});
  near(h.G.min,0.13);near(h.G.max,0.20);
  assert.ok(!h.allOk && !row(h,"B-material").ok);
  assert.equal(calc().primaryStatus,"Dentro de límites");
  assert.equal(calc().supplementalStatus,"No cumple");
  for(const bad of [{epsD:-1},{epsTLcover:Infinity},{epsLLcover:0.01,PLL:0}]){
    assert.equal(analyzeBearing({...base,...bad}).ok,false);
  }
});

test("Viga real · IM solo en vehículo, servicio y resistencia separados",()=>{
  const girder=calculateAashto({...DEFAULT_AASHTO,IM:33});
  assert.ok(girder.ok);
  const fixedKind={...DEFAULT_AASHTO,IM:0};
  const zero=calculateAashto(fixedKind);
  assert.ok(zero.ok && girder.kind===zero.kind);
  const {PLL,PLLnoIM}=bearingInputsFromAashto(girder).inputs;
  near(PLLnoIM,bearingInputsFromAashto(zero).inputs.PLL);
  assert.ok(PLLnoIM>PLL/1.33 && PLLnoIM<PLL);
  const a=calc({method:"A",PLL,PLLnoIM});
  const b=calc({method:"A",PLL,PLLnoIM:0,gLL:2});
  assert.ok(a.strain.dTL<b.strain.dTL && a.loads.Pu<b.loads.Pu);
  near(a.strain.dLL,b.strain.dLL);near(a.loads.sTL,b.loads.sTL);
  near(calc({PLL,PLLnoIM}).strain.liveForTotal,PLL);
});

test("Curvas · cambios que invalidan el ensayo e informes",()=>{
  const input={...base,epsD:0.01,epsDcover:0.009,epsLLcover:0.001,epsTLcover:0.015,epsTL:0.025,epsLL:0.002};
  for(const [key,value] of [["PDC",99],["hri",0.4],["G",0.16],["method","A"]]){
    const result=bearingEdit(input,key,value);
    assert.equal(result.reset,true);
    for(const k of ["epsD","epsDcover","epsLLcover","epsTLcover","epsTL","epsLL"])assert.equal(result.patch[k],0);
  }
  assert.equal(bearingEdit(input,"author","Ana").reset,false);
  assert.equal(bearingEdit(input,"G",base.G).reset,false);
  const r=calc(input);
  const xml=Object.values(unzipSync(buildXlsx(buildBearingSheets(r,null)))).map(b=>strFromU8(b)).join("");
  for(const t of [xml,bearingCsv(r),JSON.stringify(buildMemoria(r))]){
    assert.match(t,/Deformación combinada · W/);assert.match(t,/omplementarios/);assert.doesNotMatch(t,/NaN|undefined/);
  }
});

test("WSDOT 10.8 y CDOT ejemplo 2 · rigidez y deslizamiento de servicio",()=>{
  const w=calc({L:8,W:20,hri:0.5,nInt:2,hre:0.25,PDC:215.6,PDW:0,G:0.165,Gtol:0,
    Lexp:0,dExtra:0.644,thTol:0,thLL:0});
  near(w.anchor.Hslip,11.33,0.005);near(w.anchor.slipLimit,43.12);
  assert.equal(w.anchor.required,false);
  const c=calc({method:"A",G:0,hardness:50,L:12,W:25,nInt:5,hri:0.5,hre:0.125,
    Lexp:0,dExtra:1.068,PDC:102,PDW:0,PLL:43});
  near(c.anchor.slipLimit/c.movement.k,1.438,0.001);
  near(c.anchor.Hslip,0.13*300*1.068/2.75);assert.ok(!c.anchor.required);
});

test("Servicio · el frenado se suma en L, la envolvente externa no se duplica",()=>{
  const i={method:"A",Lexp:0,G:0.15,Gtol:0,dExtra:0.3,dTrans:-0.4,Hbr:3};
  const r=calc(i), k=0.15*240/2.5;
  near(r.anchor.Hlong,k*0.3+3); near(r.anchor.Htrans,k*0.4);
  near(r.anchor.Hmotion,Math.hypot(k*0.3+3,k*0.4));
  near(r.movement.dS,Math.hypot(0.3+3/k,0.4));
  near(calc({...i,Hservice:5}).anchor.Hslip,r.anchor.Hslip);
  const larger=calc({...i,Hservice:17,Hext:18});
  near(larger.anchor.Hslip,17);near(row(larger,"anchor").demand,18);
  assert.ok(larger.anchor.required && larger.anchor.slipStatus==="Suficiente");
  assert.ok(!larger.anchor.pending);
});

test("Fricción · reacción ascendente, igualdad, ausencia de contacto y μ nulo",()=>{
  const i={method:"A",Lexp:0,PDC:100,PDW:25,PLL:40,Pmin:110,upliftService:10,Hservice:20};
  const r=calc(i);
  near(r.anchor.normal,100);near(r.anchor.slipLimit,20);
  assert.equal(r.anchor.required,false);near(row(r,"friction").dc,1);
  near(calc({...i,PLL:90}).anchor.slipLimit,20);
  near(calc({...i,Pmin:0}).anchor.slipLimit,18);
  const s=calc({...i,Hservice:20.001});
  assert.ok(s.anchor.required && s.anchor.pending && !s.allOk);
  assert.equal(s.parts.anchor,"Requiere revisión");
  const none=calc({...i,friction:0,Hservice:0});
  assert.equal(none.anchor.slipRatio,null);assert.ok(none.anchor.required);
  for(const upliftService of [110,111]){
    const props={...i,upliftService,Hext:30,anchorQty:8};
    const x=calc(props);near(x.anchor.slipLimit,0);
    assert.equal(x.status,"No cumple");assert.equal(row(x,"contact").ok,false);
    assert.equal(designBearing({...base,...props}).candidates.length,0);
  }
});

test("FHWA 6.14 · nominal de dos anclajes y reparto independiente de la rosca",()=>{
  // Solo se reproduce la aritmética histórica con Fub de 60 ksi, sin asignar grado A307.
  near(2*nominalBoltShear(1,60),45.2,0.05);
  near(2*0.75*nominalBoltShear(1,60),33.9,0.05);
  for(const [anchorGrade,fu] of [["F1554-36",58],["F1554-55",75],["F1554-105",125]]){
    const i={fixity:"fixed",thTol:0,anchorGrade,Hext:20,anchorDia:1,anchorQty:2};
    const a=calc(i).anchor;
    near(a.strength.capacity,2*0.75*0.8*0.48*Math.PI/4*fu);
    near(a.strength.capacity,calc({...i,threadsInShear:false}).anchor.strength.capacity);
    near(calc({...i,anchorEfficiency:1}).anchor.strength.capacity,a.strength.capacity/0.8);
    assert.equal(a.nReq,Math.ceil(20/a.strength.perBolt));
  }
});

test("Anclaje · el mayor D/C gobierna aunque su fuerza sea menor",()=>{
  const i={fixity:"fixed",thTol:0,Hext:20,Hextreme:23,anchorDia:1,anchorQty:2,extremePhi:1};
  const r=calc(i);assert.ok(row(r,"anchor").dc>row(r,"anchor-event").dc);
  assert.equal(r.anchor.nReq,2);
  const event=calc({...i,Hextreme:40});
  assert.equal(event.anchor.nReq,3);assert.equal(event.parts.anchor,"No cumple");
  assert.equal(event.governing.id,"anchor-event");
  const missing=calc({...i,extremePhi:0});assert.equal(missing.parts.anchor,"Requiere revisión");
  assert.equal(missing.anchor.nReq,null);
  assert.equal(designBearing({...base,...i,extremePhi:0}).candidates.length,0);
  assert.equal(calc({...i,Hext:100,extremePhi:0}).parts.anchor,"No cumple");
  assert.equal(calc({...i,Hext:0,Hextreme:100}).parts.anchor,"No cumple");
});

test("Compatibilidad · materiales sin respaldo, valores inválidos y versiones anteriores",()=>{
  for(const anchorGrade of ["A307","A325"]){
    const r=calc({anchorGrade,Hext:10,thTol:0});
    assert.equal(r.anchor.nReq,null);assert.equal(r.anchor.strength.capacity,null);
    assert.equal(r.parts.anchor,"Requiere revisión");assert.ok(!r.allOk);
    assert.equal(designBearing({...base,anchorGrade,Hext:10}).candidates.length,0);
  }
  for(const bad of [{friction:-0.01},{upliftService:-5},{Hextreme:NaN},{extremePhi:1.5},{anchorPhi:0},{anchorEfficiency:0},{Hservice:-1}]){
    assert.equal(analyzeBearing({...base,...bad}).ok,false);
  }
  const old={...base};for(const k of ["friction","Hservice","upliftService","anchorPhi","anchorEfficiency","Hextreme","extremePhi"])delete old[k];
  assert.deepEqual(analyzeBearing(old).anchor,calc().anchor);
  const report=calc({Hext:20,Hextreme:30,extremePhi:0});
  for(const text of [bearingCsv(report),JSON.stringify(buildMemoria(report)),JSON.stringify(buildBearingSheets(report,null))]){
    assert.match(text,/evento extremo/i);assert.match(text,/concreto/);assert.doesNotMatch(text,/NaN|undefined|0.38 · Ab/);
  }
});
