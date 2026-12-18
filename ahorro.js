import { iniciar, leer, escribir, toast } from "./nube.js";
import { sincronizarRetoEnBalance } from "./integraciones.js";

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
const ctxRuleta = ruletaDisco.getContext("2d");
let rotacionRuleta = 0;
function dibujarRuleta(nums) {
  const ctx=ctxRuleta, size=ruletaDisco.width, center=size/2, radius=size/2-9;
  const oscuro=document.documentElement.dataset.theme==="dark";
  ctx.clearRect(0,0,size,size);
  if(!nums.length){ctx.beginPath();ctx.arc(center,center,radius,0,Math.PI*2);ctx.fillStyle=oscuro?"#293956":"#dce5f5";ctx.fill();ctx.fillStyle=oscuro?"#f0f4ff":"#33415c";ctx.font="bold 32px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("¡Listo!",center,center);return;}
  const step=Math.PI*2/nums.length, palette=oscuro?["#91a9ff","#b2c2ff","#78cdb0","#a9a0ff","#78b8e8","#d0a9ef"]:["#243f91","#4264b8","#6684ce","#8fa7df","#d7e2fb","#b6c8ef"];
  nums.forEach((n,i)=>{const start=-Math.PI/2+i*step,end=start+step;ctx.beginPath();ctx.moveTo(center,center);ctx.arc(center,center,radius,start,end);ctx.closePath();ctx.fillStyle=palette[i%palette.length];ctx.fill();ctx.strokeStyle="rgba(255,255,255,.9)";ctx.lineWidth=nums.length>55?1.2:3;ctx.stroke();const mid=start+step/2,rr=radius*(nums.length>65?.83:.77);ctx.save();ctx.translate(center+Math.cos(mid)*rr,center+Math.sin(mid)*rr);ctx.rotate(mid+Math.PI/2);ctx.fillStyle=oscuro?"#142039":(i%palette.length===4?"#20345f":"#fff");ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="800 "+(nums.length>75?13:nums.length>45?16:nums.length>25?19:23)+"px sans-serif";ctx.fillText(String(n),0,0);ctx.restore();});
  ctx.beginPath();ctx.arc(center,center,34,0,Math.PI*2);ctx.fillStyle=oscuro?"#17243a":"#fff";ctx.fill();ctx.lineWidth=5;ctx.strokeStyle=oscuro?"#52678f":"#d9e2f4";ctx.stroke();ctx.fillStyle=oscuro?"#526fc9":"#243f91";ctx.font="bold 19px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("MF",center,center);
}
dibujarRuleta(Array.from({length:TOTAL},(_,i)=>i+1));
new MutationObserver(()=>dibujarRuleta(Array.from({length:TOTAL},(_,i)=>i+1).filter(x=>!marcados.has(x)&&!descartadosEnRonda.has(x)))).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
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
  dibujarRuleta(opciones);
  const indice=Math.floor(Math.random()*opciones.length);
  const elegido=opciones[indice];
  const segmento=360/opciones.length;
  const centroSegmento=indice*segmento+segmento/2;
  const giroObjetivo=rotacionRuleta+360*5+(360-centroSegmento);
  ruletaDisco.style.transform="rotate("+giroObjetivo+"deg)";
  rotacionRuleta=giroObjetivo;
  window.setTimeout(()=>{descartadosEnRonda.add(elegido); mostrarNumero(elegido); btnOtro.disabled=false; girando=false;},1550);
}
btnGirar.addEventListener("click",girar);
btnOtro.addEventListener("click",()=>{if(!disponibles().length){$("#ruleta-ayuda").textContent="No quedan otros números sin tachar. Podés aceptar este último o dejarlo para después.";return;} numeroElegido=null; girar();});
btnOk.addEventListener("click",async()=>{
  if(numeroElegido===null||marcados.has(numeroElegido)) return;
  const n=numeroElegido; marcados.set(n,hoyISO()); const b=botones.get(n); b.classList.add("on","nuevo"); b.setAttribute("aria-pressed","true");
  descartadosEnRonda.clear(); numeroElegido=null; dibujarRuleta(Array.from({length:TOTAL},(_,i)=>i+1).filter(x=>!marcados.has(x))); actualizar(); await guardar();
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
    await sincronizarRetoEnBalance();
  } catch (e) {
    console.error(e);
    toast("El reto se guardó parcialmente o no pudo sincronizarse con Balance. Revisá la conexión.", 4500);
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
  dibujarRuleta(Array.from({length:TOTAL},(_,i)=>i+1).filter(x=>!marcados.has(x) && !descartadosEnRonda.has(x)));
  actualizar();
  await guardar();
}

$("#reiniciar").addEventListener("click", async () => {
  if (!marcados.size) return toast("Todavía no tachaste ningún número.");
  if (!confirm("Esto destilda todos los números y vuelve el contador a cero. ¿Seguro?")) return;
  marcados.clear(); descartadosEnRonda.clear(); numeroElegido=null; dibujarRuleta(Array.from({length:TOTAL},(_,i)=>i+1)); ruletaDisco.style.transform="rotate(0deg)"; rotacionRuleta=0;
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
  dibujarRuleta(Array.from({length:TOTAL},(_,i)=>i+1).filter(x=>!marcados.has(x)));
  actualizar();
  try { await sincronizarRetoEnBalance(); } catch (e) { console.error("No se pudo sincronizar el reto con Balance:", e); }
});
