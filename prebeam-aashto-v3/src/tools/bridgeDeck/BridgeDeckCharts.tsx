import { DeckPlots } from "./DeckPlots";
import { readCell, type Values } from "./model";
export default function BridgeDeckCharts({ group, values }: { group: string; values: Values }) {
  return <DeckPlots group={group} values={values} readCell={readCell}/>;
}
