import { iniciar, leer, escribir, toast } from "./nube.js";
const $=s=>document.querySelector(s);
const dias=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
let horarios=[], editando=null;
const grid=$("#grilla-horarios"), dlg=$("#dlg-horario"), form=$("#form-horario");
function render(){
 grid.replaceChildren();
 dias.forEach((dia,i)=>{
  const col=document.createElement("section"); col.className="day-column";
  const head=document.createElement("header"); head.className="day-head"; head.innerHTML='<span>'+dia+'</span><small>'+horarios.filter(x=>Number(x.dia)===i).length+' actividades</small>';
  const lista=document.createElement("div"); lista.className="day-items";
  horarios.filter(x=>Number(x.dia)===i).sort((a,b)=>a.desde.localeCompare(b.desde)).forEach(item=>{
   const card=document.createElement("button"); card.type="button"; card.className="schedule-item type-"+item.tipo;
   const time=document.createElement("strong"); time.textContent=item.desde+" – "+item.hasta;
   const title=document.createElement("span"); title.textContent=item.titulo;
   card.append(time,title);
   if(item.nota){const note=document.createElement("small");note.textContent=item.nota;card.append(note);}
   card.addEventListener("click",()=>abrir(item)); lista.append(card);
  });
  const add=document.createElement("button");add.type="button";add.className="add-slot";add.textContent="+ Agregar";add.addEventListener("click",()=>abrir(null,i));lista.append(add);
  col.append(head,lista);grid.append(col);
 });
}
function abrir(item,dia=0){
 editando=item;form.reset();$("#titulo-dialogo").textContent=item?"Editar horario":"Nuevo horario";$("#eliminar-horario").hidden=!item;
 form.elements.titulo.value=item?.titulo||"";form.elements.dia.value=String(item?.dia??dia);form.elements.tipo.value=item?.tipo||"estudio";form.elements.desde.value=item?.desde||"08:00";form.elements.hasta.value=item?.hasta||"09:00";form.elements.nota.value=item?.nota||"";dlg.showModal();
}
async function guardar(){
 try{await escribir("horarios",{horarios});toast("Horario guardado");}
 catch(e){console.error(e);toast("No se pudo guardar el horario. Revisá la conexión.",3500);}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();const f=form.elements;
 if(f.hasta.value<=f.desde.value)return toast("La hora de finalización debe ser posterior.");
 const item={id:editando?.id||crypto.randomUUID(),titulo:f.titulo.value.trim(),dia:Number(f.dia.value),tipo:f.tipo.value,desde:f.desde.value,hasta:f.hasta.value,nota:f.nota.value.trim()};
 if(editando)horarios=horarios.map(x=>x.id===editando.id?item:x);else horarios.push(item);
 dlg.close();render();await guardar();
});
$("#eliminar-horario").addEventListener("click",async()=>{if(!editando||!confirm("¿Eliminar este horario?"))return;horarios=horarios.filter(x=>x.id!==editando.id);dlg.close();render();await guardar();});
$("#nuevo-horario").addEventListener("click",()=>abrir(null,0));
$("#cerrar-horario").addEventListener("click",()=>dlg.close());$("#cancelar-horario").addEventListener("click",()=>dlg.close());
iniciar(async()=>{try{const d=await leer("horarios");horarios=d?.horarios||[];}catch(e){console.error(e);toast("No pude cargar tus horarios.",3500);}render();});
