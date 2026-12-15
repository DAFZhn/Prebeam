import { sheets, keyOf, type CellValue, type Edits, type Values } from "./model";

// Solo se interpretan las expresiones fijas de la plantilla, nunca texto de usuarios.
type Get = (key: string) => CellValue;
type Expr = (get: Get) => CellValue;
const cells = new Map(sheets.flatMap(s=>s.cells.map(c=>[keyOf(s.id,c.a), c] as const)));
const tables: Record<string,[number,string,number,number]> = {
  barras:[6,"L",5,14], Theta_table:[10,"B",5,17], Betta_table:[10,"B",23,35],
  tabla:[10,"M",21,29], TABLAEXT:[10,"Q",21,29],
};

function num(v: CellValue) {
  if(typeof v!=="number" || !Number.isFinite(v)) throw Error("Valor numérico inválido");
  return v;
}

function lookup(get:Get, name:string, key:number, column:number) {
  const [sheet,first,start,end]=tables[name];
  const col=String.fromCharCode(first.charCodeAt(0)+column-1);
  for(let row=end;row>=start;row--){
    const current=num(get(keyOf(sheet,first+row)));
    if(key===current || (name!=="barras" && key>current)) return get(keyOf(sheet,col+row));
  }
  throw Error("Dato fuera de la tabla "+name);
}

const precedence: Record<string,number> = {"=":1,"<":1,">":1,"<=":1,">=":1,"+":2,"-":2,"*":3,"/":3,"^":4};
function binary(op:string,a:CellValue,b:CellValue) {
  if(op==="=")return a===b;
  const x=num(a), y=num(b);
  switch(op) {
    case "+": return x+y;
    case "-": return x-y;
    case "*": return x*y;
    case "/": return num(x/y);
    case "^": return num(x**y);
    case ">": return x>y;
    case "<": return x<y;
    case ">=": return x>=y;
    case "<=": return x<=y;
    default: throw Error("Operador desconocido");
  }
}

function call(fn:string,args:Expr[],get:Get): CellValue {
  if(fn==="IF")return args[0](get)?args[1](get):args[2](get);
  if(fn==="VLOOKUP")return lookup(get,String(args[1](get)),num(args[0](get)),num(args[2](get)));
  if(fn==="CONCATENATE")return args.map(f=>f(get)).join("");
  const values=args.map(f=>num(f(get)));
  const [a,b]=values;
  switch(fn){
    case "MIN":return Math.min(...values);
    case "MAX":return Math.max(...values);
    case "SUM":return values.reduce((s,v)=>s+v,0);
    case "INT":return Math.floor(a);
    case "ABS":return Math.abs(a);
    case "TAN":return Math.tan(a);
    case "PI":return Math.PI;
    case "ROUND":case "ROUNDUP":case "ROUNDDOWN":{
      const round=fn==="ROUND"?Math.round:fn==="ROUNDUP"?Math.ceil:Math.floor;
      return Math.sign(a)*round(Number((Math.abs(a)*10**b).toPrecision(15)))/10**b;
    }
    default:throw Error("Función no admitida "+fn);
  }
}

function compile(sheet:number,formula:string):Expr {
  const source=formula.slice(1).replace(/\$/g,"").replace(/([A-Z]+)(\d+):\1(\d+)/g,
    (_,c:string,a:string,b:string)=>Array.from({length:+b-+a+1},(_,i)=>c+(+a+i)).join(","));
  const tokens=source.match(/"[^"]*"|'[^']+'!|[A-Za-z_]\w*|\d+(?:\.\d+)?|<=|>=|\S/g)??[];
  let index=0;
  const take=()=>tokens[index++];
  const expect=(s:string)=>{if(take()!==s) throw Error(formula)};
  function atom():Expr {
    let token=take(), id=sheet;
    if(token==="+")return atom();
    if(token==="-"){const f=atom();return get=>-num(f(get))}
    if(token==="("){const f=expr();expect(")");return f}
    if(token.startsWith('"'))return ()=>token.slice(1,-1);
    if(token.startsWith("'")){
      id=sheets.find(s=>s.name===token.slice(1,-2))!.id;
      token=take();
    }
    if(/^\d/.test(token))return ()=>Number(token);
    if(token==="FALSE")return ()=>false;
    if(token in tables)return ()=>token;
    if(token==="fc" || token==="fy")token=token==="fc"?"E21":"E22";
    if(/^[A-Z]+\d+$/.test(token)){
      const k=keyOf(id,token);
      if(k==="1:C33" || k==="6:C39")return ()=>0; // Celdas vacías en la plantilla.
      if(!cells.has(k))throw Error("Referencia ausente "+k+" en "+formula);
      return get=>get(k);
    }
    expect("(");
    const args:Expr[]=[];
    if(tokens[index]!==")"){
      args.push(expr());
      while(tokens[index]===","){take();args.push(expr())}
    }
    expect(")");
    return get=>call(token,args,get);
  }
  function expr(min=1):Expr {
    let left=atom();
    while(precedence[tokens[index]]>=min){
      const op=take(), l=left, r=expr(precedence[op]+1);
      left=get=>binary(op,l(get),r(get));
    }
    return left;
  }
  const result=expr();
  if(index!==tokens.length)throw Error(formula);
  return result;
}

