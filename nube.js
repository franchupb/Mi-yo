// Capa de datos compartida: Firebase Firestore sin pantalla de autenticación.
// IMPORTANTE: el acceso a Firestore queda público mientras las reglas permitan
// leer y escribir sin identidad. No guardar información sensible aquí.

import { firebaseConfig } from "./firebase-config.js";

const CDN = "https://www.gstatic.com/firebasejs/10.12.2/";
let fbStore, db;
let lecturaFallida = false;
let yaListo = false;
let cargaFirebase;

export function toast(texto, ms = 2400) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const t = document.createElement("div");
  t.className = "toast";
  t.setAttribute("role", "status");
  t.textContent = texto;
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

function banner(texto) {
  const b = document.createElement("div");
  b.className = "aviso";
  b.textContent = texto;
  const main = document.querySelector("main");
  if (main) main.prepend(b);
}

async function cargarFirebase() {
  if (cargaFirebase) return cargaFirebase;
  cargaFirebase = (async () => {
    const [{ initializeApp, getApps, getApp }, f] = await Promise.all([
      import(CDN + "firebase-app.js"),
      import(CDN + "firebase-firestore.js"),
    ]);
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    fbStore = f;
    db = f.getFirestore(app);
  })();
  return cargaFirebase;
}

// Inicializa la nube y ejecuta la carga inicial una sola vez por página.
export async function iniciar(onListo) {
  if (yaListo) return;
  document.body.classList.add("esperando");
  try {
    await cargarFirebase();
    document.body.classList.remove("esperando");
    const usuario = { uid: "sin-autenticacion" };
    const c = document.getElementById("usuario");
    if (c) {
      c.replaceChildren();
      const s = document.createElement("span");
      s.textContent = "Datos sincronizados en la nube";
      c.append(s);
    }
    await onListo(usuario);
    if (lecturaFallida) throw new Error("Una o más lecturas de Firestore fallaron durante la carga inicial.");
    yaListo = true;
  } catch (e) {
    console.error(e);
    document.body.classList.remove("esperando");
    lecturaFallida = true;
    const codigo = e?.code ? " Código: " + e.code + "." : "";
    const detalle = e?.message ? " Detalle: " + String(e.message).slice(0, 180) : "";
    banner("No se pudo completar la carga de Firebase. Revisá la conexión y las reglas de Firestore; no se modificaron tus datos." + codigo + detalle);
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn secundario";
    retry.textContent = "Reintentar conexión";
    retry.addEventListener("click", () => { bannerRetry(retry, onListo); });
    document.querySelector("main")?.prepend(retry);
  }
}

async function bannerRetry(button, onListo) {
  button.disabled = true;
  button.textContent = "Conectando…";
  lecturaFallida = false;
  cargaFirebase = null;
  yaListo = false;
  document.querySelectorAll(".aviso").forEach(x => x.remove());
  button.remove();
  await iniciar(onListo);
}

export async function leer(clave) {
  await cargarFirebase();
  try {
    const s = await fbStore.getDoc(fbStore.doc(db, "datos", clave));
    return s.exists() ? s.data() : null;
  } catch (e) {
    lecturaFallida = true;
    throw e;
  }
}

export async function escribir(clave, datos) {
  await cargarFirebase();
  const limpio = JSON.parse(JSON.stringify(datos));
  if (lecturaFallida) throw new Error("No se pudieron leer tus datos; no se guarda para evitar sobrescribirlos.");
  await fbStore.setDoc(fbStore.doc(db, "datos", clave), limpio);
}
