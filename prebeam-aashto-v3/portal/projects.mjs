import { randomUUID, randomBytes } from "node:crypto";
import { catalog } from "./catalog.mjs";
import { permitted } from "./term.mjs";

import {trashSchema, liveProject, liveCalculation, purgeExpired, binGroups, discard} from "./trash.mjs";

export const schema = [
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, owner TEXT REFERENCES users(name) ON DELETE CASCADE,
    company TEXT REFERENCES companies(id) ON DELETE CASCADE, created BIGINT NOT NULL,
    CHECK ((owner IS NULL) <> (company IS NULL)))`,
  `CREATE TABLE IF NOT EXISTS project_links (
    project TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE, token TEXT NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS project_access (
    project TEXT REFERENCES projects(id) ON DELETE CASCADE, member TEXT REFERENCES users(name) ON DELETE CASCADE,
    permission TEXT NOT NULL, PRIMARY KEY(project,member))`,
  `CREATE TABLE IF NOT EXISTS calculations (
    id TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL, tool TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS revisions (
    calculation TEXT REFERENCES calculations(id) ON DELETE CASCADE, version INTEGER NOT NULL,
    author TEXT NOT NULL, stamp BIGINT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(calculation,version))`,
  "CREATE INDEX IF NOT EXISTS calculations_project ON calculations(project)",
  ...trashSchema
];

export class ProjectError extends Error {
  constructor(message="Proyecto o cálculo no disponible.", status=404) {
    super(message);
    this.status=status;
  }
}
function title(value) {
  if(typeof value !== "string" || !value.trim() || value.length>100)
    throw new ProjectError("Escribe un nombre de hasta 100 caracteres.",400);
  return value.trim();
}

export function projectService(transaction, clock=Date.now) {
  return async function projects(actor, action, input={}) {
    return transaction(async db=>{
      const now=clock();
      if(action==="cleanup")return purgeExpired(db,now);
      if(action==="public"){
        if(!/^[a-f0-9]{64}$/.test(input.token)) throw new ProjectError();
        const p=await db.one(`SELECT p.id,p.title FROM projects p JOIN project_links l ON l.project=p.id
          WHERE l.token=? AND ${liveProject}`,[input.token]);
        if(!p) throw new ProjectError();
        const calc=input.calculation;
        const rows=await db.all(`SELECT x.id,x.title,x.tool,r.version,r.stamp${calc?",r.payload":""}
          FROM calculations x JOIN revisions r ON r.calculation=x.id
          WHERE x.project=? AND ${liveCalculation} AND NOT EXISTS (SELECT 1 FROM project_trash t WHERE t.item=x.project) ${calc?"AND x.id=?":""}
          AND r.version=(SELECT MAX(version) FROM revisions WHERE calculation=x.id)
          ORDER BY r.stamp DESC`,calc?[p.id,calc]:[p.id]);
        if(calc && !rows.length) throw new ProjectError();
        return {title:p.title,rows};
      }
      const user=await db.one("SELECT name,role,tools,active,valid_until,company_id FROM users WHERE name=?",[actor]);
      if(!permitted(user)) throw new ProjectError();
      const tools=user.role==="admin" ? catalog.map(t=>t.id) :
        typeof user.tools==="string" ? JSON.parse(user.tools) : user.tools;
      const company=user.company_id || "";
      if(["bin","restore","empty"].includes(action)){
        await purgeExpired(db,now);
        const groups=await binGroups(db,actor,company,tools);
        if(action==="bin")return groups;
        const group=groups.find(g=>g.scope===input.scope);
        if(!group)throw new ProjectError();
        if(action==="restore"){
          const row=group.rows.find(e=>e.event===input.event);
          if(!row)throw new ProjectError("El elemento ya no está en la papelera.",404);
          if(row.calculation && row.parent_item)throw new ProjectError("Restaura primero el proyecto.",409);
          await db.run("DELETE FROM project_trash WHERE event=? AND item=?",[row.event,row.item]);
          return {id:row.project};
        }
        if(!group.rows.length || input.stamp!==group.stamp)
          throw new ProjectError("Cambió el contenido de la papelera. Revísalo antes de vaciarla.",409);
        for(const row of group.rows){
          if(row.parent_item && row.calculation)continue;
          await db.run(row.calculation?"DELETE FROM calculations WHERE id=?":"DELETE FROM projects WHERE id=?",[row.item]);
        }
        return {};
      }
      const access=`SELECT p.*, a.permission, c.title AS organization
        FROM projects p LEFT JOIN project_access a ON a.project=p.id AND a.member=?
        LEFT JOIN companies c ON c.id=p.company
        WHERE ${liveProject} AND (p.owner=? OR p.company=? OR a.permission IN ('read','edit'))`;
      const args=[actor,actor,company];
      if(action==="list") {
        const rows=await db.all(access+" ORDER BY p.created DESC",args);
        const updates=await db.all(`SELECT x.project,x.tool,r.author,r.stamp FROM calculations x
          JOIN revisions r ON r.calculation=x.id WHERE ${liveCalculation} AND x.project IN (SELECT id FROM projects
          WHERE owner=? OR company=? OR id IN (SELECT project FROM project_access WHERE member=?))
          AND r.version=(SELECT MAX(version) FROM revisions WHERE calculation=x.id) ORDER BY r.stamp DESC`,[actor,company,actor]);
        return rows.map(p=>{
          const visible=updates.filter(x=>x.project===p.id && tools.includes(x.tool));
          return {...p,count:visible.length,last:visible[0]};
        }).sort((a,b)=>Number(b.last?.stamp??b.created)-Number(a.last?.stamp??a.created));
      }
      let id=input.project;
      if(action==="create" || (action==="save" && !id)) {
        const team=input.scope==="company";
        if((team && !company) || (!team && input.scope!=="private")) throw new ProjectError();
        id=randomUUID();
        await db.run("INSERT INTO projects(id,title,owner,company,created) VALUES(?,?,?,?,?)",
          [id,title(input.projectTitle),team?null:actor,team?company:null,Date.now()]);
        if(action==="create") return {id};
      }
      const project=await db.one(access+" AND p.id=?",[...args,id || ""]);
      if(!project) throw new ProjectError();
      const owner=project.owner===actor;
      const editable=owner || !!project.company || project.permission==="edit";
      const canLink=owner || !!(project.company && await db.one(
        "SELECT id FROM companies WHERE id=? AND manager=?",[project.company,actor]));
      if(action==="discard"){
        if(!canLink)throw new ProjectError();
        if(input.kind==="calculation"){
          const record=await db.one(`SELECT tool FROM calculations x WHERE x.id=? AND x.project=? AND ${liveCalculation}`,[input.calculation||"",id]);
          if(!record || !tools.includes(record.tool))throw new ProjectError();
        }else if(input.kind!=="project" || input.calculation)throw new ProjectError();
        await discard(db,id,input.calculation,actor,now);
        return {id};
      }
      if(action==="enableLink" || action==="disableLink"){
        if(!canLink) throw new ProjectError();
        if(action==="enableLink"){
          await db.run("INSERT INTO project_links(project,token) VALUES(?,?) ON CONFLICT(project) DO NOTHING",
            [id,randomBytes(32).toString("hex")]);
        } else await db.run("DELETE FROM project_links WHERE project=?",[id]);
        return {id};
      }
      if(action==="share") {
        if(!owner) throw new ProjectError();
        const member=String(input.member||"").trim().toLowerCase();
        if(member===actor || !["read","edit","remove"].includes(input.permission)) throw new ProjectError("Revisa el usuario y el permiso.",400);
        if(input.permission==="remove") {
          await db.run("DELETE FROM project_access WHERE project=? AND member=?",[id,member]);
        } else {
          const target=await db.one("SELECT active,valid_until,role FROM users WHERE name=?",[member]);
          if(!permitted(target)) throw new ProjectError("Selecciona una cuenta activa de PreBeam.",400);
          await db.run(`INSERT INTO project_access(project,member,permission) VALUES(?,?,?)
            ON CONFLICT(project,member) DO UPDATE SET permission=excluded.permission`,[id,member,input.permission]);
        }
        return {id};
      }
      if(action==="detail") {
        const history=await db.all(`SELECT x.id,x.title,x.tool,r.version,r.stamp,r.author FROM calculations x
          JOIN revisions r ON r.calculation=x.id WHERE x.project=? AND ${liveCalculation} ORDER BY r.stamp DESC,r.version DESC`,[id]);
        const members=owner ? await db.all("SELECT member,permission FROM project_access WHERE project=? ORDER BY member",[id]) : [];
        const link=canLink ? await db.one("SELECT token FROM project_links WHERE project=?",[id]) : null;
        return {project,editable,members,canLink,token:link?.token,history:history.filter(x=>tools.includes(x.tool))};
      }
      if(!tools.includes(input.tool)) throw new ProjectError();
      let calc=input.calculation;
      if(calc) {
        const record=await db.one(`SELECT * FROM calculations x WHERE id=? AND project=? AND tool=? AND ${liveCalculation}`,[calc,id,input.tool]);
        if(!record) throw new ProjectError();
        if(action==="open") {
          const rev=await db.one("SELECT * FROM revisions WHERE calculation=? AND version=?",[calc,Number(input.version)]);
          if(!rev) throw new ProjectError();
          const state=JSON.parse(rev.payload);
          if(record.tool==="bridge-deck") delete state.__summary;
          return {...record,editable,version:rev.version,state,projectTitle:project.title};
        }
      }
      if(action!=="save" || !editable) throw new ProjectError();
      if(!input.state || typeof input.state!=="object" || Array.isArray(input.state))
        throw new ProjectError("Datos de cálculo inválidos.",400);
      if(!calc) {
        calc=randomUUID();
        await db.run("INSERT INTO calculations(id,project,title,tool) VALUES(?,?,?,?)",[calc,id,title(input.title),input.tool]);
      }
      const last=await db.one("SELECT MAX(version) AS n FROM revisions WHERE calculation=?",[calc]);
      const version=Number(last.n || 0);
      if(version!==Number(input.base ?? 0)) throw new ProjectError("Hay una versión más reciente. Abre el historial o guarda una copia.",409);
      await db.run("INSERT INTO revisions(calculation,version,author,stamp,payload) VALUES(?,?,?,?,?)",
        [calc,version+1,actor,Date.now(),JSON.stringify(input.state)]);
      return {id,calculation:calc,version:version+1};
    },!["list","detail","open","public"].includes(action));
  };
}
