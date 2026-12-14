const currentPath=location.pathname.split("/")[1];
const sectionPath=({empresas:"admin",solicitar:"acceso"})[currentPath] || currentPath;
for(const link of document.querySelectorAll(".portal-header nav a")){
  if(link.pathname==="/"+sectionPath)link.setAttribute("aria-current","page");
}

const hero = document.querySelector(".hero");
if (hero) {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  function update() {
    frame = 0;
    hero.style.setProperty("--progress", preference.matches ? "0" : String(Math.min(1, Math.max(0, scrollY / 380))));
  }
  function onScroll() { if (!frame && !preference.matches) frame = requestAnimationFrame(update); }
  addEventListener("scroll", onScroll, { passive: true });
  preference.addEventListener("change", update);
  update();
}

const shareUrl=document.getElementById("share-url");
if(shareUrl){
  shareUrl.value=new URL(shareUrl.value,location.origin).href;
  document.getElementById("copy-link").addEventListener("click",async()=>{
    const status=document.getElementById("copy-status");
    try{
      await navigator.clipboard.writeText(shareUrl.value);
      status.textContent="Enlace copiado";
    }catch{
      shareUrl.focus();
      shareUrl.select();
      status.textContent="Copia el enlace seleccionado";
    }
  });
}

const sections=Array.from(document.querySelectorAll(".report-body > section"));
if(sections.length){
  const links=document.querySelectorAll(".report-nav a");
  let active;
  function highlightSection(){
    const section=sections.findLast(s=>s.getBoundingClientRect().top<=100) || sections[0];
    const link=links[sections.indexOf(section)];
    if(active===link)return;
    active?.removeAttribute("aria-current");
    active=link;
    link.setAttribute("aria-current","location");
    const bar=link.parentElement;
    if(!bar.contains(document.activeElement))bar.scrollLeft=link.offsetLeft-(bar.clientWidth-link.offsetWidth)/2;
  }
  highlightSection();
  addEventListener("scroll",highlightSection,{passive:true});
}

for(const trigger of document.querySelectorAll("[data-confirm-dialog]")){
  const dialog=document.getElementById(trigger.dataset.confirmDialog);
  trigger.addEventListener("click",()=>{
    dialog.querySelector("form").reset();
    dialog.showModal();
  });
  dialog.querySelector("[data-cancel]").addEventListener("click",()=>dialog.close());
}
