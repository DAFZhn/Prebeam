import type { ToolDef } from "./types";
import { shearTool } from "./shear";
import { continuousTool } from "./continuous";
import { aashtoTool } from "./aashto";
import { bridgeDeckTool } from "./bridgeDeck";
import { bearingTool } from "./bearing";
import { abutmentTool } from "./abutment";
export const TOOLS: ToolDef[] = [shearTool, continuousTool, aashtoTool, bridgeDeckTool, bearingTool, abutmentTool];
export const DEFAULT_TOOL_ID = TOOLS[0].id;
export function findTool(id: string | null | undefined): ToolDef { return TOOLS.find((t) => t.id === id) ?? TOOLS[0]; }
