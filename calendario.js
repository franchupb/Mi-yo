import { iniciar, leer, escribir, toast } from "./nube.js";
import { CATEGORIAS, DIAS_CORTOS, fechaISO, eventosDelDia, feriado, rangoHora } from "./eventos.js";

const $ = (s) => document.querySelector(s);
function el(tag, cls, texto) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (texto != null) e.textContent = texto;
  return e;
}
const hoyDate = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const sumarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mismoDia = (a, b) => fechaISO(a) === fechaISO(b);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const inicioSemana = (d) => sumarDias(d, -((d.getDay() + 6) % 7));
const pequeno = window.matchMedia("(max-width: 700px)");
const idxDia = (d) => (d.getDay() + 6) % 7;

const fmt = {
  mes: new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" }),
  dia: new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  corto: new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" }),
  larga: new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }),
};

const estado = {
  vista: "mes",
  ref: hoyDate(),
  eventos: [],
  filtros: new Set(Object.keys(CATEGORIAS)),
  q: "",
};

/* ---------- datos ---------- */

async function sincronizarEventosConFechas() {
  const actuales = await leer("fechas");
  let registros = Array.isArray(actuales?.items) ? actuales.items : [];
  for (const ev of estado.eventos) {
    if (!ev.syncFecha) continue;
    const id = ev.sourceFechaId || ev.id;
    const item = {
      id, titulo: ev.titulo, fecha: ev.fecha, categoria: "Personal",
      repite: ev.repite === "anual" ? "Sí" : "No",
      detalle: [ev.lugar, ev.notas].filter(Boolean).join(" · "),
      updated: Date.now(), origenCalendario: true
    };
    const idx = registros.findIndex(x => x.id === id);
    if (idx >= 0) registros[idx] = {...registros[idx], ...item};
    else registros.push(item);
    if (!ev.sourceFechaId) ev.sourceFechaId = id;
  }
  const idsActivos = new Set(estado.eventos.filter(x=>x.syncFecha && x.sourceFechaId).map(x=>x.sourceFechaId));
  registros = registros.filter(x => !x.origenCalendario || idsActivos.has(x.id));
  await escribir("fechas", {items:registros});
  fechasItems = registros;
}


async function guardar() {
  try {
    await sincronizarEventosConFechas();
    await escribir("calendario", { eventos: estado.eventos });
    toast("Guardado");
  } catch (e) {
    console.error(e);
    toast("No se pudo guardar. Revisá tu conexión y probá de nuevo.", 3500);
  }
}

function delDia(dia) {
  const q = estado.q.trim().toLowerCase();
  return eventosDelDia(estado.eventos, dia).filter(
    ({ ev }) =>
      estado.filtros.has(ev.categoria) &&
      (!q || [ev.titulo, ev.lugar, ev.notas].join(" ").toLowerCase().includes(q))
  );
}

const esHecho = (it) => !!(it.ev.hechos && it.ev.hechos[it.inicio]);

async function alternarHecho(ev, inicio) {
  ev.hechos = ev.hechos || {};
  if (ev.hechos[inicio]) delete ev.hechos[inicio];
  else ev.hechos[inicio] = true;
  await guardar();
  render();
}

/* ---------- piezas de interfaz ---------- */

function crearChip(it, grande) {
  const { ev, inicio } = it;
  const b = el("button", "chip" + (grande ? " grande" : "") + (esHecho(it) ? " hecho" : ""));
  b.type = "button";
  b.style.setProperty("--c", `var(--cat-${CATEGORIAS[ev.categoria] ? ev.categoria : "personal"})`);
  b.title = [ev.titulo, rangoHora(ev), ev.lugar].filter(Boolean).join(" - ");
  const t = el("span", "t");
  const h = grande ? rangoHora(ev) : !ev.todoElDia && ev.horaInicio ? ev.horaInicio : "";
  if (h) t.append(el("span", "h", h));
  t.append(el("span", "tt", ev.titulo));
  if (ev.prioridad === "alta") t.append(el("span", "alta-m", "!"));
  if (grande && ev.lugar) t.append(el("span", "lg", ev.lugar));
  if (grande && it.span > 0) t.append(el("span", "lg", `Día ${it.k + 1} de ${it.span + 1}`));
  b.append(t);
  b.addEventListener("click", (e) => {
    e.stopPropagation();
    abrirModal(ev, inicio);
  });
  return b;
}

