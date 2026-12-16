import { parentPort, workerData } from "node:worker_threads";
import { calculate } from "../src/lib/calc";
import { calculateContinuous } from "../src/tools/continuous/engine";
import { calculateAashto } from "../src/tools/aashto/engine";
import { analyzeBearing } from "../src/tools/bearing/engine";
import { analyze, isResult } from "../src/tools/abutment/engine/abutment";
import { buildShearSheets } from "../src/tools/shear/exportXlsx";
import { buildContinuousSheets } from "../src/tools/continuous/exportXlsx";
import { buildAashtoSheets } from "../src/tools/aashto/exportXlsx";
import { buildBearingSheets } from "../src/tools/bearing/exportXlsx";
import { buildSheets } from "../src/tools/abutment/exportXlsx";
import { sheets, readCell } from "../src/tools/bridgeDeck/model";
import { summary } from "../src/tools/bridgeDeck/summary";
import type { Sheet } from "../src/lib/xlsx";

import { shearChart } from "../src/lib/shearChart";
import { aashtoPlotData } from "../src/tools/aashto/plotData";
import { chartData } from "../src/tools/abutment/chartData";
import { external, impactReview, scope } from "../src/tools/bridgeDeck/impact";
import { plotCells } from "../src/tools/bridgeDeck/plotData";
import { shearChecks, solveDeck } from "../src/tools/bridgeDeck/engine";

// One worker per report. Only data required to draw the plots leaves the worker.
let plots:unknown;
function report(tool:string,i:any):Sheet[]{
  switch(tool){
    case "shear-simple": {const r=calculate(i);if(!r.ok)return [];
      plots={data:shearChart(i,r),half:i.L/2,xCrit:r.xCrit,governing:r.restr.governing};
      return buildShearSheets(i,r);
    }
    case "continuous-beam": {const r=calculateContinuous(i);if(!r.ok)return [];
      plots={res:{dense:r.dense,total:r.total,nodes:r.nodes.map(({index,X,kind})=>({index,X,kind}))}};
      return buildContinuousSheets(i,r);
    }
    case "aashto-bridge-girder": {const r=calculateAashto(i);if(!r.ok)return [];
      plots=aashtoPlotData(r);
      return buildAashtoSheets(i,r);
    }
    case "aashto-elastomeric-bearing": {const r=analyzeBearing(i);if(!r.ok)return [];
      plots={res:{inp:{L:i.L,W:i.W,hre:i.hre,hri:i.hri,hs:i.hs,nInt:i.nInt,anchorQty:i.anchorQty,anchorDia:i.anchorDia},geom:r.geom,anchor:{required:r.anchor.required}}};
      return buildBearingSheets(r,null);
    }
    case "bridge-abutment": {const r=analyze(i);if(!isResult(r))return [];
      plots={data:chartData(i,r),qa:i.qa,Lt:i.Lt,Lh:r.Lh,heelDiagram:r.heelDiagram,toeDiagram:r.toeDiagram,combos:r.combos.map(({def})=>({def}))};
      return buildSheets(i,r);
    }
    case "bridge-deck": {
      const {__summary, ...edits}=i;
      const rows=Object.entries(edits).map(([key,v])=>{
        const [id,address]=key.split(":");
        return [sheets.find(s=>s.id===Number(id))?.name,address,String(v)];
      });
      const result:Sheet[]=[];
      const values=solveDeck(edits);
      plots={values:Object.fromEntries(plotCells.map(([id,address])=>[id+":"+address,readCell(id,address,values)])),partial:false};
      result.push({name:"Revisión parcial · cortante",rows:[
        ["Sección","S (in)","S máx. (in)","Av (in²)","Resultado"],
        ...shearChecks(values).map(c=>[c.name,c.spacing,c.limit,c.provided,[c.status,...c.issues].join(" · ")]),
        ["Recalculado con el motor actual. Verifica las acciones externas y los materiales. El modelo de muro no acredita postes ni impacto."]
      ]});
      for(const id of [4,5] as const){
        const review=impactReview(id,values);
        result.push({name:(id===4?"Barrera":"Baranda")+" · "+review.level,rows:[
          ["Impacto transversal",review.status], ...review.checks,
          ["Transferencia y anclaje","Resultado"], ...review.connection,
          ["Caso del voladizo","Mu (kip·ft/ft)","Resistencia (kip·ft/ft)","Estado"], ...review.cases,
          ["Acciones y factores","Valor"], ...review.detail, [review.note], [external], [scope]
        ]});
      }
      result.push({name:"Luz de distribución",rows:[
        [String(readCell(6,"E148",values)),readCell(6,"E147",values),"ft"],
        [String(readCell(6,"E149",values)),external]
      ]});
      for(const [name,items] of Object.entries(summary)){
        result.push({name,rows:items.map(([label,id,address,unit])=>[label,readCell(id,address,values),typeof readCell(id,address,values)==="number"?unit:""])});
      }
      if(rows.length)result.push({name:"Entradas modificadas",rows});
      return result;
    }
    default:return [];
  }
}
if(parentPort){
  const data=report(workerData.tool,JSON.parse(workerData.payload));
  parentPort.postMessage({plots,sheets:data.map(({name,rows})=>({name,rows:rows.map(row=>row.map(c=>c && typeof c==="object"?{v:c.v,s:c.s}:c))}))});
}
