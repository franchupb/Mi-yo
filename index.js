import { iniciar, leer } from "./nube.js";
import { CATEGORIAS, eventosDelDia, rangoHora, feriado } from "./eventos.js";

const $ = (s) => document.querySelector(s);
const peso = (n) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
const VALOR = 200;
const TOTAL = 100;

const ahora = new Date();
const hora = ahora.getHours();
const saludo = hora < 6 ? "Buenas noches" : hora < 13 ? "Buen día" : hora < 20 ? "Buenas tardes" : "Buenas noches";
const fecha = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(ahora);
$("#saludo").textContent = `${saludo}. Hoy es ${fecha}.`;

// puntos 10x10 del reto
const puntos = $("#puntos");
const puntosEl = [];
for (let n = 1; n <= TOTAL; n++) {
  const i = document.createElement("i");
  puntosEl.push(i);
  puntos.append(i);
}

async function cargarCalendario() {
  const resumen = $("#cal-resumen");
  const lista = $("#cal-lista");
  try {
    const datos = await leer("calendario");
    const eventos = datos?.eventos || [];
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const deHoy = eventosDelDia(eventos, hoy);
    const proximos = [];
    for(let i=0;i<60 && proximos.length<4;i++){const d=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()+i);const items=eventosDelDia(eventos,d);const f=feriado(d);if(items.length||f)proximos.push({d,items,f});}
    resumen.textContent = proximos.length ? "Tus próximas fechas importantes" : "No hay fechas próximas registradas.";
    const todasLasFechas = proximos.flatMap(({d,items,f})=>[...(f?[{ev:{titulo:f,todoElDia:true,categoria:"personal"},fecha:d}]:[]),...items.map(it=>({...it,fecha:d}))]);
    const mostrar = todasLasFechas.slice(0,5);
    mostrar.forEach (({ ev, fecha:dia }) => {
      const li = document.createElement("li");
      const pto = document.createElement("span");
      pto.className = "punto";
      pto.style.setProperty("--c", `var(--cat-${CATEGORIAS[ev.categoria] ? ev.categoria : "personal"})`);
      const h = document.createElement("span");
      h.className = "hora";
      h.textContent = dia ? new Intl.DateTimeFormat("es-AR",{day:"2-digit",month:"2-digit"}).format(dia) : (ev.todoElDia ? "Todo el día" : ev.horaInicio || "Sin hora");
      const t = document.createElement("span");
      t.textContent = ev.titulo;
      t.title = rangoHora(ev);
      li.append(pto, h, t);
      lista.append(li);
    });
    if (todasLasFechas.length > 5) {
      const li = document.createElement("li");
      li.textContent = `y más fechas en el calendario`;
      lista.append(li);
    }
  } catch (e) {
    console.error(e);
    resumen.textContent = "No pude cargar el calendario. Probá recargar la página.";
  }
}

async function cargarFilmoteca() {
  const resumen=$("#film-resumen"), lista=$("#film-actividad");
  try {
    const datos=await leer("filmoteca");
    const library=Array.isArray(datos?.library)?datos.library:[];
    const complete=x=>x.type==="movie"?!!x.watched:(Number(x.number_of_episodes)>0&&(x.watchedEpisodes||[]).length>=Number(x.number_of_episodes));
    const recientes=[...library].sort((a,b)=>Number(b.lastActivityAt||b.addedAt||0)-Number(a.lastActivityAt||a.addedAt||0));
    const completas=recientes.filter(complete);
    const viendo=recientes.filter(x=>x.type==="tv"&&!complete(x)&&(x.watchedEpisodes||[]).length>0);
    resumen.textContent=library.length?library.length+" títulos guardados · "+completas.length+" completados":"Todavía no agregaste películas ni series.";
    const add=(label,item)=>{const li=document.createElement("li");const k=document.createElement("span");k.className="hora";k.textContent=label;const t=document.createElement("span");t.textContent=item.title||"Sin título";li.append(k,t);lista.append(li);};
    if(completas[0])add("Último visto",completas[0]);
    if(viendo[0])add("Siguiendo",viendo[0]);
    if(!completas.length&&!viendo.length&&recientes[0])add("Último cambio",recientes[0]);
  } catch(e){console.error(e);resumen.textContent="No pude cargar tu biblioteca.";}
}

async function cargarAhorro() {
  const resumen = $("#aho-resumen");
  try {
    const datos = await leer("ahorro");
    const nums = (datos?.marcados || []).filter((n) => n >= 1 && n <= TOTAL);
    nums.forEach((n) => puntosEl[n - 1].classList.add("on"));
    const dinero = nums.reduce((s, n) => s + n * VALOR, 0);
    $("#aho-cifra").textContent = peso(dinero);
    resumen.textContent = `${nums.length} de ${TOTAL} números tachados`;
  } catch (e) {
    console.error(e);
    resumen.textContent = "No pude cargar el reto. Probá recargar la página.";
  }
}

iniciar(async () => {
  await Promise.all([cargarCalendario(), cargarAhorro(), cargarFilmoteca()]);
});
