export interface SheetChart {
  row: number;
  kind: "line" | "bar";
  title: string;
  categories: (string | number)[];
  series: {name: string; values: number[]}[];
}

const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const drawing = "http://schemas.openxmlformats.org/drawingml/2006";
const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
const xml = (v: string | number) => String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const relationships = (targets: string[], type: string) => `<Relationships xmlns="${pkg}">${targets.map((t,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${type}" Target="${t}"/>`).join("")}</Relationships>`;
function points(values: (string | number)[]) {
  return `<c:ptCount val="${values.length}"/>` + values.map((v,i)=>typeof v === "number" && !Number.isFinite(v) ? "" : `<c:pt idx="${i}"><c:v>${xml(v)}</c:v></c:pt>`).join("");
}
function chartXml(c: SheetChart) {
  const bar=c.kind==="bar";
  const series=c.series.map((s,i)=>`<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${xml(s.name)}</c:v></c:tx><c:cat><c:strLit>${points(c.categories)}</c:strLit></c:cat><c:val><c:numLit><c:formatCode>General</c:formatCode>${points(s.values)}</c:numLit></c:val></c:ser>`).join("");
  const type=bar?"barChart":"lineChart";
  return `<c:chartSpace xmlns:c="${drawing}/chart" xmlns:a="${drawing}/main"><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${xml(c.title)}</a:t></a:r></a:p></c:rich></c:tx></c:title><c:plotArea><c:layout/><c:${type}>${bar?'<c:barDir val="col"/>':''}<c:grouping val="${bar?'clustered':'standard'}"/>${series}<c:axId val="1"/><c:axId val="2"/></c:${type}><c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="b"/><c:crossAx val="2"/></c:catAx><c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="l"/><c:majorGridlines/><c:crossAx val="1"/></c:valAx></c:plotArea><c:legend><c:legendPos val="b"/></c:legend><c:plotVisOnly val="1"/></c:chart></c:chartSpace>`;
}
export function chartParts(charts:SheetChart[], sheet:number) {
  const path = "xl/drawings/drawing"+sheet+".xml";
  const anchors=charts.map((c,i)=>`<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.row-1}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="6600000" cy="2650000"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i+1}" name="${xml(c.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${drawing}/chart"><c:chart xmlns:c="${drawing}/chart" r:id="rId${i+1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`).join("");
  const files=[
    {name:path,xml:`<xdr:wsDr xmlns:xdr="${drawing}/spreadsheetDrawing" xmlns:a="${drawing}/main" xmlns:r="${rel}">${anchors}</xdr:wsDr>`},
    {name:`xl/worksheets/_rels/sheet${sheet}.xml.rels`,xml:relationships([`../drawings/drawing${sheet}.xml`],"drawing")},
    {name:`xl/drawings/_rels/drawing${sheet}.xml.rels`,xml:relationships(charts.map((_,i)=>`../charts/chart${sheet}_${i+1}.xml`),"chart")},
    ...charts.map((c,i)=>({name:`xl/charts/chart${sheet}_${i+1}.xml`,xml:chartXml(c)}))
  ];
  const overrides=files.filter(f=>f.name.endsWith(".xml")).map(f=>`<Override PartName="/${f.name}" ContentType="application/vnd.openxmlformats-officedocument.drawing${f.name===path?"":"ml.chart"}+xml"/>`).join("");
  return {files,overrides};
}