function fila(it) {
  const w = el("div", "fila");
  if (it.ev.esTarea) {
    const c = document.createElement("input");
    c.type = "checkbox";
    c.checked = esHecho(it);
    c.setAttribute("aria-label", "Marcar como hecha: " + it.ev.titulo);
    c.addEventListener("change", () => alternarHecho(it.ev, it.inicio));
    w.append(c);
  }
  w.append(crearChip(it, true));
  return w;
}

/* ---------- vistas ---------- */

function renderMes(cont) {
  const r = estado.ref;
  const h = hoyDate();
  const primero = new Date(r.getFullYear(), r.getMonth(), 1);
  const diasMes = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  const filas = Math.ceil((idxDia(primero) + diasMes) / 7);
  const g = el("div", "mes");
  DIAS_CORTOS.forEach((n) => g.append(el("div", "dow", n)));
  let d = inicioSemana(primero);
  for (let i = 0; i < filas * 7; i++) {
    const dia = d;
    const c = el("div", "celda" + (dia.getMonth() !== r.getMonth() ? " otro" : "") + (mismoDia(dia, h) ? " hoy" : ""));
    c.tabIndex = 0;
    const cab = el("div", "cab");
    cab.append(el("span", "num", String(dia.getDate())));
    const fer = feriado(dia);
    if (fer) {
      const f = el("span", "fer", fer);
      f.title = fer;
      cab.append(f);
    }
    c.append(cab);
    const items = delDia(dia);
    items.slice(0, 3).forEach((it) => c.append(crearChip(it, false)));
    if (items.length > 3) {
      const m = el("button", "mas", `+${items.length - 3} más`);
      m.type = "button";
      m.addEventListener("click", (e) => {
        e.stopPropagation();
        estado.ref = dia;
        cambiarVista("dia");
      });
      c.append(m);
    }
    const abrir = () => {
      if (pequeno.matches) {
        estado.ref = dia;
        cambiarVista("dia");
      } else abrirModal(null, fechaISO(dia));
    };
    c.addEventListener("click", abrir);
    c.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target === c) abrir();
    });
    g.append(c);
    d = sumarDias(d, 1);
  }
  cont.append(g);
}

function renderColumnas(cont, dias) {
  const h = hoyDate();
  const w = el("div", "cols " + (dias.length > 1 ? "c7" : "c1"));
  dias.forEach((dia) => {
    const col = el("section", "col" + (mismoDia(dia, h) ? " hoy" : ""));
    const head = el("header");
    head.append(el("span", null, DIAS_CORTOS[idxDia(dia)]), el("span", null, String(dia.getDate())));
    col.append(head);
    const fer = feriado(dia);
    if (fer) col.append(el("span", "fer", fer));
    const items = delDia(dia);
    if (!items.length) col.append(el("p", "vacio-txt", "Sin eventos."));
    items.forEach((it) => col.append(fila(it)));
    const add = el("button", "btn mini", "Agregar");
    add.type = "button";
    add.addEventListener("click", () => abrirModal(null, fechaISO(dia)));
    col.append(add);
    w.append(col);
  });
  cont.append(w);
}

const renderSemana = (cont) => {
  const ini = inicioSemana(estado.ref);
  renderColumnas(cont, Array.from({ length: 7 }, (_, i) => sumarDias(ini, i)));
};
const renderDia = (cont) => renderColumnas(cont, [estado.ref]);

