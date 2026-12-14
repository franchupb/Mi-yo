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
  marcados.clear();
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
