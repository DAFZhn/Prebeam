import { denseCurve, type Inputs, type Result } from "./calc";
export function shearChart(inp:Inputs,res:Result){
    const dense = denseCurve(inp,res,120), st = new Set(res.rows.map((r)=>Math.round(r.x*1e4)/1e4));
    return dense.map((r) => { const isSt=st.has(Math.round(r.x*1e4)/1e4),stRow=isSt?res.rows.find((q)=>Math.abs(q.x-r.x)<1e-3):undefined;
      return { x:Math.round(r.x*1000)/1000,Vu:r.Vu,phiVc:r.phiVcUtil,phiVcMin:r.phiVcMin,phiVcMax:r.phiVcMax,Mu:r.Mu,sTheo:r.sTheo>0?r.sTheo:null,sMax:r.sMax,VuSt:isSt?r.Vu:null,sReal:stRow&&stRow.sReal>0?stRow.sReal:stRow?null:undefined }; });
}
