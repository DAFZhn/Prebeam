import { createRoot } from "react-dom/client";
import { ShearPlots } from "../src/components/Charts";
import ContinuousCharts from "../src/tools/continuous/ContinuousCharts";
import { AashtoPlots } from "../src/tools/aashto/AashtoCharts";
import { AbutmentPlots } from "../src/tools/abutment/components/Charts";
import BearingSchematic from "../src/tools/bearing/BearingSchematic";
import { DeckPlots } from "../src/tools/bridgeDeck/DeckPlots";

const {tool,plots}=JSON.parse(document.getElementById("plot-series")!.textContent!);
function ReportPlots(){
  switch(tool){
    case "shear-simple":return <ShearPlots {...plots}/>;
    case "continuous-beam":return <ContinuousCharts {...plots}/>;
    case "aashto-bridge-girder":return <AashtoPlots {...plots}/>;
    case "bridge-abutment":return <AbutmentPlots {...plots}/>;
    case "aashto-elastomeric-bearing":return <BearingSchematic {...plots}/>;
    case "bridge-deck":return <>
      {plots.partial && <p className="notice">Esta versión solo conserva algunos resultados. Para compartir todas las gráficas, vuelve a calcular la losa y guarda una nueva versión.</p>}
      {Object.entries({losa:"Losa",diafragma:"Diafragma",barrera:"Barrera",baranda:"Baranda",auxiliar:"Curvas de β y θ"})
        .filter(([group])=>!plots.partial || group!=="auxiliar")
        .map(([group,label])=><div key={group}><h3>{label}</h3>
          <DeckPlots group={group} values={plots.values} readCell={(id,address,values)=>values[id+":"+address]??null}/>
        </div>)}
    </>;
    default:return null;
  }
}
createRoot(document.getElementById("report-plots")!).render(<ReportPlots/>);