function renderAgenda(cont) {
  const lista = el("div", "agenda");
  let n = 0;
  for (let i = 0; i < 30; i++) {
    const dia = sumarDias(estado.ref, i);
    const items = delDia(dia);
    const fer = feriado(dia);
    if (!items.length && !fer) continue;
    n++;
    const bloque = el("section", "ag-dia");
    const h = el("h3", null, cap(fmt.larga.format(dia)));
    const ul = el("ul", "lista");
    if (fer) {
      const li = el("li");
      li.append(el("span", "fer", "Feriado: " + fer));
      ul.append(li);
    }
    items.forEach((it) => {
      const li = el("li");
      li.append(fila(it));
      ul.append(li);
    });
    bloque.append(h, ul);
    lista.append(bloque);
  }
  if (!n) lista.append(el("div", "vacio-grande", "No hay eventos en los próximos 30 días. Tocá Nuevo evento para agregar el primero."));
  cont.append(lista);
}

function titulo() {
  const r = estado.ref;
  if (estado.vista === "mes") return cap(fmt.mes.format(r));
  if (estado.vista === "semana") {
    const a = inicioSemana(r);
    const b = sumarDias(a, 6);
    return `${fmt.corto.format(a)} al ${fmt.corto.format(b)} de ${b.getFullYear()}`;
  }
  if (estado.vista === "dia") return cap(fmt.dia.format(r));
  return mismoDia(r, hoyDate()) ? "Próximos 30 días" : `30 días desde el ${fmt.corto.format(r)}`;
}

function mover(dir) {
  const r = estado.ref;
  if (estado.vista === "mes") estado.ref = new Date(r.getFullYear(), r.getMonth() + dir, 1);
  else if (estado.vista === "semana") estado.ref = sumarDias(r, 7 * dir);
  else if (estado.vista === "dia") estado.ref = sumarDias(r, dir);
  else estado.ref = sumarDias(r, 30 * dir);
  render();
}

function cambiarVista(v) {
  estado.vista = v;
  render();
}

/* ---------- panel lateral ---------- */

function itemLateral(it, dia, conFecha) {
  const li = el("li");
  const b = crearChip(it, false);
  if (conFecha) b.firstChild.prepend(el("span", "fecha-mini", `${DIAS_CORTOS[idxDia(dia)]} ${dia.getDate()}`));
  li.append(b);
  return li;
}

const FECHAS_ANUALES=[
 ["01-01","Año Nuevo","feriado"],["02-14","Día de los Enamorados","festividad"],["03-08","Día Internacional de la Mujer","conmemoración"],["03-24","Día de la Memoria","feriado"],["04-02","Día del Veterano y de los Caídos en Malvinas","feriado"],["05-01","Día del Trabajador","feriado"],["05-25","Revolución de Mayo","feriado"],["06-20","Día de la Bandera","feriado"],["07-09","Día de la Independencia","feriado"],["08-17","Paso a la Inmortalidad de San Martín","conmemoración"],["10-12","Día del Respeto a la Diversidad Cultural","conmemoración"],["11-20","Día de la Soberanía Nacional","conmemoración"],["12-08","Inmaculada Concepción","feriado"],["12-24","Nochebuena","festividad"],["12-25","Navidad","feriado"],["12-31","Fin de año","festividad"]
];
function renderFechasImportantes(){
 const box=$("#fechas-importantes");if(!box)return;box.replaceChildren();
 const hoy=hoyDate(),limite=sumarDias(hoy,120),candidatas=[];
 for(let y=hoy.getFullYear();y<=limite.getFullYear();y++)for(const [md,nombre,tipo] of FECHAS_ANUALES){const [m,d]=md.split("-").map(Number),fecha=new Date(y,m-1,d);if(fecha>=hoy&&fecha<=limite)candidatas.push({fecha,nombre,tipo});}
 for(let i=0;i<=120;i++){const fecha=sumarDias(hoy,i);for(const it of eventosDelDia(estado.eventos,fecha))candidatas.push({fecha,nombre:it.ev.titulo,tipo:"personal"});}
 candidatas.sort((a,b)=>a.fecha-b.fecha||a.nombre.localeCompare(b.nombre));
 const unicas=new Set();candidatas.forEach(x=>{const key=fechaISO(x.fecha)+"|"+x.nombre;if(unicas.has(key))return;unicas.add(key);if(box.children.length>=10)return;const li=el("li");const date=el("span","hora",new Intl.DateTimeFormat("es-AR",{day:"2-digit",month:"short"}).format(x.fecha));const title=el("span",null,x.nombre);const badge=el("small","soft-badge",x.tipo==="personal"?"Agendado":x.tipo==="feriado"?"Feriado":x.tipo==="festividad"?"Festividad":"Fecha");li.append(date,title,badge);box.append(li);});
 if(!box.children.length)box.append(el("li","vacio-txt","No hay fechas próximas."));
}

