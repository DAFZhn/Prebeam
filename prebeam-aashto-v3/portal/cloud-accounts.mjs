import { schema, projectService } from "./projects.mjs";
import { companyService } from "./companies.mjs";
import { expiry, permitted } from "./term.mjs";
import postgres from "postgres";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { catalog } from "./catalog.mjs";

const tableNames = statement => statement.replace(/\b(users|companies|sessions|projects|project_trash|trash_expiry|trash_project|project_links|project_access|calculations|revisions|calculations_project)\b/g,"prebeam_$1");
const url = process.env.DATABASE_URL;

const sql = url ? postgres(url, {ssl:"require",max:2,prepare:false,idle_timeout:20}) : null;
const digest = token => createHash("sha256").update(token).digest("hex");
const hash = (password,salt=randomBytes(16).toString("hex")) => salt+":"+scryptSync(password,salt,64).toString("hex");
const dummy = hash(randomBytes(24).toString("hex"));
const same = (password,expected) => timingSafeEqual(Buffer.from(expected),Buffer.from(hash(password,expected.split(":")[0])));
export const normalize = name => String(name || "").trim().toLowerCase();
function check(password) {
  if(typeof password!=="string" || password.length<12 || password.length>160)throw Error("La contraseña debe tener entre 12 y 160 caracteres.");
}
const publicUser = row => row ? {name:row.name,companyId:row.company_id,leadsCompany:!!row.leads_company,role:row.role,active:row.active,validUntil:row.valid_until == null ? null : Number(row.valid_until),tools:row.role==="admin"?catalog.map(t=>t.id):row.tools} : null;
let setup;
async function ready() {
  if(!sql) throw Error("Falta configurar DATABASE_URL en Vercel.");
  setup ??= sql.begin(async tx=>{
    await tx`SELECT pg_advisory_xact_lock(168237552)`;
    await tx`CREATE TABLE IF NOT EXISTS prebeam_users(name text PRIMARY KEY, hash text NOT NULL, role text NOT NULL, active boolean NOT NULL, tools text[] NOT NULL)`;
    await tx`CREATE TABLE IF NOT EXISTS prebeam_sessions(token text PRIMARY KEY,name text NOT NULL REFERENCES prebeam_users(name),expires timestamptz NOT NULL)`;
    await tx`CREATE TABLE IF NOT EXISTS prebeam_limits(key text PRIMARY KEY,count integer NOT NULL,expires timestamptz NOT NULL)`;
    await tx`ALTER TABLE prebeam_users ADD COLUMN IF NOT EXISTS valid_until bigint`;
    await tx`CREATE TABLE IF NOT EXISTS prebeam_companies(id text PRIMARY KEY,title text NOT NULL,seats integer NOT NULL CHECK(seats>0),manager text UNIQUE NOT NULL REFERENCES prebeam_users(name))`;
    await tx`ALTER TABLE prebeam_users ADD COLUMN IF NOT EXISTS company_id text REFERENCES prebeam_companies(id)`;
    for (const statement of schema) await tx.unsafe(tableNames(statement));
    const [admin] = await tx`SELECT name FROM prebeam_users WHERE role='admin' LIMIT 1`;
    if(!admin){
      const initial = process.env.PREBEAM_ADMIN_HASH;
      if(!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(initial || ""))throw Error("Falta configurar el administrador inicial.");
      await tx`INSERT INTO prebeam_users VALUES('admin',${initial},'admin',true,'{}')`;
    }
  }).catch(error=>{setup=undefined;throw error});
  await setup;
}
export async function limited(key,limit) {
  await ready();
  await sql`DELETE FROM prebeam_limits WHERE expires <= now()`;
  const [row]=await sql`INSERT INTO prebeam_limits VALUES(${key},1,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET count=prebeam_limits.count+1 RETURNING count`;
  return row.count>limit;
}
export async function list(){await ready();return (await sql`SELECT name,role,active,tools,valid_until,company_id FROM prebeam_users ORDER BY role,name`).map(publicUser);}
export async function create(name,password,active,tools,term="unlimited") {
  if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name))throw Error("Usuario inválido.");
  check(password);await ready();
  const rows=await sql`INSERT INTO prebeam_users VALUES(${name},${hash(password)},'user',${active},${tools}::text[],${expiry(term)}) ON CONFLICT DO NOTHING RETURNING name`;
  if(!rows.length)throw Object.assign(Error("Ese usuario ya existe."),{code:"USER_EXISTS"});
}
export async function verify(name,password){
  await ready();const [row]=await sql`SELECT u.*, c.id AS leads_company FROM prebeam_users u LEFT JOIN prebeam_companies c ON c.manager=u.name WHERE u.name=${name}`;
  return same(password,row?.hash || dummy) && permitted(row)?publicUser(row):null;
}
export async function session(name){
  const token=randomBytes(32).toString("hex");
  await sql`DELETE FROM prebeam_sessions WHERE expires<=now()`;
  await sql`INSERT INTO prebeam_sessions VALUES(${digest(token)},${name},now()+interval '8 hours')`;
  return token;
}
export async function identify(token){
  if(!token)return null;
  await ready();
  const [row]=await sql`SELECT u.name,u.role,u.active,u.tools,u.valid_until,u.company_id,c.id AS leads_company FROM prebeam_sessions s JOIN prebeam_users u USING(name) LEFT JOIN prebeam_companies c ON c.manager=u.name WHERE s.token=${digest(token)} AND s.expires>now() AND u.active AND (u.valid_until IS NULL OR u.valid_until > extract(epoch from now())*1000)`;
  return publicUser(row);
}
export async function logout(token){if(token){await ready();await sql`DELETE FROM prebeam_sessions WHERE token=${digest(token)}`;}}
export async function manage(name,active,tools,password,term="keep"){
  if(password)check(password);
  await ready();await sql.begin(async tx=>{
    const [prior]=await tx`SELECT valid_until FROM prebeam_users WHERE name=${name} AND role='user' FOR UPDATE`;
    if(!prior)throw Error("Selecciona una cuenta de ingeniería.");
    const until=expiry(term,prior.valid_until);
    const rows=await tx`UPDATE prebeam_users SET active=${active},valid_until=${until},tools=${tools}::text[],hash=coalesce(${password?hash(password):null},hash) WHERE name=${name} AND role='user' RETURNING name`;
    if(!rows.length)throw Error("Selecciona una cuenta de ingeniería.");
    await tx`DELETE FROM prebeam_sessions WHERE name=${name}`;
  });
}
export async function changePassword(user,old,next){
  check(next);await ready();await sql.begin(async tx=>{
    const [row]=await tx`SELECT hash FROM prebeam_users WHERE name=${user.name} FOR UPDATE`;
    if(!row || !same(old,row.hash))throw Error("La contraseña actual es incorrecta.");
    await tx`UPDATE prebeam_users SET hash=${hash(next)} WHERE name=${user.name}`;
    await tx`DELETE FROM prebeam_sessions WHERE name=${user.name}`;
  });
}
async function transaction(work,write=true) {
  await ready();
  return sql.begin(async tx => {
    if (write) await tx`SELECT pg_advisory_xact_lock(168237553)`;
    function query(statement,args=[]) {
      let index=0;
      const text=tableNames(statement).replace(/\?/g,()=>"$"+(++index));
      return tx.unsafe(text,args);
    }
    return work({
      one: async (statement,args) => (await query(statement,args))[0],
      all: query,
      run: async (statement,args) => (await query(statement,args)).count
    });
  });
}
export const companies = companyService(transaction,hash,check);

export const projects = projectService(transaction);
