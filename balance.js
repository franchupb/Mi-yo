import { iniciar, leer, escribir, toast } from "./nube.js";
import { sincronizarRetoEnBalance, RETO_BALANCE_ID } from "./integraciones.js";
const $=s=>document.querySelector(s);
const dialog=$("#account-dialog"),form=$("#account-form"),list=$("#account-list");
let accounts=[],editing=null;
const currencyNames={ARS:"Pesos argentinos",USD:"Dólares estadounidenses",EUR:"Euros",BRL:"Reales brasileños",UYU:"Pesos uruguayos",CLP:"Pesos chilenos",GBP:"Libras esterlinas"};
const fmt=(value,currency)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:currency in currencyNames?currency:"USD",minimumFractionDigits:2,maximumFractionDigits:2}).format(value).replace(currency in currencyNames?new Intl.NumberFormat("es-AR",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(0):"USD","").trim();
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function money(value,currency){const amount=Number(value).toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2});try{if(currencyNames[currency])return new Intl.NumberFormat("es-AR",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(value);}catch{}return amount+" "+currency;}
function render(){
 list.replaceChildren();
 $("#account-count").textContent=accounts.length+" "+(accounts.length===1?"cuenta":"cuentas");
 $("#account-caption").textContent=accounts.length+" registradas";
 $("#empty-accounts").hidden=accounts.length>0;
 const totals=new Map();
 accounts.forEach(a=>totals.set(a.moneda,(totals.get(a.moneda)||0)+Number(a.saldo||0)));
 const totalBox=$("#currency-totals");totalBox.replaceChildren();
 if(!totals.size){totalBox.append(node("p","sub","Todavía no hay cuentas cargadas."));}
 [...totals.entries()].sort((a,b)=>a[0].localeCompare(b[0])).forEach(([currency,total])=>{
  const card=node("article","currency-card");
  card.append(node("span","currency-code",currency),node("strong","currency-total",money(total,currency)),node("small","currency-label",currencyNames[currency]||"Moneda personalizada"));
  totalBox.append(card);
 });
 accounts.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).forEach(account=>{
  const card=node("article","account-card");
  const top=node("div","account-card-top");
  const title=node("div","");title.append(node("h3","",account.nombre),node("span","soft-badge",account.tipo||"Cuenta"));
  top.append(title,node("span","account-currency",account.moneda));card.append(top);
  card.append(node("div","account-balance",money(Number(account.saldo||0),account.moneda)));
  if(account.detalle)card.append(node("p","account-detail",account.detalle));
  if(account.id===RETO_BALANCE_ID){card.append(node("p","account-detail","Actualización automática desde tu Reto de ahorro. No hace falta cargar este saldo manualmente."));}
  else {
   const actions=node("div","organizer-actions");
   const edit=node("button","btn mini","Editar");edit.type="button";edit.addEventListener("click",()=>open(account));
   const del=node("button","btn mini peligro","Eliminar");del.type="button";del.addEventListener("click",async()=>{if(!confirm("¿Eliminar esta cuenta del balance?"))return;accounts=accounts.filter(x=>x.id!==account.id);await save();});
   actions.append(edit,del);card.append(actions);
  }
  list.append(card);
 });
}
function open(account=null){
 editing=account;form.reset();$("#dialog-title").textContent=account?"Editar cuenta":"Agregar cuenta";
 form.elements.nombre.value=account?.nombre||"";
 form.elements.tipo.value=account?.tipo||"Banco";
 const known=["ARS","USD","EUR","BRL","UYU","CLP","GBP"];
 form.elements.moneda.value=known.includes(account?.moneda)?account.moneda:(account?"otra":"ARS");
 form.elements.monedaOtra.value=account&&!known.includes(account.moneda)?account.moneda:"";
 form.elements.saldo.value=account?.saldo??"";
 form.elements.detalle.value=account?.detalle||"";
 $("#custom-currency-wrap").hidden=form.elements.moneda.value!=="otra";
 dialog.showModal();
}
async function save(){
 try{await escribir("balance",{accounts});toast("Balance actualizado");render();}
 catch(e){console.error(e);toast("No se pudo guardar. Revisá tu conexión.",3500);}
}
$("#add-account").addEventListener("click",()=>open());
$("#close-dialog").addEventListener("click",()=>dialog.close());
$("#cancel-dialog").addEventListener("click",()=>dialog.close());
form.elements.moneda.addEventListener("change",()=>{$("#custom-currency-wrap").hidden=form.elements.moneda.value!=="otra";});
form.addEventListener("submit",async e=>{
 e.preventDefault();
 const moneda=form.elements.moneda.value==="otra"?form.elements.monedaOtra.value.trim().toUpperCase():form.elements.moneda.value;
 const saldo=Number(form.elements.saldo.value);
 if(!moneda){toast("Ingresá el código de la moneda.");return;}
 if(!Number.isFinite(saldo)||saldo<0){toast("Ingresá un saldo válido.");return;}
 const item={id:editing?.id||crypto.randomUUID(),nombre:form.elements.nombre.value.trim(),tipo:form.elements.tipo.value,moneda,saldo,detalle:form.elements.detalle.value.trim(),updated:Date.now()};
 if(editing)accounts=accounts.map(a=>a.id===editing.id?item:a);else accounts.push(item);
 dialog.close();await save();
});
iniciar(async()=>{try{await sincronizarRetoEnBalance();}catch(e){console.error("No se pudo sincronizar el reto:",e);}const data=await leer("balance");accounts=Array.isArray(data?.accounts)?data.accounts:[];render();});