function renderLateral() {
  const h = hoyDate();
  const fer = feriado(h);
  $("#hoy-fecha").textContent = cap(fmt.larga.format(h)) + (fer ? `. Feriado: ${fer}` : "");

  const hoyUl = $("#hoy-lista");
  hoyUl.replaceChildren();
  const deHoy = eventosDelDia(estado.eventos, h);
  if (!deHoy.length) hoyUl.append(el("li", "vacio-txt", "Nada agendado para hoy."));
  deHoy.forEach((it) => hoyUl.append(itemLateral(it, h, false)));

  const proxUl = $("#prox-lista");
  proxUl.replaceChildren();
  let n = 0;
  for (let i = 1; i <= 7 && n < 8; i++) {
    const dia = sumarDias(h, i);
    for (const it of eventosDelDia(estado.eventos, dia)) {
      if (n >= 8) break;
      proxUl.append(itemLateral(it, dia, true));
      n++;
    }
  }
  if (!n) proxUl.append(el("li", "vacio-txt", "Sin eventos en la semana."));

  renderFechasImportantes();
  // categorías con cantidad de eventos del mes visible
  const r = estado.ref;
  const diasMes = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  const cuenta = Object.fromEntries(Object.keys(CATEGORIAS).map((k) => [k, 0]));
  for (let d = 1; d <= diasMes; d++) {
    eventosDelDia(estado.eventos, new Date(r.getFullYear(), r.getMonth(), d)).forEach(({ ev }) => {
      if (cuenta[ev.categoria] != null) cuenta[ev.categoria]++;
    });
  }
  const f = $("#filtros");
  f.replaceChildren();
  Object.entries(CATEGORIAS).forEach(([id, c]) => {
    const l = el("label", "filtro chk");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = estado.filtros.has(id);
    cb.addEventListener("change", () => {
      if (cb.checked) estado.filtros.add(id);
      else estado.filtros.delete(id);
      render();
    });
    const pto = el("span", "pto");
    pto.style.background = `var(--cat-${id})`;
    l.append(cb, pto, el("span", null, c.nombre), el("span", "cant", String(cuenta[id])));
    f.append(l);
  });
}

