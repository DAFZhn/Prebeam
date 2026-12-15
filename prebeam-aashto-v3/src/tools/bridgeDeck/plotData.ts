type Address = [number, string];
type Series = [string, ...Address[]];
type Chart = {
  title: string;
  unit: string;
  labels: string[];
  series: Series[];
};
export const charts: Record<string, Chart[]> = {
  losa: [
    { title: "Momentos de diseño por sección", unit: "kip·ft", labels: ["Voladizo M(−)", "Apoyo M(−)", "Claro M(+)"],
      series: [["Servicio I", [7,"C5"], [8,"C5"], [9,"C5"]], ["Resistencia I", [7,"C6"], [8,"C6"], [9,"C6"]], ["Resistencia a flexión φMn", [7,"C49"], [8,"C49"], [9,"C50"]]] },
    { title: "Acero a flexión por franja de diseño", unit: "in²", labels: ["Voladizo", "Apoyo", "Claro"],
      series: [["Requerido", [7,"C20"], [8,"C20"], [9,"C20"]], ["Provisto", [7,"C22"], [8,"C22"], [9,"C22"]]] },
    { title: "Cortante ingresado para grúa 45G", unit: "kip", labels: ["Voladizo", "Apoyo", "Claro"],
      series: [["Vu", [6,"E126"], [6,"E127"], [6,"E128"]]] },
  ],
  diafragma: [
    { title: "Magnitud de momentos por combinación", unit: "kip·ft", labels: ["M(−)", "M(+)"],
      series: [["Servicio I", [1,"C78"], [1,"C79"]], ["Resistencia I", [1,"C82"], [1,"C83"]]] },
    { title: "Cortante de los casos de diafragma", unit: "kip", labels: ["M(−)", "M(+)"],
      series: [["Cortante último Vu", [2,"F63"], [3,"F61"]], ["Cortante nominal Vn", [2,"F130"], [3,"F128"]]] },
  ],
  barrera: [
    { title: "Carga transversal y resistencia nominal", unit: "kip", labels: ["Caso principal", "Caso con desarrollo"],
      series: [["Carga Ft", [4,"E121"], [4,"E184"]], ["Resistencia Rw", [4,"E120"], [4,"E183"]]] },
    { title: "Transferencia entre barrera y losa", unit: "kip/ft", labels: ["Interfaz"],
      series: [["Demanda VCT", [4,"E128"]], ["Cortante nominal Vn", [4,"E132"]]] },
    { title: "Flexión del voladizo con interacción axial", unit: "kip·ft/ft", labels: ["Voladizo"],
      series: [["Demanda Mu", [4,"E220"]], ["Resistencia ajustada", [4,"E219"]]] },
  ],
  baranda: [
    { title: "Referencia de muro continuo · no verifica postes", unit: "kip", labels: ["Baranda"],
      series: [["Carga Ft", [5,"E191"]], ["Resistencia Rw", [5,"E190"]]] },
    { title: "Cortante de la baranda", unit: "kip", labels: ["Viga", "Poste"],
      series: [["Demanda Vu", [5,"F85"], [5,"F195"]], ["Cortante nominal Vn", [5,"F139"], [5,"F249"]]] },
  ],
};
export const auxiliary=[{name:"β", unit:"β", header:22, rows:[24,25,27,28,29,30,31,32,33,34]},
      {name:"θ", unit:"θ (°)", header:4, rows:[6,7,9,10,11,12,13,14,15,16]}];

export const plotCells:Address[]=Object.values(charts).flat().flatMap(c=>c.series.flatMap(([, ...cells])=>cells));
for(const item of auxiliary){
  for(const r of item.rows)plotCells.push([10,"B"+r]);
  for(const col of "CDEFGHIJK")
    for(const r of [item.header,...item.rows])plotCells.push([10,col+r]);
}