const formulas = new Map<string,Expr>();
for(const [k,c] of cells)if(c.formula)formulas.set(k,compile(Number(k.split(":")[0]),c.formula));

export function normalizeDeck(raw: Edits) {
  const edits={...raw};
  // Anteriormente C109 y F117 podían divergir. La separación provista tiene prioridad.
  if (edits["7:C109"] !== undefined) {
    edits["7:F117"] ??= edits["7:C109"];
    delete edits["7:C109"];
  }
  return edits;
}

export const sections = [
  { group:"losa", name:"Voladizo", id:7, row:117, vu:74, theta:86, beta:95 },
  { group:"diafragma", name:"Momento negativo", id:2, row:120, vu:63, theta:75, beta:98 },
  { group:"diafragma", name:"Momento positivo", id:3, row:118, vu:61, theta:73, beta:96 },
  { group:"baranda", name:"Viga", id:5, row:129, vu:85, theta:98, beta:107 },
  { group:"baranda", name:"Poste", id:5, row:239, vu:195, theta:208, beta:217 }
];

export function solveDeck(raw:Edits) {
  const edits=normalizeDeck(raw);
  for(const [k,v] of Object.entries(edits)){
    const cell=cells.get(k);
    if(!cell?.edit || (typeof cell.v==="string" ? typeof v!=="string" || !/^TL-[1-6]$/.test(v) : !Number.isFinite(v)))
      throw Error("Entrada inválida en "+k);
  }
  const values:Values={...edits};
  const pending=new Set<string>();
  const get:Get=k=>{
    if(Object.prototype.hasOwnProperty.call(values,k))return values[k];
    if(pending.has(k))throw Error("Referencia circular "+k);
    pending.add(k);
    const fn=formulas.get(k);
    const v=fn?fn(get):cells.get(k)!.v;
    if(typeof v==="number")num(v);
    pending.delete(k);
    return values[k]=v;
  };
  for (const k of ["1:C9","1:C10","1:C11","1:C17","4:E21","4:E22","5:E21","5:E22","5:E28","6:C24","6:C25","6:C41","6:C45","7:C9","8:C9","9:C9"]) {
    if(num(get(k))<=0) throw Error(k+" debe ser mayor que cero.");
  }
  if(num(get("6:C41"))*12<=num(get("6:C45"))) throw Error("La separación entre vigas debe superar el ancho del ala.");
  for(const {id,row,theta,beta,name,vu} of sections){
    const n=(a:string)=>num(get(keyOf(id,a)));
    const legs=n("F"+(row+1)), angle=n("F"+theta);
    if(n("F"+row)<0 || !Number.isInteger(legs) || legs<1 || n("C"+(row+1))<=0)
      throw Error(name+" · Revisa la separación, el área de barra y el número entero de ramas.");
    if(angle<=0 || angle>=90 || n("F"+beta)<=0 || n("F"+vu)<0)
      throw Error(name+" · Revisa θ, β y la magnitud del cortante.");
  }
  for(const k of ["10:M4","10:M14","10:O19","10:S19"]){
    const strain=k[3]==="M";
    const lo=strain?-0.002:0, hi=strain?0.02:0.25;
    if(num(get(k))<lo || num(get(k))>hi)throw Error(k+" fuera del intervalo tabulado ["+lo+", "+hi+"].");
  }
  for(const id of [7,8,9]){
    const depth=num(get(keyOf(id,"C18")));
    if(depth<=0 || depth>=num(get(keyOf(id,"C10"))))throw Error("Revisa el peralte útil de "+sheets[id-1].name);
  }
  for(const k of formulas.keys()){
    try {get(k)} catch(e){throw Error(k+" · "+(e as Error).message)}
  }
  return values;
}

export function shearChecks(values:Values) {
  return sections.map(({id,row,name,group,vu})=>{
    const read=(a:string)=>values[keyOf(id,a)]??cells.get(keyOf(id,a))!.v;
    const f=(n:number)=>num(read("F"+(row+n)));
    const spacing=f(0), limit=f(-1), provided=f(2), required=f(-8), minimum=f(6);
    const demand=num(read("F"+vu)), resistance=spacing>0?0.9*f(10):null;
    const checkMin=demand>f(-14);
    const issues:string[]=[];
    if(spacing>0){
      if(spacing>limit)issues.push("Separación excesiva");
      if(provided<required)issues.push("Av insuficiente");
      if(checkMin && provided<minimum)issues.push("No alcanza el mínimo");
      if(resistance!==null && demand>resistance)issues.push("Resistencia insuficiente");
    }
    const status=spacing===0?"Falta S":issues.length?"No cumple":checkMin?"Cumple a cortante":"Revisar aplicabilidad";
    return {id,row,name,group,spacing,limit,provided,required,minimum,checkMin,demand,resistance,issues,status};
  });
}
