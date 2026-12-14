import { createHash, randomUUID } from "node:crypto";

export const week=7*24*60*60*1000;
export const trashSchema=[
  `CREATE TABLE IF NOT EXISTS project_trash (
    item TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    calculation TEXT UNIQUE REFERENCES calculations(id) ON DELETE CASCADE,
    removed BIGINT NOT NULL, actor TEXT NOT NULL, event TEXT NOT NULL)`,
  "CREATE INDEX IF NOT EXISTS trash_expiry ON project_trash(removed)",
  "CREATE INDEX IF NOT EXISTS trash_project ON project_trash(project)"
];
export const liveProject="NOT EXISTS (SELECT 1 FROM project_trash t WHERE t.item=p.id)";
export const liveCalculation="NOT EXISTS (SELECT 1 FROM project_trash t WHERE t.item=x.id)";

export async function purgeExpired(db,now){
  const cutoff=now-week;
  await db.run("DELETE FROM projects WHERE id IN (SELECT project FROM project_trash WHERE calculation IS NULL AND removed<=?)",[cutoff]);
  await db.run("DELETE FROM calculations WHERE id IN (SELECT calculation FROM project_trash WHERE calculation IS NOT NULL AND removed<=?)",[cutoff]);
}

export async function binGroups(db,actor,company,tools){
  const managed=company && await db.one("SELECT title FROM companies WHERE id=? AND manager=?",[company,actor]);
  const entries=await db.all(`SELECT t.*,p.title AS original,p.company,x.tool,x.title AS name,
    parent.item AS parent_item
    FROM project_trash t JOIN projects p ON p.id=t.project
    LEFT JOIN calculations x ON x.id=t.calculation
    LEFT JOIN project_trash parent ON parent.item=p.id
    WHERE p.owner=? OR p.company=? ORDER BY t.removed DESC,t.item`,[actor,managed?company:""]);
  const groups=[{scope:"private",title:"Personal"}];
  if(managed)groups.push({scope:"company",title:managed.title});
  return groups.map(group=>{
    const rows=entries.filter(e=>!!e.company===(group.scope==="company") && (!e.tool||tools.includes(e.tool)));
    const stamp=createHash("sha256").update(JSON.stringify(rows.map(e=>e.event))).digest("hex");
    return {...group,rows,stamp};
  });
}

export async function discard(db,project,calculation,actor,now){
  const item=calculation||project;
  await db.run("INSERT INTO project_trash(item,project,calculation,removed,actor,event) VALUES(?,?,?,?,?,?)",
    [item,project,calculation||null,now,actor,randomUUID()]);
}