function render() {
  const v = $("#vista");
  v.replaceChildren();
  ({ mes: renderMes, semana: renderSemana, dia: renderDia, agenda: renderAgenda })[estado.vista](v);
  $("#titulo").textContent = titulo();
  document.querySelectorAll("[data-vista]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vista === estado.vista)));
  renderLateral();
}

/* ---------- ventana de evento ---------- */

const dlg = $("#dlg");
const frm = $("#frm");
let editando = null;
let fechasItems = [];

Object.entries(CATEGORIAS).forEach(([id, c]) => {
  const o = el("option", null, c.nombre);
  o.value = id;
  frm.elements.categoria.append(o);
});

function abrirModal(ev, fechaOInicio) {
  editando = ev;
  frm.reset();
  const e = frm.elements;
  $("#dlg-t").textContent = ev ? "Editar evento" : "Nuevo evento";
  $("#borrar").hidden = !ev;
  frm.dataset.inicio = ev ? fechaOInicio : "";
  e.titulo.value = ev?.titulo || "";
  e.categoria.value = ev?.categoria || "personal";
  e.prioridad.value = ev?.prioridad || "normal";
  e.fecha.value = ev?.fecha || fechaOInicio;
  e.fechaFin.value = ev?.fechaFin || "";
  e.todoElDia.checked = !!ev?.todoElDia;
  e.horaInicio.value = ev?.horaInicio || "";
  e.horaFin.value = ev?.horaFin || "";
  e.lugar.value = ev?.lugar || "";
  e.notas.value = ev?.notas || "";
  e.repite.value = ev?.repite || "nunca";
  e.repiteHasta.value = ev?.repiteHasta || "";
  e.recordatorio.value = ev?.recordatorio ?? "";
  e.esTarea.checked = !!ev?.esTarea;
  e.hecho.checked = !!(ev?.hechos && ev.hechos[fechaOInicio]);
  e.sincronizarFecha.checked = ev ? !!(ev.sourceFechaId || ev.syncFecha) : true;
  sincronizarForm();
  dlg.showModal();
  e.titulo.focus();
}

function sincronizarForm() {
  const e = frm.elements;
  $("#horas").hidden = e.todoElDia.checked;
  $("#hecho-wrap").hidden = !(e.esTarea.checked && editando);
}
frm.elements.todoElDia.addEventListener("change", sincronizarForm);
frm.elements.esTarea.addEventListener("change", sincronizarForm);

frm.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const e = frm.elements;
  const titulo = e.titulo.value.trim();
  const fecha = e.fecha.value;
  if (!titulo) return toast("Escribí un título para el evento.");
  if (!fecha) return toast("Elegí una fecha.");
  if (e.fechaFin.value && e.fechaFin.value < fecha) return toast("La fecha final no puede ser anterior a la de inicio.");
  if (!e.todoElDia.checked && !e.fechaFin.value && e.horaInicio.value && e.horaFin.value && e.horaFin.value <= e.horaInicio.value)
    return toast("La hora de fin tiene que ser posterior a la de inicio.");

  const inicio = frm.dataset.inicio || fecha;
  let hechos = { ...(editando?.hechos || {}) };
  if (!e.esTarea.checked) hechos = {};
  else if (editando) {
    if (e.hecho.checked) hechos[inicio] = true;
    else delete hechos[inicio];
  }

  const nuevo = {
    id: editando?.id || crypto.randomUUID(),
    titulo,
    categoria: e.categoria.value,
    prioridad: e.prioridad.value,
    fecha,
    fechaFin: e.fechaFin.value,
    todoElDia: e.todoElDia.checked,
    horaInicio: e.todoElDia.checked ? "" : e.horaInicio.value,
    horaFin: e.todoElDia.checked ? "" : e.horaFin.value,
    lugar: e.lugar.value.trim(),
    notas: e.notas.value.trim(),
    repite: e.repite.value,
    repiteHasta: e.repiteHasta.value,
    recordatorio: e.recordatorio.value,
    esTarea: e.esTarea.checked,
    hechos,
    sourceFechaId: editando?.sourceFechaId || "",
    syncFecha: !!e.sincronizarFecha.checked,
  };
  if (editando) {
    const i = estado.eventos.findIndex((x) => x.id === editando.id);
    estado.eventos[i] = nuevo;
  } else estado.eventos.push(nuevo);

  dlg.close();
  render();
  await guardar();
});

$("#borrar").addEventListener("click", async () => {
  if (!editando) return;
  const msg = editando.repite && editando.repite !== "nunca" ? "Se borra el evento y todas sus repeticiones. ¿Seguro?" : "¿Borrar este evento?";
  if (!confirm(msg)) return;
  estado.eventos = estado.eventos.filter((x) => x.id !== editando.id);
  if (editando.sourceFechaId) {
    fechasItems = fechasItems.filter(x => x.id !== editando.sourceFechaId);
    await escribir("fechas", {items:fechasItems});
  }
  dlg.close();
  render();
  await guardar();
});
$("#cancelar").addEventListener("click", () => dlg.close());
$("#cerrar").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", (e) => {
  if (e.target === dlg) dlg.close();
});

