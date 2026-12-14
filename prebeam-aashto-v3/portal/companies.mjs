import { randomUUID } from "node:crypto";
import { permitted } from "./term.mjs";

// Both adapters run each mutation inside one transaction and serialize membership changes.
export function companyService(transaction, hash, checkPassword) {
  async function company(db, id) {
    const row = await db.one("SELECT * FROM companies WHERE id=?", [id]);
    if (!row) throw Error("Selecciona una empresa existente.");
    return row;
  }
  async function member(db, name) {
    const row = await db.one("SELECT * FROM users WHERE name=? AND role='user'", [name]);
    if (!row) throw Error("Selecciona una cuenta de usuario existente.");
    return row;
  }
  async function count(db, id) {
    const { used } = await db.one("SELECT count(*) AS used FROM users WHERE company_id=?", [id]);
    return Number(used);
  }
  async function space(db, id) {
    const group = await company(db, id);
    if (await count(db,id) >= group.seats) throw Error("La empresa ya ocupó todos sus cupos.");
    return group;
  }
  return {
    groups: () => transaction(db => db.all("SELECT * FROM companies ORDER BY title,id"), false),
    team: (actor) => transaction(async db => {
      const group = await db.one("SELECT * FROM companies WHERE manager=?", [actor]);
      if (!group) return null;
      const members = await db.all("SELECT name,active,valid_until FROM users WHERE company_id=? ORDER BY name", [group.id]);
      return { group, members:members.map(({name,active,valid_until})=>({name,active,validUntil:valid_until})) };
    }, false),
    save: (id,title,seats,manager) => transaction(async db => {
      title = title.trim();
      if (!title || title.length > 100) throw Error("Escribe un nombre de empresa de hasta 100 caracteres.");
      if (!Number.isSafeInteger(seats) || seats < 1 || seats > 2147483647) throw Error("Indica un número entero positivo de cupos.");
      const lead = await member(db,manager);
      if (!permitted(lead)) throw Error("Activa o renueva primero la cuenta del administrador interno.");
      if (lead.company_id && lead.company_id !== id) throw Error("La cuenta pertenece a otra empresa.");
      const used = id ? await count(db,id) : 0;
      if (seats < used + (lead.company_id ? 0 : 1)) throw Error("Los cupos deben cubrir todas las cuentas asignadas, incluido el administrador.");
      if (id) {
        const prior = await company(db,id);
        if (prior.manager !== manager) {
          await db.run("DELETE FROM sessions WHERE name=? OR name=?", [prior.manager,manager]);
        }
        await db.run("UPDATE companies SET title=?,seats=?,manager=? WHERE id=?", [title,seats,manager,id]);
      } else {
        id = randomUUID();
        await db.run("INSERT INTO companies(id,title,seats,manager) VALUES(?,?,?,?)",[id,title,seats,manager]);
        await db.run("DELETE FROM sessions WHERE name=?", [manager]);
      }
      await db.run("UPDATE users SET company_id=? WHERE name=?", [id,manager]);
    }),
    removeCompany: (id) => transaction(async db => {
      await company(db,id);
      await db.run("DELETE FROM sessions WHERE name IN (SELECT name FROM users WHERE company_id=?)", [id]);
      await db.run("UPDATE users SET active=FALSE, company_id=NULL WHERE company_id=?", [id]);
      await db.run("DELETE FROM companies WHERE id=?", [id]);
    }),
    removeUser: (name) => transaction(async db => {
      await member(db,name);
      if (await db.one("SELECT id FROM companies WHERE manager=?", [name]))
        throw Error("Designa otro administrador interno antes de eliminar esta cuenta.");
      await db.run("DELETE FROM sessions WHERE name=?", [name]);
      await db.run("DELETE FROM users WHERE name=? AND role='user'", [name]);
    }),
    assign: (name,id) => transaction(async db => {
      const target = await member(db,name);
      if ((target.company_id || "") === id) return;
      if (target.company_id && (await company(db,target.company_id)).manager === name)
        throw Error("Designa otro administrador interno antes de mover esta cuenta.");
      if (id) await space(db,id);
      await db.run("UPDATE users SET company_id=? WHERE name=?", [id || null,name]);
      await db.run("DELETE FROM sessions WHERE name=?", [name]);
    }),
    add: (actor,id,name,password) => transaction(async db => {
      const group = await company(db,id);
      const caller = await db.one("SELECT * FROM users WHERE name=?", [actor]);
      if (!permitted(caller) || (caller.role !== "admin" && group.manager !== actor))
        throw Error("Solo el administrador asignado puede agregar personas a esta empresa.");
      if (!permitted(await member(db,group.manager))) throw Error("Activa o renueva primero la cuenta del administrador interno.");
      await space(db,id);
      if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name)) throw Error("Usa un usuario de 3 a 40 caracteres con letras minúsculas, números, puntos o guiones.");
      checkPassword(password);
      if (await db.one("SELECT name FROM users WHERE name=?", [name])) throw Error("Ese usuario ya existe.");
      const result = await db.run("INSERT INTO users(name,hash,role,active,tools,valid_until,company_id) SELECT ?,?,'user',active,tools,valid_until,company_id FROM users WHERE name=? AND company_id=?", [name,hash(password),group.manager,id]);
      if (!result) throw Error("Revisa la cuenta del administrador interno.");
    })
  };
}

