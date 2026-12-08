export const catalog = [
  { id: "shear-simple", module: "shear", symbol: "V", family: "Vigas pretensadas", title: "Cortante vertical", summary: "Evalúa una viga simplemente apoyada por secciones y consulta el armado de estribos." },
  { id: "continuous-beam", module: "continuous", symbol: "M", family: "Vigas pretensadas", title: "Viga continua", summary: "Modela tramos y apoyos para obtener reacciones, envolventes de momento y cortante." },
  { id: "aashto-bridge-girder", module: "aashto", symbol: "HL", family: "Puentes", title: "Viga de puente", summary: "Analiza vigas pretensadas bajo carga HL-93 y revisa las verificaciones AASHTO LRFD." },
  { id: "bridge-deck", module: "bridgeDeck", symbol: "Aᵥ", family: "Puentes", title: "Losa y elementos de puente", summary: "Revisa losa, barreras, diafragmas y barandas con gráficas y memoria de cálculo en Excel." },
  {id:"aashto-elastomeric-bearing",module:"bearing",symbol:"S",family:"Puentes",title:"Apoyos elastoméricos",summary:"Verifica apoyos laminados, compara diseños y consulta la memoria de cálculo."},
  {id:"bridge-abutment",module:"abutment",symbol:"E",family:"Puentes",title:"Estribo de puente",summary:"Revisa empujes, estabilidad y armado del vástago y la zapata de un estribo en voladizo."}
];