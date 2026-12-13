import { schema, projectService } from "./projects.mjs";
import { companyService } from "./companies.mjs";
import { expiry, permitted } from "./term.mjs";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { catalog } from "./catalog.mjs";

const directory = process.env.PREBEAM_DATA || join(process.env.LOCALAPPDATA || homedir(), "PreBeam-Portal");
mkdirSync(directory, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(directory, "cuentas.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, hash TEXT NOT NULL, role TEXT NOT NULL, active INTEGER NOT NULL, tools TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL);`);
if (!db.prepare("PRAGMA table_info(users)").all().some(c => c.name === "valid_until")) db.exec("ALTER TABLE users ADD COLUMN valid_until INTEGER");
db.exec("CREATE TABLE IF NOT EXISTS companies(id TEXT PRIMARY KEY,title TEXT NOT NULL,seats INTEGER NOT NULL CHECK(seats>0),manager TEXT NOT NULL UNIQUE REFERENCES users(name))");
if (!db.prepare("PRAGMA table_info(users)").all().some(c => c.name === "company_id")) db.exec("ALTER TABLE users ADD COLUMN company_id TEXT REFERENCES companies(id)");
db.exec("PRAGMA foreign_keys=ON");
for (const statement of schema) db.exec(statement);
const initialFile = join(directory, "primer-acceso.txt");
function hash(password, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
const insert = db.prepare("INSERT INTO users(name,hash,role,active,tools,valid_until) VALUES(?,?,?,?,?,?)");
if (!db.prepare("SELECT name FROM users WHERE role='admin'").get()) {
  const initial = randomBytes(18).toString("base64url");
  db.exec("BEGIN IMMEDIATE");
  try {
    insert.run("admin", hash(initial), "admin", 1, "[]", null);
    writeFileSync(initialFile, "PreBeam · Acceso inicial\nUsuario: admin\nContraseña: " + initial + "\n", {mode:0o600});
    db.exec("COMMIT");
    console.log("Credenciales iniciales guardadas en " + initialFile);
  } catch (error) { db.exec("ROLLBACK"); throw error; }
}
const publicUser = row => row && ({name:row.name, companyId:row.company_id, leadsCompany:!!row.company_id && !!db.prepare("SELECT id FROM companies WHERE manager=?").get(row.name), role:row.role, active:!!row.active, validUntil:row.valid_until, tools:row.role==="admin" ? catalog.map(t=>t.id) : JSON.parse(row.tools)});
const get = db.prepare("SELECT * FROM users WHERE name=?");
export const list = () => db.prepare("SELECT * FROM users ORDER BY role,name").all().map(publicUser);
export const normalize = name => String(name || "").trim().toLowerCase();
export function create(name, password, active, tools, term="unlimited") {
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name)) throw Error("Usa entre 3 y 40 letras, números, puntos, guiones o guiones bajos.");
  checkPassword(password);
  const encoded=hash(password);
  if (get.get(name)) throw Object.assign(Error("Ese usuario ya existe."),{code:"USER_EXISTS"});
  insert.run(name,encoded,"user",Number(active),JSON.stringify(tools),expiry(term));
}
function checkPassword(password) {
  if (typeof password!=="string" || password.length<12 || password.length>160) throw Error("La contraseña debe tener entre 12 y 160 caracteres.");
}
const dummy = hash(randomBytes(20).toString("hex"));
export function verify(name,password) {
  const row=get.get(name);
  const expected=row?.hash || dummy;
  const actual=hash(password, expected.split(":")[0]);
  return timingSafeEqual(Buffer.from(expected),Buffer.from(actual)) && permitted(row) ? publicUser(row) : null;
}
const digest = token => createHash("sha256").update(token).digest("hex");
export function session(name) {
  const token=randomBytes(32).toString("hex");
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
  db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(digest(token),name,Date.now()+8*3600000);
  return token;
}
export function identify(token) {
  if (!token) return null;
  return publicUser(db.prepare("SELECT u.* FROM sessions s JOIN users u ON u.name=s.name WHERE token=? AND expires>? AND u.active=1 AND (u.valid_until IS NULL OR u.valid_until>?)").get(digest(token),Date.now(),Date.now())) || null;
}
export const logout = token => db.prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
export function manage(name,active,tools,password,term="keep") {
  const row=get.get(name);
  if (!row || row.role==="admin") throw Error("Selecciona una cuenta de ingeniería.");
  if (password) checkPassword(password);
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE users SET active=?,tools=?,hash=?,valid_until=? WHERE name=?").run(Number(active),JSON.stringify(tools),password?hash(password):row.hash,expiry(term,row.valid_until),name);
    db.prepare("DELETE FROM sessions WHERE name=?").run(name);
    db.exec("COMMIT");
  } catch(error){db.exec("ROLLBACK");throw error;}
}
export function changePassword(user,old,next) {
  if (!verify(user.name,old)) throw Error("La contraseña actual es incorrecta.");
  checkPassword(next);
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE users SET hash=? WHERE name=?").run(hash(next),user.name);
    db.prepare("DELETE FROM sessions WHERE name=?").run(user.name);
    db.exec("COMMIT");
  } catch(error){db.exec("ROLLBACK");throw error;}
  if(user.role==="admin") rmSync(initialFile,{force:true});
}
const adapter = {
  one: (query,args=[]) => db.prepare(query).get(...args),
  all: (query,args=[]) => db.prepare(query).all(...args),
  run: (query,args=[]) => db.prepare(query).run(...args).changes
};
let queue = Promise.resolve();
function transaction(work, write=true) {
  const result = queue.then(async () => {
    db.exec(write ? "BEGIN IMMEDIATE" : "BEGIN");
    try {
      const value = await work(adapter);
      db.exec("COMMIT");
      return value;
    } catch (error) { db.exec("ROLLBACK"); throw error; }
  });
  queue = result.catch(() => {});
  return result;
}
export const companies = companyService(transaction,hash,checkPassword);

export const projects = projectService(transaction);
