import type { AnchorGrade, BearingInputs } from "./engine";

// Valores de referencia para predimensionar. Se conservan las opciones antiguas
// sin asignar resistencia de anclaje a pernos sin una especificación aplicable.
export const ANCHOR_GRADES: Record<AnchorGrade, {label:string; Fub:number|null}> = {
  "F1554-36": {label:"ASTM F1554 Gr. 36", Fub:58},
  "F1554-55": {label:"ASTM F1554 Gr. 55", Fub:75},
  "F1554-105": {label:"ASTM F1554 Gr. 105", Fub:125},
  A307: {label:"ASTM A307 · revisar grado", Fub:null},
  A325: {label:"ASTM A325 · fuera de alcance", Fub:null},
};

export const horizontalDefaults = {
  friction: 0.2, upliftService: 0, Hservice: 0,
  anchorPhi: 0.75, anchorEfficiency: 0.8, Hextreme: 0, extremePhi: 0,
};

export const connectionNote = "Solo se calcula el acero a corte directo en un plano. Quedan por revisar la flexión, la tracción y su interacción, los agujeros, las placas de conexión, el concreto, el empotramiento y el detalle sísmico.";

export function validateHorizontal(i:BearingInputs):string[] {
  const errors:string[]=[];
  for(const key of Object.keys(horizontalDefaults) as (keyof typeof horizontalDefaults)[]){
    const v=i[key]??horizontalDefaults[key];
    if(!Number.isFinite(v) || v<0)errors.push("Revisa el dato horizontal "+key+".");
  }
  if((i.friction??0)>1)errors.push("El coeficiente de fricción debe estar entre 0 y 1.");
  for(const v of [i.anchorPhi??horizontalDefaults.anchorPhi,i.anchorEfficiency??horizontalDefaults.anchorEfficiency]){
    if(v<=0 || v>1)errors.push("φ de resistencia y el factor de reparto deben ser mayores que 0 y como máximo 1.");
  }
  if((i.extremePhi??0)>1)errors.push("φ de evento extremo no puede superar 1.");
  return errors;
}

// AASHTO histórico 6.13.2.12-1, FDOT §3.3. Sin crédito por excluir la rosca.
export const nominalBoltShear=(diameter:number,Fu:number)=>0.48*(Math.PI*diameter**2/4)*Fu;

export function checkAnchorage(i:BearingInputs, Pmin:number, k:number, dLong:number, byRotation:boolean) {
  const mu=i.friction??horizontalDefaults.friction;
  const uplift=i.upliftService??0;
  const normal=Math.max(0,Pmin-uplift);
  const slipLimit=mu*normal;
  const Hlong=k*dLong+i.Hbr;
  const Htrans=k*Math.abs(i.dTrans);
  const Hmotion=Math.hypot(Hlong,Htrans);
  const Hslip=Math.max(Hmotion,i.Hservice??0);
  const slipRatio=slipLimit>0 ? Hslip/slipLimit : null;
  const slipStatus=normal===0?"Sin contacto":mu===0?"Sin crédito":Hslip>slipLimit?"Insuficiente":"Suficiente";
  const extreme=i.Hextreme??0;
  const reasons:string[]=[];
  if(i.fixity==="fixed")reasons.push("restricción fija");
  if(byRotation)reasons.push("giro sin placas exteriores adheridas");
  if(normal===0)reasons.push("sin compresión en el asiento");
  else if(mu===0)reasons.push("sin crédito de fricción");
  else if(Hslip>slipLimit)reasons.push("fricción insuficiente");
  if(i.Hext>0)reasons.push("demanda de resistencia declarada");
  if(extreme>0)reasons.push("evento extremo declarado");
  const required=reasons.length>0;
  const reason=required?reasons.join(" · "):"fricción suficiente para las acciones indicadas";
  const {label:grade,Fub}=ANCHOR_GRADES[i.anchorGrade];
  const phi=i.anchorPhi??horizontalDefaults.anchorPhi;
  const efficiency=i.anchorEfficiency??horizontalDefaults.anchorEfficiency;
  const extremePhi=i.extremePhi??0;
  const Ab=Math.PI*i.anchorDia**2/4;
  const Rn=Fub===null?null:nominalBoltShear(i.anchorDia,Fub);
  const missingBolts=i.anchorQty===0 || i.anchorDia===0;
  const steelCase=(load:number,factor:number,problem:string)=>{
    const perBolt=Rn===null || factor===0 ? null : factor*efficiency*Rn;
    const capacity=perBolt===null ? null : i.anchorQty*perBolt;
    const issue=Fub===null?"Material fuera de alcance":problem;
    const number=issue || !perBolt ? null : Math.ceil(load/perBolt);
    return {load, factor, perBolt, capacity, issue, number};
  };
  // Nunca sumar una envolvente factorizada a servicio ni restarle fricción.
  const strength=steelCase(i.Hext,phi,i.Hext===0?"Falta Hext":i.Hext<Hslip?"Revisar Hext inferior a servicio":"");
  const event=extreme>0?steelCase(extreme,extremePhi,extremePhi===0?"Falta φ de evento extremo":""):null;
  const issues=required?[...new Set([strength.issue,event?.issue].filter(Boolean))].join(" · "):"";
  const pending=!!issues;
  const nReq=!required?0:pending || strength.number===null ? null : Math.max(strength.number,event?.number??0);
  return {mu,uplift,normal,slipLimit,slipRatio,slipStatus,Hlong,Htrans,Hmotion,Hslip,
    required,reason,byRotation,grade,Fub,phi,efficiency,Ab,Rn,nProv:i.anchorQty,missingBolts,
    strength,event,issues,pending,nReq};
}
