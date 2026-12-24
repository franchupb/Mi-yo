import { iniciar, leer, escribir, toast } from "./nube.js";
const main=document.querySelector("[data-module]"),tipo=main.dataset.module,key=main.dataset.key;
const fields=JSON.parse(main.dataset.fields),$=s=>document.querySelector(s);
let items=[],editando=null,mesActivo=new Date().toISOString().slice(0,7);
const dlg=$("#item-dialog"),form=$("#item-form"),host=$("#form-fields"),list=$("#item-list");
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function makeForm(){
 host.replaceChildren();
 fields.forEach(([name,label,type,required,options])=>{
  const wrap=el("label","field-label",label);let input;
  if(type==="select"){input=el("select");(options||[]).forEach(v=>{const o=el("option","",v);o.value=v;input.append(o);});}
  else if(type==="textarea"){input=el("textarea");input.rows=4;}
  else{input=el("input");input.type=type;}
  input.name=name;if(required)input.required=true;if(type==="number"){input.min="0";input.step="0.01";}
  wrap.append(input);host.append(wrap);
 });
 const actions=el("div","dlg-f");const cancel=el("button","btn","Cancelar");cancel.type="button";cancel.addEventListener("click",()=>dlg.close());const save=el("button","btn primario","Guardar");save.type="submit";actions.append(cancel,save);host.append(actions);
}
function render(){
 list.replaceChildren();
 if(tipo==="vencimientos"){const picker=$("#month-filter");if(picker){picker.value=mesActivo;const total=items.reduce((s,x)=>s+Number(x.importe||0),0);$("#month-total").textContent=new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:2}).format(total);}}
 const pendientes=items.filter(x=>tipo!=="compras"||!x.comprado);
 const done=items.filter(x=>tipo==="compras"&&x.comprado);
 $("#item-count").textContent=tipo==="vencimientos"?items.length+" pagos registrados":tipo==="compras"?pendientes.length+" por comprar · "+done.length+" comprados":items.length+(items.length===1?" elemento":" elementos");
 $("#empty-state").hidden=items.length>0;
 const ordered=[...pendientes,...done];
 ordered.sort((a,b)=>{
  if(tipo==="compras"&&!!a.comprado!==!!b.comprado)return a.comprado?1:-1;
  if(tipo==="pendientes")return (a.fecha||"9999").localeCompare(b.fecha||"9999");
  if(tipo==="vencimientos")return Number(a.dia||32)-Number(b.dia||32);
  if(tipo==="fechas")return (a.fecha||"9999").localeCompare(b.fecha||"9999");
  return (b.updated||0)-(a.updated||0);
 });
 ordered.forEach(item=>{
  const card=el("article","organizer-item"+(item.completado||item.comprado?" is-done":""));
  const top=el("div","organizer-item-top");
  const title=el("h3","",item.titulo||"Sin título");top.append(title);
  const edit=el("button","btn mini","Editar");edit.type="button";edit.addEventListener("click",()=>open(item));top.append(edit);card.append(top);
  const meta=el("div","organizer-meta");
  const addMeta=(s)=>{if(s)meta.append(el("span","soft-badge",s));};
  if(tipo==="pendientes"){addMeta(item.categoria);addMeta(item.prioridad);addMeta(item.fecha?new Date(item.fecha+"T12:00:00").toLocaleDateString("es-AR"):"Sin fecha límite");}
  if(tipo==="vencimientos"){addMeta(item.categoria);addMeta("Vence el día "+item.dia);addMeta(item.importe?new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:2}).format(Number(item.importe)):"Importe sin definir");addMeta((item.pagados||[]).includes(mesActivo)?"Pagado en "+mesActivo:"Pendiente en "+mesActivo);}
  if(tipo==="compras"){addMeta(item.categoria);addMeta(item.cantidad);}
  if(tipo==="notas")addMeta(item.categoria);
  if(tipo==="fechas"){addMeta(item.categoria);addMeta(item.fecha?new Date(item.fecha+"T12:00:00").toLocaleDateString("es-AR"):"");if(item.repite==="Sí")addMeta("Anual");}
  card.append(meta);
  const detail=item.notas||item.contenido||item.detalle;if(detail)card.append(el("p","organizer-detail",detail));
  if(item.enlace){const a=el("a","organizer-link",item.enlace);a.href=item.enlace;a.target="_blank";a.rel="noopener noreferrer";card.append(a);}
  const actions=el("div","organizer-actions");
  if(tipo==="compras"||tipo==="pendientes"){const done=el("button","btn mini",tipo==="compras"?(item.comprado?"↶ Desmarcar":"✓ Comprado"):(item.completado?"↶ Reabrir":"✓ Marcar hecho"));done.addEventListener("click",()=>toggle(item));actions.append(done);}
  if(tipo==="vencimientos"){const pagados=item.pagados||[],pagado=pagados.includes(mesActivo);const paid=el("button","btn mini",pagado?"↶ Marcar pendiente":"✓ Pagado en este mes");paid.addEventListener("click",()=>{item.pagados=pagado?pagados.filter(x=>x!==mesActivo):[...pagados,mesActivo];save();});actions.append(paid);}
  const del=el("button","btn mini peligro","Eliminar");del.type="button";del.addEventListener("click",async()=>{if(!confirm("¿Eliminar este registro?"))return;const anterior=[...items];items=items.filter(x=>x.id!==item.id);try{await save();}catch(e){items=anterior;render();toast("No se pudo eliminar. Se restauró el registro.",4000);}});actions.append(del);card.append(actions);list.append(card);
 });
}
function open(item=null){
 editando=item;form.reset();$("#dialog-title").textContent=item?"Editar":"Nuevo registro";
 fields.forEach(([name])=>{form.elements[name].value=item?.[name]??"";});
 if(tipo==="vencimientos"&&!item)form.elements.dia.value="10";
 dlg.showModal();
}
async function save(){
  await escribir(key,{items});
  if(tipo==="fechas"){
   const datos=await leer("calendario"),eventos=Array.isArray(datos?.eventos)?datos.eventos:[];
   const existentes=new Set(eventos.map(x=>x.sourceFechaId).filter(Boolean));
   const convertidos=items.filter(x=>x.fecha).map(x=>({
    id:"fecha-"+x.id,sourceFechaId:x.id,syncFecha:true,titulo:x.titulo||"Fecha importante",
    categoria:"personal",prioridad:"alta",fecha:x.fecha,fechaFin:"",todoElDia:true,horaInicio:"",horaFin:"",
    lugar:"",notas:[x.categoria,x.detalle].filter(Boolean).join(" · "),repite:x.repite==="Sí"?"anual":"nunca",
    repiteHasta:"",recordatorio:"1440",esTarea:false,hechos:{}
   }));
   const ids=new Set(convertidos.map(x=>x.sourceFechaId));
   const conservados=eventos.filter(x=>!x.sourceFechaId||ids.has(x.sourceFechaId));
   const nuevos=convertidos.map(x=>{const old=conservados.find(e=>e.sourceFechaId===x.sourceFechaId);return old?{...old,...x,id:old.id,hechos:old.hechos||{}}:x;});
   await escribir("calendario",{eventos:[...conservados.filter(x=>!x.sourceFechaId),...nuevos]});
  }
 toast("Cambios guardados");render();
}
async function toggle(item){const campo=tipo==="compras"?"comprado":"completado",previo=item[campo];item[campo]=!previo;try{await save();}catch(e){item[campo]=previo;render();toast("No se pudo guardar el cambio. Se restauró el estado anterior.",4000);}}
form.addEventListener("submit",async e=>{
 e.preventDefault();const data={id:editando?.id||crypto.randomUUID(),updated:Date.now()};
 fields.forEach(([name])=>data[name]=form.elements[name].value.trim());
 const anterior=[...items];
 if(editando)items=items.map(x=>x.id===editando.id?{...x,...data}:x);else items.push(data);
 const submit=form.querySelector('button[type="submit"]');if(submit){submit.disabled=true;submit.textContent="Guardando…";}
 try{await save();dlg.close();}
 catch(err){items=anterior;render();console.error(err);toast("No se pudo guardar. Tus datos anteriores siguen intactos.",4500);}
 finally{if(submit){submit.disabled=false;submit.textContent="Guardar";}}
});
if(tipo==="vencimientos")$("#month-filter").addEventListener("change",e=>{mesActivo=e.target.value||new Date().toISOString().slice(0,7);render();});
$("#add-item").addEventListener("click",()=>open());
iniciar(async()=>{const d=await leer(key);items=d?.items||[];render();makeForm();});
