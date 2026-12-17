import { iniciar, leer, escribir, toast } from "./nube.js";

const VALOR = 200; // cada número vale número x 200 pesos
const TOTAL = 100;
const META = (VALOR * TOTAL * (TOTAL + 1)) / 2; // 200 x 5050 = 1.010.000

const peso = (n) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n);
const $ = (s) => document.querySelector(s);
const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const marcados = new Map(); // número -> fecha ISO en que se tachó
const botones = new Map();
let numeroElegido = null;
let descartadosEnRonda = new Set();
let girando = false;

$("#regla").textContent = `Cada número que tachás es ese número por ${peso(VALOR)} guardados. Por ejemplo, el 3 son ${peso(3 * VALOR)}.`;
$("#meta").textContent = peso(META);

const grilla = $("#grilla");
for (let n = 1; n <= TOTAL; n++) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "num-btn";
  b.setAttribute("aria-pressed", "false");
  b.setAttribute("aria-label", `Número ${n}, ${peso(n * VALOR)}`);
  const num = document.createElement("b");
  num.textContent = String(n);
  const monto = document.createElement("small");
  monto.textContent = peso(n * VALOR);
  b.append(num, monto);
  b.addEventListener("click", () => alternar(n));
  botones.set(n, b);
  grilla.append(b);
}

const ruletaDisco = $("#ruleta-disco");
const btnGirar = $("#ruleta-girar");
const btnOtro = $("#ruleta-otro");
const btnOk = $("#ruleta-ok");

function disponibles() { return Array.from({ length: TOTAL }, (_, i) => i + 1).filter(n => !marcados.has(n) && !descartadosEnRonda.has(n)); }
function mostrarNumero(n) { numeroElegido=n; $("#ruleta-numero").textContent=String(n); $("#ruleta-monto").textContent=peso(n*VALOR); $("#ruleta-etiqueta").textContent="SALIO EL NUMERO"; $("#ruleta-ayuda").textContent="¿Te toca este? Podés aceptarlo o probar con otro."; btnGirar.hidden=true; btnOtro.hidden=false; btnOk.hidden=false; }
function girar() {
  if(girando) return;
  const opciones=disponibles();
  if(!opciones.length){ $("#ruleta-ayuda").textContent="Ya probaste todos los números que quedan. Aceptá uno de los que salieron."; btnGirar.hidden=true; btnOtro.hidden=false; btnOk.hidden=false; btnOtro.disabled=true; return; }
  girando=true; btnGirar.disabled=true; btnOtro.disabled=true; btnOk.hidden=true;
  $("#ruleta-etiqueta").textContent="LA RULETA ESTÁ GIRANDO"; $("#ruleta-numero").textContent="…"; $("#ruleta-monto").textContent="Buscando tu próximo ahorro"; $("#ruleta-ayuda").textContent="Un momento…";
  ruletaDisco.classList.remove("girando"); void ruletaDisco.offsetWidth; ruletaDisco.classList.add("girando");
  const elegido=opciones[Math.floor(Math.random()*opciones.length)];
  window.setTimeout(()=>{ruletaDisco.classList.remove("girando"); descartadosEnRonda.add(elegido); mostrarNumero(elegido); btnOtro.disabled=false; girando=false;},1450);
}
btnGirar.addEventListener("click",girar);
btnOtro.addEventListener("click",()=>{if(!disponibles().length){$("#ruleta-ayuda").textContent="No quedan otros números sin tachar. Podés aceptar este último o dejarlo para después.";return;} numeroElegido=null; girar();});
btnOk.addEventListener("click",async()=>{
  if(numeroElegido===null||marcados.has(numeroElegido)) return;
  const n=numeroElegido; marcados.set(n,hoyISO()); const b=botones.get(n); b.classList.add("on","nuevo"); b.setAttribute("aria-pressed","true");
  descartadosEnRonda.clear(); numeroElegido=null; actualizar(); await guardar();
  $("#ruleta-numero").textContent=String(n); $("#ruleta-etiqueta").textContent="¡NÚMERO TACHADO!"; $("#ruleta-monto").textContent=peso(n*VALOR)+" sumados a tu ahorro"; $("#ruleta-ayuda").textContent="¡Bien! Ya quedó marcado en tu reto.";
  btnGirar.hidden=false; btnOtro.hidden=true; btnOtro.disabled=false; btnOk.hidden=true; btnGirar.disabled=false;
});
$("#ver-monto").addEventListener("change", (e) => grilla.classList.toggle("sin-monto", !e.target.checked));

