(()=> {
 const KEY="myFranchupb-theme";
 const root=document.documentElement;
 const saved=localStorage.getItem(KEY);
 const preferred=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;
 const accent=localStorage.getItem("myFranchupb-accent");
 if(accent&&/^#[0-9a-f]{6}$/i.test(accent))root.style.setProperty("--azul",accent);
 function apply(mode){
  const theme=mode==="dark"?"dark":"light";
  root.dataset.theme=theme;
  root.style.colorScheme=theme;
  const btn=document.querySelector("#theme-toggle");
  if(btn){btn.innerHTML=theme==="dark"?"☀️ <span>Modo claro</span>":"🌙 <span>Modo oscuro</span>";btn.setAttribute("aria-label",theme==="dark"?"Activar modo claro":"Activar modo oscuro");btn.setAttribute("aria-pressed",String(theme==="dark"));}
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.content=theme==="dark"?"#151d2c":"#f4f6fb";
 }
 apply(saved||(preferred?"dark":"light"));
 document.addEventListener("DOMContentLoaded",()=>{
  let btn=document.querySelector("#theme-toggle");
  if(!btn){
   const side=document.querySelector(".sidebar-bottom")||document.querySelector(".app-sidebar");
   if(side){btn=document.createElement("button");btn.id="theme-toggle";btn.type="button";btn.className="theme-toggle";btn.innerHTML="🌙 <span>Modo oscuro</span>";side.prepend(btn);}
  }
  apply(root.dataset.theme);
  if("serviceWorker" in navigator && location.protocol==="https:"){navigator.serviceWorker.register("./service-worker.js").catch(err=>console.warn("PWA no disponible:",err));}
  btn?.addEventListener("click",()=>{
   const next=root.dataset.theme==="dark"?"light":"dark";
   localStorage.setItem(KEY,next);apply(next);
  });
 });
})();
