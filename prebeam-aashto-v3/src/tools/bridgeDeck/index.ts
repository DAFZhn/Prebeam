import type { ToolDef } from "../types";
import BridgeDeckTool from "./BridgeDeckTool";

export const bridgeDeckTool: ToolDef = {
  id: "bridge-deck",
  label: "Losa, barreras, diafragmas y barandas",
  group: "Puentes",
  title: "Análisis de losa de puente, barreras, diafragmas y barandas",
  summary: "Memoria interactiva de cálculo con gráficas y exportación del libro completo.",
  Component: BridgeDeckTool,
};