function actualizar() {
  const nums = [...marcados.keys()];
  const dinero = nums.reduce((s, n) => s + n * VALOR, 0);
  const mes = hoyISO().slice(0, 7);
  const esteMes = [...marcados].filter(([, f]) => f && f.startsWith(mes)).reduce((s, [n]) => s + n * VALOR, 0);

  $("#cuenta").textContent = String(nums.length);
  $("#dinero").textContent = peso(dinero);
  $("#pct-num").textContent = `${nums.length} de ${TOTAL}`;
  $("#pct-din").textContent = `${peso(dinero)} de ${peso(META)}`;
  $("#falta-din").textContent = peso(META - dinero);
  $("#faltan-num").textContent = String(TOTAL - nums.length);
  $("#este-mes").textContent = peso(esteMes);

  const pNum = (nums.length / TOTAL) * 100;
  const pDin = (dinero / META) * 100;
  $("#barra-num").style.width = pNum + "%";
  $("#barra-din").style.width = pDin + "%";
  $("#prog-num").setAttribute("aria-valuenow", String(Math.round(pNum)));
  $("#prog-din").setAttribute("aria-valuenow", String(Math.round(pDin)));
  $("#fin").hidden = nums.length < TOTAL;
  if(nums.length===TOTAL){btnGirar.disabled=true;btnGirar.textContent="Reto completado";$("#ruleta-ayuda").textContent="¡Completaste los 100 números!";}else{btnGirar.disabled=false;btnGirar.textContent="Girar ruleta";}
}

async function guardar() {
  try {
    await escribir("ahorro", {
      marcados: [...marcados.keys()].sort((a, b) => a - b),
      fechas: Object.fromEntries([...marcados].map(([n, f]) => [String(n), f])),
    });
  } catch (e) {
    console.error(e);
    toast("No se pudo guardar. Revisá tu conexión y probá de nuevo.", 3500);
  }
}

async function alternar(n) {
  const b = botones.get(n);
  if (marcados.has(n)) {
    marcados.delete(n);
    b.classList.remove("on", "nuevo");
  } else {
    marcados.set(n, hoyISO());
    b.classList.add("on", "nuevo");
  }
  b.setAttribute("aria-pressed", String(marcados.has(n)));
  actualizar();
  await guardar();
}

$("#reiniciar").addEventListener("click", async () => {
  if (!marcados.size) return toast("Todavía no tachaste ningún número.");
  if (!confirm("Esto destilda todos los números y vuelve el contador a cero. ¿Seguro?")) return;
  marcados.clear(); descartadosEnRonda.clear(); numeroElegido=null;
  $("#ruleta-numero").textContent="—"; $("#ruleta-etiqueta").textContent="TU NÚMERO"; $("#ruleta-monto").textContent="GirÁ para descubrir cuánto ahorrar"; $("#ruleta-ayuda").textContent="Cuando salga un número, podés aceptarlo o pedir otro.";
  btnGirar.hidden=false; btnOtro.hidden=true; btnOk.hidden=true; btnOtro.disabled=false; btnGirar.disabled=false;
  botones.forEach((b) => {
    b.classList.remove("on", "nuevo");
    b.setAttribute("aria-pressed", "false");
  });
  actualizar();
  await guardar();
});

iniciar(async () => {
  try {
    const datos = await leer("ahorro");
    (datos?.marcados || []).forEach((n) => {
      if (botones.has(n)) {
        marcados.set(n, datos.fechas?.[String(n)] || "");
        const b = botones.get(n);
        b.classList.add("on");
        b.setAttribute("aria-pressed", "true");
      }
    });
  } catch (e) {
    console.error(e);
    toast("No pude cargar tus números. Recargá la página antes de tachar nada.", 5000);
  }
  actualizar();
});
