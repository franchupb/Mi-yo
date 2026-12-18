import { iniciar, leer } from "./nube.js";
import { CATEGORIAS, eventosDelDia, rangoHora } from "./eventos.js";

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
    resumen.textContent = deHoy.length === 0 ? "No tenés nada agendado para hoy." : deHoy.length === 1 ? "Tenés 1 evento hoy." : `Tenés ${deHoy.length} eventos hoy.`;
    deHoy.slice(0, 5).forEach(({ ev }) => {
      const li = document.createElement("li");
      const pto = document.createElement("span");
      pto.className = "punto";
      pto.style.setProperty("--c", `var(--cat-${CATEGORIAS[ev.categoria] ? ev.categoria : "personal"})`);
      const h = document.createElement("span");
      h.className = "hora";
      h.textContent = ev.todoElDia ? "Todo el día" : ev.horaInicio || "Sin hora";
      const t = document.createElement("span");
      t.textContent = ev.titulo;
      t.title = rangoHora(ev);
      li.append(pto, h, t);
      lista.append(li);
    });
    if (deHoy.length > 5) {
      const li = document.createElement("li");
      li.textContent = `y ${deHoy.length - 5} más`;
      lista.append(li);
    }
  } catch (e) {
    console.error(e);
    resumen.textContent = "No pude cargar el calendario. Probá recargar la página.";
  }
}

async function cargarBalance() {
  const resumen = $("#balance-resumen");
  try {
    const [balance, vencimientos] = await Promise.all([leer("balance"), leer("vencimientos")]);
    const cuentas = Array.isArray(balance?.accounts) ? balance.accounts : [];
    const ars = cuentas.filter(x => x.moneda === "ARS").reduce((s, x) => s + Number(x.saldo || 0), 0);
    const mes = `${ahora.getFullYear()}-${String(ahora.getMonth()+1).padStart(2,"0")}`;
    const pagos = Array.isArray(vencimientos?.items) ? vencimientos.items : [];
    const pendientes = pagos.filter(x => !(x.pagados || []).includes(mes));
    const totalPendiente = pendientes.reduce((s,x) => s + Number(x.importe || 0), 0);
    resumen.textContent = `${peso(ars)} en cuentas ARS · ${pendientes.length} vencimientos pendientes${totalPendiente ? " ("+peso(totalPendiente)+")" : ""}`;
  } catch (e) {
    console.error(e);
    resumen.textContent = "No pude cargar el balance. Probá recargar la página.";
  }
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
  await Promise.all([cargarCalendario(), cargarAhorro(), cargarBalance()]);
});
