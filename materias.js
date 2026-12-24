import { iniciar, leer, escribir, toast } from "./nube.js";

const $ = (selector) => document.querySelector(selector);
const grid = $("#grilla-materias");
const dlg = $("#dlg-materia");
const form = $("#form-materia");
let materias = [];
let editandoId = null;
let guardando = false;
let datosListos = false;

const estados = {
  "sin-cursar": "Sin cursar",
  cursando: "Cursando",
  promocionada: "Promocionada",
  mesa: "En mesa",
};
const animos = {
  rojo: "Me cuesta",
  amarillo: "Ahí voy",
  verde: "Voy bien",
  ninguno: "Sin indicador",
};
const campo = (nombre) => form.elements.namedItem(nombre);
const texto = (valor) => String(valor ?? "").trim();
const normalizar = (valor) => texto(valor).toLocaleLowerCase("es");

function nuevoId() {
  return globalThis.crypto?.randomUUID?.() ||
    "materia-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}

function normalizarMateria(origen, indice = 0) {
  const m = origen && typeof origen === "object" ? origen : {};
  const carrera = m.carrera ?? m.nombreCarrera ?? m.carreraNombre ?? m.nombre_carrera ?? "";
  const anio = m.anio ?? m.año ?? m.anioCarrera ?? m.year ?? m.ano ?? "";
  const numeroAnio = Number(anio);
  return {
    id: texto(m.id) || "materia-importada-" + indice,
    nombre: texto(m.nombre ?? m.materia ?? m.name),
    carrera: texto(carrera),
    anio: anio !== "" && Number.isInteger(numeroAnio) && numeroAnio >= 1 && numeroAnio <= 6 ? numeroAnio : null,
    estado: estados[m.estado] ? m.estado : "sin-cursar",
    animo: animos[m.animo] ? m.animo : "ninguno",
    notas: texto(m.notas ?? m.observaciones),
    notaFinal: m.notaFinal !== null && m.notaFinal !== undefined && m.notaFinal !== "" && Number.isFinite(Number(m.notaFinal)) ? Number(m.notaFinal) : null,
    creada: Number(m.creada ?? m.createdAt) || 0,
    promocionadaAt: Number(m.promocionadaAt) || null,
  };
}

function extraerMaterias(datos) {
  if (Array.isArray(datos)) return datos;
  if (!datos || typeof datos !== "object") return [];
  for (const clave of ["materias", "lista", "items", "registros", "subjects"]) {
    if (Array.isArray(datos[clave])) return datos[clave];
  }
  return [];
}

const FILTER_KEY="myFranchupb-materias-filtros";
function guardarFiltros(){try{localStorage.setItem(FILTER_KEY,JSON.stringify({q:$("#buscar-materia").value,carrera:$("#filtro-carrera").value,anio:$("#filtro-anio").value,estado:$("#filtro-estado").value,animo:$("#filtro-animo").value,orden:$("#orden-materias").value}));}catch(e){console.warn(e);}}
function restaurarFiltros(){try{window._filtrosMaterias=JSON.parse(localStorage.getItem(FILTER_KEY)||"{}");const f=window._filtrosMaterias;$("#buscar-materia").value=f.q||"";$("#filtro-estado").value=f.estado||"";$("#filtro-animo").value=f.animo||"";$("#orden-materias").value=f.orden||"nombre";}catch(e){window._filtrosMaterias={};}}
function actualizarFiltros() {
  const carrera = $("#filtro-carrera");
  const anio = $("#filtro-anio");
  const carreraSeleccionada = carrera.value;
  const anioSeleccionado = anio.value;
  carrera.replaceChildren(new Option("Todas las carreras", ""));
  [...new Set(materias.map(m => m.carrera).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "es"))
    .forEach(v => carrera.add(new Option(v, v)));
  anio.replaceChildren(new Option("Todos los años", ""));
  [...new Set(materias.map(m => m.anio).filter(Boolean))]
    .sort((a, b) => a - b)
    .forEach(v => anio.add(new Option(v + "º año", String(v))));
  if ([...carrera.options].some(o => o.value === carreraSeleccionada)) carrera.value = carreraSeleccionada;
  if ([...anio.options].some(o => o.value === anioSeleccionado)) anio.value = anioSeleccionado;
  const saved=window._filtrosMaterias||{};
  if(saved.carrera&&[...carrera.options].some(o=>o.value===saved.carrera))carrera.value=saved.carrera;
  if(saved.anio&&[...anio.options].some(o=>o.value===saved.anio))anio.value=saved.anio;
}

function obtenerFiltradas() {
  const q = normalizar($("#buscar-materia").value);
  const carrera = $("#filtro-carrera").value;
  const anio = $("#filtro-anio").value;
  const estado = $("#filtro-estado").value;
  const animo = $("#filtro-animo").value;
  const lista = materias.filter(m => {
    const coincideTexto = [m.nombre, m.carrera, m.notas, m.notaFinal !== null ? "nota final " + m.notaFinal : "", m.anio ? m.anio + "º año" : ""]
      .some(v => normalizar(v).includes(q));
    return coincideTexto && (!carrera || m.carrera === carrera) &&
      (!anio || String(m.anio || "") === anio) &&
      (!estado || m.estado === estado) && (!animo || m.animo === animo);
  });
  const orden = $("#orden-materias").value;
  lista.sort((a, b) => {
    if (orden === "nombre-desc") return b.nombre.localeCompare(a.nombre, "es");
    if (orden === "anio") return (a.anio || 99) - (b.anio || 99) || a.nombre.localeCompare(b.nombre, "es");
    if (orden === "anio-desc") return (b.anio || 0) - (a.anio || 0) || a.nombre.localeCompare(b.nombre, "es");
    if (orden === "carrera") return a.carrera.localeCompare(b.carrera, "es") || a.nombre.localeCompare(b.nombre, "es");
    if (orden === "estado") return Object.keys(estados).indexOf(a.estado) - Object.keys(estados).indexOf(b.estado) || a.nombre.localeCompare(b.nombre, "es");
    if (orden === "recientes") return b.creada - a.creada;
    return a.nombre.localeCompare(b.nombre, "es");
  });
  return lista;
}

function render() {
  grid.replaceChildren();
  $("#contador-materias").textContent = materias.length + " " + (materias.length === 1 ? "materia" : "materias");
  const lista = obtenerFiltradas();
  const hayFiltros = $("#buscar-materia").value || $("#filtro-carrera").value ||
    $("#filtro-anio").value || $("#filtro-estado").value || $("#filtro-animo").value;
  $("#materias-vacias").hidden = materias.length > 0;
  $("#sin-resultados").hidden = lista.length > 0 || materias.length === 0;
  $("#cantidad-filtrada").textContent = lista.length + " de " + materias.length;
  $("#resumen-filtros").textContent = hayFiltros ? "Materias que coinciden con tus filtros" : "Mostrando todas las materias";

  lista.forEach(m => {
    const card = document.createElement("article");
    card.className = "subject-card status-" + m.estado + " mood-" + m.animo;
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "subject-edit";
    edit.setAttribute("aria-label", "Editar " + m.nombre);
    edit.textContent = "⋯";
    edit.addEventListener("click", () => abrir(m));
    const badge = document.createElement("span");
    badge.className = "subject-status";
    badge.textContent = estados[m.estado];
    const title = document.createElement("h3");
    title.textContent = m.nombre;
    const meta = document.createElement("div");
    meta.className = "subject-meta";
    const carrera = document.createElement("span");
    carrera.textContent = m.carrera || "Carrera sin especificar";
    const anio = document.createElement("span");
    anio.textContent = m.anio ? m.anio + "º año" : "Año sin especificar";
    meta.append(carrera, anio);
    const note = document.createElement("p");
    note.className = "subject-note";
    note.textContent = m.notas || "Sin notas";
    const mood = document.createElement("small");
    mood.className = "subject-mood";
    mood.textContent = animos[m.animo];
    const finalGrade = document.createElement("div");
    finalGrade.className = "subject-final-grade";
    finalGrade.textContent = m.notaFinal !== null ? "Nota final: " + String(m.notaFinal).replace(".", ",") + " / 10" : "Nota final pendiente";
    card.append(edit, badge, title, meta, finalGrade, note, mood);
    grid.append(card);
  });
}

function abrir(materia = null) {
  if (!datosListos || guardando) return;
  editandoId = materia?.id ?? null;
  form.reset();
  $("#titulo-materia").textContent = materia ? "Editar materia" : "Nueva materia";
  $("#eliminar-materia").hidden = !materia;
  campo("nombre").value = materia?.nombre || "";
  campo("carrera").value = materia?.carrera || "";
  campo("anio").value = materia?.anio ? String(materia.anio) : "";
  campo("estado").value = materia?.estado || "sin-cursar";
  campo("notas").value = materia?.notas || "";
  campo("notaFinal").value = materia?.notaFinal !== null && materia?.notaFinal !== undefined ? String(materia.notaFinal) : "";
  form.querySelectorAll('input[name="animo"]').forEach(radio => {
    radio.checked = radio.value === (materia?.animo || "ninguno");
  });
  dlg.showModal();
}

function canonico(valor) {
  if (Array.isArray(valor)) return valor.map(canonico);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(Object.keys(valor).sort().map(k => [k, canonico(valor[k])]));
  }
  return valor;
}

