import { iniciar, leer } from "./nube.js";
import { CATEGORIAS, eventosDelDia, rangoHora, feriado } from "./eventos.js";
const $=s=>document.querySelector(s);
const peso=n=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(n);
const VALOR=200,TOTAL=100,DIAS=["Lunes","Martes","Miércoles","Jueves","Viernes"];
const ahora=new Date(),hoy=new Date(ahora.getFullYear(),ahora.getMonth(),ahora.getDate());
const fmtFecha=d=>new Intl.DateTimeFormat("es-AR",{day:"2-digit",month:"short"}).format(d);
const saludo=ahora.getHours()<6?"Buenas noches":ahora.getHours()<13?"Buen día":ahora.getHours()<20?"Buenas tardes":"Buenas noches";
$("#saludo").textContent=saludo+". Hoy es "+new Intl.DateTimeFormat("es-AR",{weekday:"long",day:"numeric",month:"long"}).format(ahora)+".";
const puntos=$("#puntos"),puntosEl=[];for(let n=1;n<=TOTAL;n++){const i=document.createElement("i");puntosEl.push(i);puntos.append(i);}
const FECHAS_ANUALES=[["01-01","Año Nuevo","feriado"],["02-14","Día de los Enamorados","festividad"],["03-08","Día Internacional de la Mujer","conmemoración"],["03-24","Día de la Memoria","feriado"],["04-02","Día del Veterano y de los Caídos en Malvinas","feriado"],["05-01","Día del Trabajador","feriado"],["05-25","Revolución de Mayo","feriado"],["06-20","Día de la Bandera","feriado"],["07-09","Día de la Independencia","feriado"],["08-17","Paso a la Inmortalidad de San Martín","conmemoración"],["10-12","Día del Respeto a la Diversidad Cultural","conmemoración"],["11-20","Día de la Soberanía Nacional","conmemoración"],["12-08","Inmaculada Concepción","feriado"],["12-24","Nochebuena","festividad"],["12-25","Navidad","feriado"],["12-31","Fin de año","festividad"]];
function fechasAnuales(hasta){const a=[];for(let y=hoy.getFullYear();y<=hasta.getFullYear();y++)for(const [md,tipoNombre,tipo] of FECHAS_ANUALES){const [m,d]=md.split("-").map(Number),fecha=new Date(y,m-1,d);if(fecha>=hoy&&fecha<=hasta)a.push({fecha,titulo:tipoNombre,categoria:tipo,todoElDia:true});}return a;}
async function cargarCalendario(){
 const box=$("#cal-lista"),res=$("#cal-resumen");
 try{const data=await leer("calendario"),eventos=Array.isArray(data?.eventos)?data.eventos:[],hasta=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+180),candidatas=fechasAnuales(hasta);
 for(let i=0;i<=180;i++){const d=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+i);for(const it of eventosDelDia(eventos,d))candidatas.push({fecha:d,titulo:it.ev.titulo,categoria:it.ev.categoria||"personal",ev:it.ev});}
 const vistos=new Set(),lista=candidatas.filter(x=>{const k=x.fecha.toDateString()+"|"+x.titulo;if(vistos.has(k))return false;vistos.add(k);return true;}).sort((a,b)=>a.fecha-b.fecha).slice(0,6);
 res.textContent=lista.length?"Tus próximos eventos, feriados y fechas especiales":"No hay fechas próximas registradas.";
 if(!lista.length){box.innerHTML='<li class="home-empty">No hay fechas en los próximos seis meses.</li>';return;}
 lista.forEach(x=>{const li=document.createElement("li"),date=document.createElement("span"),name=document.createElement("span");date.className="home-date";date.textContent=fmtFecha(x.fecha);name.textContent=x.titulo;name.title=x.ev?rangoHora(x.ev):x.categoria;li.append(date,name);box.append(li);});
 }catch(e){console.error(e);res.textContent="No pude cargar el calendario.";}
}
async function cargarHorarios(){
 const box=$("#home-week");try{const data=await leer("horarios"),items=(data?.horarios||[]).filter(x=>Number(x.dia)>=0&&Number(x.dia)<=4);let total=0;
 DIAS.forEach((dia,i)=>{const col=document.createElement("section");col.className="home-day";const h=document.createElement("strong");h.textContent=dia;col.append(h);const diaItems=items.filter(x=>Number(x.dia)===i).sort((a,b)=>(a.desde||"").localeCompare(b.desde||""));total+=diaItems.length;if(!diaItems.length){const empty=document.createElement("span");empty.className="home-slot";empty.textContent="Sin actividades";col.append(empty);}diaItems.forEach(x=>{const row=document.createElement("span");row.className="home-slot";const time=document.createElement("b");time.textContent=(x.desde||"--:--")+"–"+(x.hasta||"--:--");row.append(time,document.createTextNode(x.titulo||"Actividad"));col.append(row);});box.append(col);});
 $("#horarios-resumen").textContent=total+" actividades programadas";
 }catch(e){console.error(e);$("#horarios-resumen").textContent="No se pudieron cargar los horarios.";}
}
const FILTER_KEY="myFranchupb-materias-filtros";
let materias=[];
function normalizarMateria(m){const raw=m.anio??m.año??m.anioCarrera??m.year??m.ano??null,n=Number(raw);return {nombre:String(m.nombre??m.materia??m.name??""),carrera:String(m.carrera??m.nombreCarrera??m.carreraNombre??m.nombre_carrera??""),anio:raw!==null&&raw!==""&&Number.isInteger(n)&&n>=1&&n<=6?n:null,estado:m.estado||"sin-cursar",animo:m.animo||"ninguno",notas:m.notas??m.observaciones??""};}
function leerFiltros(){try{return JSON.parse(localStorage.getItem(FILTER_KEY)||"{}");}catch{return {};}}
function guardarFiltros(){const f={q:$("#home-materia-buscar").value,carrera:$("#home-materia-carrera").value,anio:$("#home-materia-anio").value,estado:$("#home-materia-estado").value,animo:$("#home-materia-animo").value,orden:$("#home-materia-orden").value};try{localStorage.setItem(FILTER_KEY,JSON.stringify(f));}catch(e){console.warn(e);}}
function aplicarFiltros(){
 const q=$("#home-materia-buscar").value.trim().toLocaleLowerCase("es"),c=$("#home-materia-carrera").value,a=$("#home-materia-anio").value,st=$("#home-materia-estado").value,an=$("#home-materia-animo").value;
 const out=materias.filter(m=>(!q||[m.nombre,m.carrera,m.notas].join(" ").toLocaleLowerCase("es").includes(q))&&(!c||m.carrera===c)&&(!a||String(m.anio)===a)&&(!st||m.estado===st)&&(!an||m.animo===an));
 const order=$("#home-materia-orden").value;out.sort((x,y)=>order==="anio"?(Number(x.anio)||99)-(Number(y.anio)||99):order==="anio-desc"?(Number(y.anio)||0)-(Number(x.anio)||0):order==="carrera"?x.carrera.localeCompare(y.carrera,"es"):order==="estado"?x.estado.localeCompare(y.estado):x.nombre.localeCompare(y.nombre,"es"));
 const box=$("#home-materias");box.replaceChildren();$("#home-materia-cantidad").textContent=out.length+" de "+materias.length+" materias";
 $("#home-materias-vacio").hidden=out.length>0;
 out.forEach(m=>{const card=document.createElement("article");card.className="home-subject";const title=document.createElement("strong");title.textContent=m.nombre||"Materia sin nombre";const meta=document.createElement("small");meta.textContent=[m.carrera,m.anio?m.anio+"º año":"",({ "sin-cursar":"Sin cursar",cursando:"Cursando",promocionada:"Promocionada",mesa:"En mesa"})[m.estado]||m.estado].filter(Boolean).join(" · ");const mood=document.createElement("small");mood.textContent=({rojo:"Me cuesta",amarillo:"Ahí voy",verde:"Voy bien",ninguno:"Sin indicador"})[m.animo]||"";card.append(title,meta,mood);box.append(card);});
}
async function cargarMaterias(){
 try{const data=await leer("materias");const raw=Array.isArray(data)?data:(data?.materias||data?.lista||data?.items||[]);materias=raw.map(normalizarMateria);
 const f=leerFiltros();$("#home-materia-buscar").value=f.q||"";$("#home-materia-estado").value=f.estado||"";$("#home-materia-animo").value=f.animo||"";$("#home-materia-orden").value=f.orden||"nombre";
 const carreras=[...new Set(materias.map(x=>x.carrera).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es")),anios=[...new Set(materias.map(x=>String(x.anio||"")).filter(x=>x&&x!=="null"))].sort((a,b)=>Number(a)-Number(b));
 carreras.forEach(x=>$("#home-materia-carrera").add(new Option(x,x)));anios.forEach(x=>$("#home-materia-anio").add(new Option(x+"º año",x)));
 if(carreras.includes(f.carrera))$("#home-materia-carrera").value=f.carrera;if(anios.includes(f.anio))$("#home-materia-anio").value=f.anio;
 }catch(e){console.error(e);$("#home-materia-cantidad").textContent="No se pudieron cargar las materias.";}
 aplicarFiltros();
}
["#home-materia-buscar","#home-materia-carrera","#home-materia-anio","#home-materia-estado","#home-materia-animo","#home-materia-orden"].forEach(s=>$(s).addEventListener(s==="#home-materia-buscar"?"input":"change",()=>{guardarFiltros();aplicarFiltros();}));
$("#home-materia-limpiar").addEventListener("click",()=>{["#home-materia-buscar","#home-materia-carrera","#home-materia-anio","#home-materia-estado","#home-materia-animo"].forEach(s=>$(s).value="");$("#home-materia-orden").value="nombre";guardarFiltros();aplicarFiltros();});
async function cargarFilmoteca(){
 const box=$("#film-actividad");try{const data=await leer("filmoteca"),lib=(Array.isArray(data?.library)?data.library:[]),complete=x=>x.type==="movie"?!!x.watched:Number(x.number_of_episodes)>0&&(x.watchedEpisodes||[]).length>=Number(x.number_of_episodes);
 const recientes=[...lib].sort((a,b)=>Number(b.lastActivityAt||b.addedAt||0)-Number(a.lastActivityAt||a.addedAt||0)),vistas=recientes.filter(complete),series=recientes.filter(x=>x.type==="tv"&&!complete(x)&&(x.watchedEpisodes||[]).length>0);
 $("#film-resumen").textContent=lib.length?lib.length+" títulos · "+vistas.length+" completados":"Todavía no agregaste películas ni series.";
 const add=(label,item)=>{const li=document.createElement("li"),k=document.createElement("span"),t=document.createElement("span");k.className="home-film-label";k.textContent=label;t.textContent=item.title||"Sin título";li.append(k,t);box.append(li);};
 if(vistas[0])add("Última vista",vistas[0]);if(series[0])add("Serie activa",series[0]);if(!vistas.length&&!series.length&&recientes[0])add("Última actividad",recientes[0]);
 if(!box.children.length){const li=document.createElement("li");li.className="home-empty";li.textContent="Tu actividad reciente aparecerá acá.";box.append(li);}
 }catch(e){console.error(e);$("#film-resumen").textContent="No pude cargar tu biblioteca.";}
}
async function cargarAhorro(){try{const data=await leer("ahorro"),nums=(data?.marcados||[]).filter(n=>n>=1&&n<=TOTAL);nums.forEach(n=>puntosEl[n-1].classList.add("on"));$("#aho-cifra").textContent=peso(nums.reduce((s,n)=>s+n*VALOR,0));$("#aho-resumen").textContent=nums.length+" de "+TOTAL+" números tachados";}catch(e){console.error(e);$("#aho-resumen").textContent="No pude cargar el reto.";}}


async function cargarResumenPersonal(){
 try{
  const [cal,ac,films,ah]=await Promise.all([leer("calendario"),leer("academico"),leer("filmoteca"),leer("ahorro")]);
  const eventos=Array.isArray(cal?.eventos)?cal.eventos:[],exams=Array.isArray(ac?.examenes)?ac.examenes:[];
  const inicio=new Date(hoy),fin=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+7);
  const proxs=[];
  for(let i=0;i<=7;i++){const d=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+i);for(const it of eventosDelDia(eventos,d))proxs.push({fecha:d,titulo:it.ev.titulo,tipo:"Evento",ev:it.ev});}
  exams.filter(x=>x.fecha).forEach(x=>{const d=new Date(x.fecha+"T12:00:00");if(d>=inicio&&d<=fin)proxs.push({fecha:d,titulo:x.materia+" · "+x.tipo,tipo:"Examen"});});
  proxs.sort((a,b)=>a.fecha-b.fecha);
  const today=proxs.filter(x=>x.fecha.toDateString()===hoy.toDateString());
  $("#home-today").textContent=today.length?today.length+" actividad(es) registradas para hoy.":"No tenés actividades registradas para hoy.";
  const todayBox=$("#home-today-list");todayBox.replaceChildren();
  today.slice(0,4).forEach(x=>{const li=document.createElement("li");li.textContent=x.tipo+" · "+x.titulo;todayBox.append(li);});
  if(!today.length){const li=document.createElement("li");li.className="home-empty";li.textContent="Un buen momento para organizar tu día.";todayBox.append(li);}
  const weekBox=$("#home-next-week");weekBox.replaceChildren();
  proxs.slice(0,8).forEach(x=>{const li=document.createElement("li"),d=document.createElement("span"),t=document.createElement("span");d.className="home-date";d.textContent=fmtFecha(x.fecha);t.textContent=x.tipo+" · "+x.titulo;li.append(d,t);weekBox.append(li);});
  if(!proxs.length){const li=document.createElement("li");li.className="home-empty";li.textContent="No hay eventos ni exámenes en los próximos 7 días.";weekBox.append(li);}
  const tareas=eventos.flatMap(ev=>{if(!ev.esTarea)return [];return Array.from({length:7},(_,i)=>new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+i)).flatMap(d=>eventosDelDia([ev],d).map(it=>({ev,inicio:it.inicio})));});
  const hechas=tareas.filter(x=>x.ev.hechos&&x.ev.hechos[x.inicio]).length;
  $("#home-week-progress").textContent=tareas.length?pctText(hechas,tareas.length):"—";
  $("#home-week-progress-text").textContent=tareas.length?hechas+" de "+tareas.length+" tareas de hoy completadas.":"Todavía no hay tareas para medir el progreso.";
  const futuras=proxs.filter(x=>x.fecha>=hoy).sort((a,b)=>a.fecha-b.fecha),next=futuras[0];
  if(next){const days=Math.max(0,Math.ceil((new Date(next.fecha.getFullYear(),next.fecha.getMonth(),next.fecha.getDate())-hoy)/86400000));$("#home-countdown").textContent=days===0?"¡Hoy!":days+" días";$("#home-countdown-title").textContent=next.titulo;}else{$("#home-countdown").textContent="—";$("#home-countdown-title").textContent="Agregá eventos o exámenes para activar la cuenta regresiva.";}
  const lib=Array.isArray(films?.library)?films.library:[],done=lib.filter(x=>x.type==="movie"?!!x.watched:Number(x.number_of_episodes)>0&&(x.watchedEpisodes||[]).length>=Number(x.number_of_episodes)).length;
  const yearNow=String(hoy.getFullYear());$("#film-resumen").textContent=lib.length?lib.length+" títulos · "+done+" completados":"Todavía no agregaste películas ni series.";
  const approved=materias.filter(x=>x.estado==="promocionada").length;
  const nums=(ah?.marcados||[]).filter(n=>Number(n)>=1&&Number(n)<=TOTAL);
  $("#home-today")?.setAttribute("title","Reto de ahorro: "+nums.length+" de "+TOTAL+" números completados.");
 }catch(e){console.error("Resumen personal:",e);}
}
function pctText(a,b){return Math.round(a/b*100)+"%";}
function cargarFrase(){const frases=["Lo que hacés hoy construye lo que viene mañana.","No hace falta hacerlo perfecto; hace falta empezar.","La constancia convierte los pequeños avances en grandes cambios.","Organizarte también es una forma de cuidarte.","Cada paso suma, incluso los que parecen pequeños.","Aprender lleva tiempo: seguí avanzando a tu ritmo."];const dia=Math.floor(Date.UTC(hoy.getFullYear(),hoy.getMonth(),hoy.getDate())/86400000);$("#home-quote").textContent="“"+frases[((dia%frases.length)+frases.length)%frases.length]+"”";}\nasync function cargarClima(){
 try{const res=await fetch("https://api.open-meteo.com/v1/forecast?latitude=-32.9468&longitude=-60.6393&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=America%2FArgentina%2FCordoba");if(!res.ok)throw new Error("HTTP "+res.status);const data=await res.json(),c=data.current,labels={0:"Despejado",1:"Mayormente despejado",2:"Parcialmente nublado",3:"Nublado",45:"Neblina",48:"Neblina",51:"Llovizna",53:"Llovizna",55:"Llovizna intensa",61:"Lluvia",63:"Lluvia",65:"Lluvia intensa",71:"Nieve",80:"Chaparrones",81:"Chaparrones",82:"Chaparrones intensos",95:"Tormenta"};$("#home-weather-temp").textContent=Math.round(c.temperature_2m)+"°C";$("#home-weather-desc").textContent=(labels[c.weather_code]||"Condiciones actuales")+" · Sensación "+Math.round(c.apparent_temperature)+"°C";$("#home-weather-extra").textContent="Máx. "+Math.round(data.daily.temperature_2m_max[0])+"° · Mín. "+Math.round(data.daily.temperature_2m_min[0])+"° · Humedad "+c.relative_humidity_2m+"%";
 }catch(e){console.warn("Clima no disponible:",e);$("#home-weather-temp").textContent="No disponible";$("#home-weather-desc").textContent="No se pudo consultar el pronóstico ahora.";}
}

iniciar(async()=>{await Promise.all([cargarCalendario(),cargarHorarios(),cargarMaterias(),cargarFilmoteca(),cargarAhorro(),cargarResumenPersonal(),cargarClima(),cargarFrase()]);});
