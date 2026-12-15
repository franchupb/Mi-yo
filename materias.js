import { iniciar, leer, escribir, toast } from "./nube.js";
const $=s=>document.querySelector(s);
let materias=[],editando=null;
const grid=$("#grilla-materias"),dlg=$("#dlg-materia"),form=$("#form-materia");
const estados={"sin-cursar":"Sin cursar",cursando:"Cursando",promocionada:"Promocionada",mesa:"En mesa"};
const animos={rojo:"Me cuesta",amarillo:"Ahí voy",verde:"Voy bien",ninguno:"Sin indicador"};
const norm=v=>String(v??"").trim().toLocaleLowerCase("es");
const safe=(v)=>String(v??"").trim();
function opcionesDinamicas(id,values,label){
 const el=$(id),selected=el.value;
 el.replaceChildren(new Option(label,""));
 [...new Set(values.map(safe).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es")).forEach(v=>el.add(new Option(v,v)));
 if([...el.options].some(o=>o.value===selected))el.value=selected;
}
function actualizarFiltros(){
 opcionesDinamicas("#filtro-carrera",materias.map(m=>m.carrera),"Todas las carreras");
 opcionesDinamicas("#filtro-anio",materias.map(m=>m.anio?m.anio+"|"+m.anio+"º año":""),"Todos los años");
}
function obtenerFiltradas(){
 const q=norm($("#buscar-materia").value),carrera=$("#filtro-carrera").value,anio=$("#filtro-anio").value,estado=$("#filtro-estado").value,animo=$("#filtro-animo").value;
 const lista=materias.filter(m=>{
  const hay=[m.nombre,m.carrera,m.notas,m.anio?m.anio+"º año":""].some(v=>norm(v).includes(q));
  return hay&&(!carrera||safe(m.carrera)===carrera)&&(!anio||String(m.anio||"")+"|"+String(m.anio||"")+"º año"===anio)&&(!estado||m.estado===estado)&&(!animo||(m.animo||"ninguno")===animo);
 });
 const orden=$("#orden-materias").value;
 lista.sort((a,b)=>{
  if(orden==="nombre-desc")return b.nombre.localeCompare(a.nombre,"es");
  if(orden==="anio")return (Number(a.anio)||99)-(Number(b.anio)||99)||a.nombre.localeCompare(b.nombre,"es");
  if(orden==="anio-desc")return (Number(b.anio)||0)-(Number(a.anio)||0)||a.nombre.localeCompare(b.nombre,"es");
  if(orden==="carrera")return safe(a.carrera).localeCompare(safe(b.carrera),"es")||a.nombre.localeCompare(b.nombre,"es");
  if(orden==="estado")return (Object.keys(estados).indexOf(a.estado)-Object.keys(estados).indexOf(b.estado))||a.nombre.localeCompare(b.nombre,"es");
  if(orden==="recientes")return (b.creada||0)-(a.creada||0);
  return a.nombre.localeCompare(b.nombre,"es");
 });
 return lista;
}
function render(){
 grid.replaceChildren();
 $("#contador-materias").textContent=materias.length+" "+(materias.length===1?"materia":"materias");
 const lista=obtenerFiltradas(),hayFiltros=$("#buscar-materia").value||$("#filtro-carrera").value||$("#filtro-anio").value||$("#filtro-estado").value||$("#filtro-animo").value;
 $("#materias-vacias").hidden=materias.length>0;
 $("#sin-resultados").hidden=lista.length>0||materias.length===0;
 $("#cantidad-filtrada").textContent=lista.length+" de "+materias.length;
 $("#resumen-filtros").textContent=hayFiltros?"Resultados según tus filtros":"Mostrando todas las materias";
 lista.forEach(m=>{
  const card=document.createElement("article");card.className="subject-card status-"+(m.estado||"sin-cursar")+" mood-"+(m.animo||"ninguno");
  const button=document.createElement("button");button.type="button";button.className="subject-edit";button.setAttribute("aria-label","Editar "+m.nombre);button.textContent="⋯";button.addEventListener("click",()=>abrir(m));
  const badge=document.createElement("span");badge.className="subject-status";badge.textContent=estados[m.estado]||estados["sin-cursar"];
  const title=document.createElement("h3");title.textContent=m.nombre;
  const meta=document.createElement("div");meta.className="subject-meta";
  const carrera=document.createElement("span");carrera.textContent=m.carrera||"Carrera sin especificar";
  const anio=document.createElement("span");anio.textContent=m.anio?m.anio+"º año":"Año sin especificar";
  meta.append(carrera,anio);
  const note=document.createElement("p");note.textContent=m.notas||"Sin notas";note.className="subject-note";
  const mood=document.createElement("small");mood.className="subject-mood";mood.textContent=animos[m.animo||"ninguno"];
  card.append(button,badge,title,meta,note,mood);grid.append(card);
 });
}
function abrir(m){
 editando=m;form.reset();$("#titulo-materia").textContent=m?"Editar materia":"Nueva materia";$("#eliminar-materia").hidden=!m;
 form.elements.nombre.value=m?.nombre||"";form.elements.carrera.value=m?.carrera||"";form.elements.anio.value=m?.anio||"";form.elements.estado.value=m?.estado||"sin-cursar";form.elements.notas.value=m?.notas||"";
 form.querySelectorAll('input[name="animo"]').forEach(r=>r.checked=r.value===(m?.animo||"ninguno"));dlg.showModal();
}
async function guardar(){
 try{await escribir("materias",{materias});toast("Materia guardada");}
 catch(e){console.error(e);toast("No se pudo guardar la materia. Revisá la conexión.",3500);}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();const f=form.elements,nombre=f.nombre.value.trim(),carrera=f.carrera.value.trim();if(!nombre||!carrera)return;
 const item={id:editando?.id||crypto.randomUUID(),nombre,carrera,anio:f.anio.value?Number(f.anio.value):null,estado:f.estado.value,animo:f.animo.value,notas:f.notas.value.trim(),creada:editando?.creada||Date.now()};
 if(editando)materias=materias.map(x=>x.id===editando.id?item:x);else materias.push(item);
 dlg.close();actualizarFiltros();render();await guardar();
});
$("#eliminar-materia").addEventListener("click",async()=>{if(!editando||!confirm("¿Eliminar esta materia?"))return;materias=materias.filter(x=>x.id!==editando.id);dlg.close();actualizarFiltros();render();await guardar();});
$("#nueva-materia").addEventListener("click",()=>abrir(null));$("#cerrar-materia").addEventListener("click",()=>dlg.close());$("#cancelar-materia").addEventListener("click",()=>dlg.close());
["#buscar-materia","#filtro-carrera","#filtro-anio","#filtro-estado","#filtro-animo","#orden-materias"].forEach(id=>$(id).addEventListener(id==="#buscar-materia"?"input":"change",render));
$("#limpiar-filtros").addEventListener("click",()=>{$("#buscar-materia").value="";["#filtro-carrera","#filtro-anio","#filtro-estado","#filtro-animo"].forEach(id=>$(id).value="");$("#orden-materias").value="nombre";render();});
iniciar(async()=>{try{const d=await leer("materias");materias=(d?.materias||[]).map(m=>({...m,carrera:m.carrera||"",anio:m.anio||null,creada:m.creada||0}));}catch(e){console.error(e);toast("No pude cargar tus materias.",3500);}actualizarFiltros();render();});