async function persistir(nuevaLista) {
  if (guardando) throw new Error("Ya hay un guardado en curso.");
  guardando = true;
  try {
    const payload = { materias: nuevaLista.map((m, i) => normalizarMateria(m, i)) };
    await escribir("materias", payload);
    const verificacion = await leer("materias");
    const recibidas = extraerMaterias(verificacion).map((m, i) => normalizarMateria(m, i));
    const esperadas = payload.materias;
    if (recibidas.length !== esperadas.length ||
        JSON.stringify(canonico(recibidas)) !== JSON.stringify(canonico(esperadas))) {
      throw new Error("Firebase no devolvió los mismos datos que se enviaron.");
    }
    return recibidas;
  } finally {
    guardando = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (guardando || !datosListos) return;
  const nombre = texto(campo("nombre").value);
  const carrera = texto(campo("carrera").value);
  const anioRaw = campo("anio").value;
  const anio = anioRaw ? Number(anioRaw) : null;
  if (!nombre) return toast("Escribí el nombre de la materia.");
  const notaFinalRaw = campo("notaFinal").value.trim();
  const notaFinal = notaFinalRaw === "" ? null : Number(notaFinalRaw);
  if (notaFinal !== null && (!Number.isFinite(notaFinal) || notaFinal < 1 || notaFinal > 10)) return toast("La nota final debe estar entre 1 y 10.");
  if (!carrera) return toast("Indicá a qué carrera pertenece.");
  if (anioRaw && (!Number.isInteger(anio) || anio < 1 || anio > 6)) return toast("Elegí un año válido.");

  const existente = editandoId ? materias.find(m => m.id === editandoId) : null;
  const animo = form.querySelector('input[name="animo"]:checked')?.value || "ninguno";
  const item = normalizarMateria({
    id: editandoId || nuevoId(), nombre, carrera, anio,
    estado: campo("estado").value, animo, notas: campo("notas").value, notaFinal,
    creada: existente?.creada || Date.now(),
    promocionadaAt: campo("estado").value === "promocionada" ? (existente?.estado === "promocionada" ? (existente.promocionadaAt || Date.now()) : Date.now()) : null,
  });
  const nuevaLista = editandoId
    ? materias.map(m => m.id === editandoId ? item : m)
    : [...materias, item];

  const boton = form.querySelector('button[type="submit"]');
  boton.disabled = true;
  boton.textContent = "Guardando…";
  try {
    const guardadas = await persistir(nuevaLista);
    materias = guardadas;
    actualizarFiltros();
    render();
    dlg.close();
    toast("Materia guardada y verificada en la nube.");
  } catch (error) {
    console.error("Error guardando materias:", error);
    const detalle = error?.code ? " (" + error.code + ")" : "";
    toast("No se pudo guardar" + detalle + ". Tus datos siguen en el formulario.", 5000);
  } finally {
    boton.disabled = false;
    boton.textContent = "Guardar materia";
  }
});

