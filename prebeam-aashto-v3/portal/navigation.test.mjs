import test from "node:test";
import assert from "node:assert/strict";
import { home, access, page } from "./views.mjs";

test("Catálogo se omite únicamente en la portada sin sesión",()=>{
  const nav=html=>html.match(/<nav aria-label="Principal">(.*?)<\/nav>/s)[1];
  const guest=nav(home(null));
  assert.match(guest,/href="\/acceso"/);
  assert.doesNotMatch(guest,/Catálogo/);
  for(const html of [home({name:"ana",tools:[]}),access(),access(true),page(null,"Catálogo","")]){
    assert.match(nav(html),/Catálogo/);
  }
});
