import { iniciar, leer, escribir, toast } from "./nube.js";

const $ = (selector) => document.querySelector(selector);
const grid = $("#grilla-materias");
const dlg = $("#dlg-materia");
const form = $("#form-materia");
let materias = [];
let editandoId = null;
let guardando = false;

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
const campo = (nombre) => form.querySelector('[name="' + nombre + '"]');
const texto = (valor) => String(valor ?? "").trim();
const normalizar = (valor) => texto(valor).toLocaleLowerCase("es");

function normalizarMateria(m, indice = 0) {
  // Compatibilidad con registros creados antes de incorporar carrera y año.
  const carrera = m.carrera ?? m.nombreCarrera ?? m.carreraNombre ?? "";
  const anio = m.anio ?? m.año ?? m.anioCarrera ?? m.year ?? "";
  const anioNumero = Number(anio);
  return {
    ...m,
    id: m.id || "materia-" + indice + "-" + Math.random().toString(36).slice(2),
    nombre: texto(m.nombre ?? m.materia),
    carrera: texto(carrera),
    anio: anio !== "" && Number.isInteger(anioNumero) && anioNumero > 0 ? anioNumero : null,
    estado: estados[m.estado] ? m.estado : "sin-cursar",
    animo: animos[m.animo] ? m.animo : "ninguno",
    notas: texto(m.notas ?? m.observaciones),
    creada: Number(m.creada) || 0,
  };
}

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
}

function obtenerFiltradas() {
  const q = normalizar($("#buscar-materia").value);
  const carrera = $("#filtro-carrera").value;
  const anio = $("#filtro-anio").value;
  const estado = $("#filtro-estado").value;
  const animo = $("#filtro-animo").value;

  const lista = materias.filter(m => {
    const coincideTexto = [m.nombre, m.carrera, m.notas, m.anio ? m.anio + "º año" : ""]
      .some(v => normalizar(v).includes(q));
    return coincideTexto &&
      (!carrera || m.carrera === carrera) &&
      (!anio || String(m.anio || "") === anio) &&
      (!estado || m.estado === estado) &&
      (!animo || m.animo === animo);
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
  $("#resumen-filtros").textContent = hayFiltros ? "Resultados según tus filtros" : "Mostrando todas las materias";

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

    card.append(edit, badge, title, meta, note, mood);
    grid.append(card);
  });
}

function abrir(materia = null) {
  editandoId = materia?.id ?? null;
  form.reset();
  $("#titulo-materia").textContent = materia ? "Editar materia" : "Nueva materia";
  $("#eliminar-materia").hidden = !materia;

  campo("nombre").value = materia?.nombre || "";
  campo("carrera").value = materia?.carrera || "";
  campo("anio").value = materia?.anio ? String(materia.anio) : "";
  campo("estado").value = materia?.estado || "sin-cursar";
  campo("notas").value = materia?.notas || "";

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
    const payload = { materias: nuevaLista.map(normalizarMateria) };
    await escribir("materias", payload);

    // Confirmamos la escritura leyendo el documento nuevamente antes de darla por guardada.
    const comprobacion = await leer("materias");
    if (!comprobacion || !Array.isArray(comprobacion.materias)) {
      throw new Error("Firebase no devolvió la lista guardada.");
    }
    // Comparamos el contenido normalizado sin depender del orden de las propiedades del documento.
    const recibidas = comprobacion.materias.map(normalizarMateria);
    if (JSON.stringify(canonico(recibidas)) !== JSON.stringify(canonico(payload.materias))) {
      throw new Error("La comprobación de los datos guardados no coincide.");
    }
    return comprobacion.materias.map(normalizarMateria);
  } finally {
    guardando = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (guardando) return;
  const nombre = texto(campo("nombre").value);
  const carrera = texto(campo("carrera").value);
  const anioRaw = campo("anio").value;
  const anio = anioRaw ? Number(anioRaw) : null;

  if (!nombre) return toast("Escribí el nombre de la materia.");
  if (!carrera) return toast("Indicá a qué carrera pertenece.");
  if (anioRaw && (!Number.isInteger(anio) || anio < 1 || anio > 6)) return toast("Elegí un año válido.");

  const existente = editandoId ? materias.find(m => m.id === editandoId) : null;
  const radios = [...form.querySelectorAll('input[name="animo"]')];
  const animo = radios.find(r => r.checked)?.value || "ninguno";
  const item = normalizarMateria({
    id: editandoId || (crypto.randomUUID ? crypto.randomUUID() : "materia-" + Date.now()),
    nombre,
    carrera,
    anio,
    estado: campo("estado").value,
    animo,
    notas: campo("notas").value,
    creada: existente?.creada || Date.now(),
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
    toast("No se pudo confirmar el guardado. Tus cambios siguen en el formulario; revisá la conexión.", 4500);
  } finally {
    boton.disabled = false;
    boton.textContent = "Guardar materia";
  }
});

$("#eliminar-materia").addEventListener("click", async () => {
  if (!editandoId || guardando || !confirm("¿Eliminar esta materia?")) return;
  const nuevaLista = materias.filter(m => m.id !== editandoId);
  try {
    const guardadas = await persistir(nuevaLista);
    materias = guardadas;
    dlg.close();
    actualizarFiltros();
    render();
    toast("Materia eliminada.");
  } catch (error) {
    console.error("Error eliminando materia:", error);
    toast("No se pudo confirmar la eliminación. No se modificó la lista visible.", 4000);
  }
});

$("#nueva-materia").addEventListener("click", () => abrir());
$("#cerrar-materia").addEventListener("click", () => dlg.close());
$("#cancelar-materia").addEventListener("click", () => dlg.close());

["#buscar-materia", "#filtro-carrera", "#filtro-anio", "#filtro-estado", "#filtro-animo", "#orden-materias"]
  .forEach(selector => $(selector).addEventListener(selector === "#buscar-materia" ? "input" : "change", render));

$("#limpiar-filtros").addEventListener("click", () => {
  $("#buscar-materia").value = "";
  ["#filtro-carrera", "#filtro-anio", "#filtro-estado", "#filtro-animo"].forEach(selector => $(selector).value = "");
  $("#orden-materias").value = "nombre";
  render();
});

iniciar(async () => {
  try {
    const datos = await leer("materias");
    const origen = Array.isArray(datos?.materias) ? datos.materias : Array.isArray(datos) ? datos : [];
    materias = origen.map(normalizarMateria);
  } catch (error) {
    console.error("Error cargando materias:", error);
    toast("No pude cargar tus materias. No agregues datos hasta recuperar la conexión.", 4500);
  }
  actualizarFiltros();
  render();
});
