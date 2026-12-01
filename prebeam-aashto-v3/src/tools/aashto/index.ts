import type { ToolDef } from "../types";
import AashtoTool from "./AashtoTool";
export const aashtoTool: ToolDef = {
  id: "aashto-bridge-girder", label: "Viga de puente · AASHTO LRFD (HL-93)", group: "Puentes",
  title: "Análisis de viga de puente según AASHTO LRFD",
  summary: "Viga pretensada con losa compuesta bajo carga HL-93: factores de distribución, Resistencia I / Servicio / Fatiga, flexión, cortante MCFT, estribos y deflexión.",
  Component: AashtoTool,
};