/* ---------- barra de herramientas ---------- */

$("#prev").addEventListener("click", () => mover(-1));
$("#next").addEventListener("click", () => mover(1));
$("#hoy").addEventListener("click", () => {
  estado.ref = hoyDate();
  render();
});
document.querySelectorAll("[data-vista]").forEach((b) => b.addEventListener("click", () => cambiarVista(b.dataset.vista)));
$("#buscar").addEventListener("input", (e) => {
  estado.q = e.target.value;
  render();
});
$("#nuevo").addEventListener("click", () => abrirModal(null, fechaISO(mismoDia(estado.ref, hoyDate()) || estado.vista === "mes" ? hoyDate() : estado.ref)));

/* ---------- recordatorios (funcionan con la página abierta) ---------- */

const avisados = new Set();

function notificar(ev) {
  const cuerpo = [rangoHora(ev), ev.lugar].filter(Boolean).join(" - ");
  toast(`${ev.titulo}${cuerpo ? " (" + cuerpo + ")" : ""}`, 8000);
  if ("Notification" in window && Notification.permission === "granted") new Notification(ev.titulo, { body: cuerpo });
}

function revisarRecordatorios() {
  const ahora = new Date();
  for (let off = 0; off <= 1; off++) {
    const dia = sumarDias(hoyDate(), off);
    for (const { ev, inicio } of eventosDelDia(estado.eventos, dia)) {
      if (ev.recordatorio === "" || ev.recordatorio == null) continue;
      if (inicio !== fechaISO(dia)) continue;
      const [hh, mm] = (ev.todoElDia || !ev.horaInicio ? "08:00" : ev.horaInicio).split(":").map(Number);
      const objetivo = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hh, mm).getTime() - Number(ev.recordatorio) * 60000;
      const diff = ahora.getTime() - objetivo;
      const clave = ev.id + inicio + ev.recordatorio;
      if (diff >= 0 && diff < 5 * 60000 && !avisados.has(clave)) {
        avisados.add(clave);
        notificar(ev);
      }
    }
  }
}

const bAvisos = $("#avisos");
if (!("Notification" in window) || Notification.permission === "granted") bAvisos.hidden = true;
bAvisos.addEventListener("click", async () => {
  const p = await Notification.requestPermission();
  if (p === "granted") {
    bAvisos.hidden = true;
    toast("Avisos activados");
  } else toast("No se activaron los avisos del navegador.");
});

/* ---------- arranque ---------- */

iniciar(async () => {
  try {
    const [datos, fechas] = await Promise.all([leer("calendario"), leer("fechas")]);
    estado.eventos = datos?.eventos || [];
    fechasItems = fechas?.items || [];
    const existentes = new Set(estado.eventos.map(x => x.sourceFechaId).filter(Boolean));
    const importados = fechasItems.filter(x => x.fecha && !existentes.has(x.id)).map(x => ({
      id: "fecha-" + x.id, sourceFechaId: x.id, syncFecha: true,
      titulo: x.titulo || "Fecha importante", categoria: x.categoria === "Salud" ? "salud" : x.categoria === "Otro" ? "personal" : "personal",
      prioridad: "alta", fecha: x.fecha, fechaFin: "", todoElDia: true, horaInicio: "", horaFin: "",
      lugar: "", notas: [x.categoria, x.detalle].filter(Boolean).join(" · "), repite: x.repite === "Sí" ? "anual" : "nunca",
      repiteHasta: "", recordatorio: "1440", esTarea: false, hechos: {}
    }));
    if (importados.length) {
      estado.eventos.push(...importados);
      await escribir("calendario", {eventos:estado.eventos});
    }
  } catch (e) {
    console.error(e);
    toast("No pude cargar tus eventos. Recargá la página antes de agregar nada.", 5000);
  }
  render();
  revisarRecordatorios();
  setInterval(revisarRecordatorios, 30000);
});