$("#eliminar-materia").addEventListener("click", async () => {
  if (!editandoId || guardando || !datosListos || !confirm("¿Eliminar esta materia?")) return;
  try {
    const guardadas = await persistir(materias.filter(m => m.id !== editandoId));
    materias = guardadas;
    dlg.close();
    actualizarFiltros();
    render();
    toast("Materia eliminada.");
  } catch (error) {
    console.error("Error eliminando materias:", error);
    toast("No se pudo confirmar la eliminación. No se modificó la lista visible.", 4500);
  }
});

$("#nueva-materia").addEventListener("click", () => abrir());
$("#cerrar-materia").addEventListener("click", () => dlg.close());
$("#cancelar-materia").addEventListener("click", () => dlg.close());

["#buscar-materia", "#filtro-carrera", "#filtro-anio", "#filtro-estado", "#filtro-animo", "#orden-materias"]
  .forEach(selector => $(selector).addEventListener(selector === "#buscar-materia" ? "input" : "change", () => { guardarFiltros(); render(); }));

$("#limpiar-filtros").addEventListener("click", () => {
  $("#buscar-materia").value = "";
  ["#filtro-carrera", "#filtro-anio", "#filtro-estado", "#filtro-animo"].forEach(selector => $(selector).value = "");
  $("#orden-materias").value = "nombre";
  guardarFiltros();
  render();
});

iniciar(async () => {
  try {
    const datos = await leer("materias");
    materias = extraerMaterias(datos).map((m, i) => normalizarMateria(m, i));
    datosListos = true;
  } catch (error) {
    console.error("Error cargando materias desde Firestore:", error);
    datosListos = false;
    toast("No se pudieron cargar las materias. No agregues ni edites hasta recuperar la conexión.", 6000);
  }
  restaurarFiltros();
  actualizarFiltros();
  render();
  $("#nueva-materia").disabled = !datosListos;
  if (!datosListos) $("#nueva-materia").title = "Esperando conexión con Firestore";
});
