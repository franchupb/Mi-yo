import { iniciar, leer, escribir, toast } from "./nube.js";
const $=s=>document.querySelector(s);
let materias=[],editando=null;
const grid=$("#grilla-materias"),dlg=$("#dlg-materia"),form=$("#form-materia");
const estados={"sin-cursar":"Sin cursar",cursando:"Cursando",promocionada:"Promocionada",mesa:"En mesa"};
function render(){
 grid.replaceChildren();$("#materias-vacias").hidden=materias.length>0;$("#contador-materias").textContent=materias.length+" "+(materias.length===1?"materia":"materias");
 materias.sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).forEach(m=>{
  const card=document.createElement("article");card.className="subject-card status-"+m.estado+" mood-"+(m.animo||"ninguno");
  const button=document.createElement("button");button.type="button";button.className="subject-edit";button.setAttribute("aria-label","Editar "+m.nombre);button.textContent="⋯";button.addEventListener("click",()=>abrir(m));
  const badge=document.createElement("span");badge.className="subject-status";badge.textContent=estados[m.estado]||estados["sin-cursar"];
  const title=document.createElement("h3");title.textContent=m.nombre;
  const note=document.createElement("p");note.textContent=m.notas||"Sin notas";note.className="subject-note";
  card.append(button,badge,title,note);grid.append(card);
 });
}
function abrir(m){
 editando=m;form.reset();$("#titulo-materia").textContent=m?"Editar materia":"Nueva materia";$("#eliminar-materia").hidden=!m;
 form.elements.nombre.value=m?.nombre||"";form.elements.estado.value=m?.estado||"sin-cursar";form.elements.notas.value=m?.notas||"";
 form.querySelectorAll('input[name="animo"]').forEach(r=>r.checked=r.value===(m?.animo||"ninguno"));dlg.showModal();
}
async function guardar(){
 try{await escribir("materias",{materias});toast("Materia guardada");}
 catch(e){console.error(e);toast("No se pudo guardar la materia. Revisá la conexión.",3500);}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();const f=form.elements;const nombre=f.nombre.value.trim();if(!nombre)return;
 const item={id:editando?.id||crypto.randomUUID(),nombre,estado:f.estado.value,animo:f.animo.value,notas:f.notas.value.trim()};
 if(editando)materias=materias.map(x=>x.id===editando.id?item:x);else materias.push(item);
 dlg.close();render();await guardar();
});
$("#eliminar-materia").addEventListener("click",async()=>{if(!editando||!confirm("¿Eliminar esta materia?"))return;materias=materias.filter(x=>x.id!==editando.id);dlg.close();render();await guardar();});
$("#nueva-materia").addEventListener("click",()=>abrir(null));$("#cerrar-materia").addEventListener("click",()=>dlg.close());$("#cancelar-materia").addEventListener("click",()=>dlg.close());
iniciar(async()=>{try{const d=await leer("materias");materias=d?.materias||[];}catch(e){console.error(e);toast("No pude cargar tus materias.",3500);}render();});
