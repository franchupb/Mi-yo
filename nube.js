// Capa de datos compartida por todas las páginas.
// - Con Firebase configurado: login + Firestore (users/{uid}/datos/{clave}).
// - Sin configurar: "modo local" con localStorage, para poder probar el sitio.

import { firebaseConfig } from "./firebase-config.js";

const CDN = "https://www.gstatic.com/firebasejs/10.12.2/";
export const modoLocal = !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PEGA");

let fbAuth, fbStore, auth, db;
let usuario = null;
let lecturaFallida = false;
let yaListo = false;

const ERRORES = {
  "auth/invalid-credential": "Email o contraseña incorrectos.",
  "auth/invalid-email": "El email no es válido.",
  "auth/missing-password": "Escribí tu contraseña.",
  "auth/weak-password": "La contraseña tiene que tener al menos 6 caracteres.",
  "auth/email-already-in-use": "Ya existe una cuenta con ese email. Probá con Entrar.",
  "auth/popup-closed-by-user": "Cerraste la ventana de Google antes de terminar.",
  "auth/unauthorized-domain": "Este dominio no está autorizado. Agregalo en Firebase: Authentication > Configuración > Dominios autorizados.",
  "auth/operation-not-allowed": "Ese método de acceso no está activado en Firebase (Authentication > Método de acceso).",
  "auth/network-request-failed": "Sin conexión. Revisá tu internet.",
  "auth/too-many-requests": "Demasiados intentos. Esperá unos minutos.",
};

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
  const [{ initializeApp }, a, f] = await Promise.all([
    import(CDN + "firebase-app.js"),
    import(CDN + "firebase-auth.js"),
    import(CDN + "firebase-firestore.js"),
  ]);
  const app = initializeApp(firebaseConfig);
  fbAuth = a;
  fbStore = f;
  auth = a.getAuth(app);
  db = f.getFirestore(app);
}

function barraUsuario() {
  const c = document.getElementById("usuario");
  if (!c) return;
  c.replaceChildren();
  if (modoLocal) {
    const s = document.createElement("span");
    s.textContent = "Modo local (sin nube)";
    c.append(s);
    return;
  }
  const s = document.createElement("span");
  s.textContent = usuario?.email || "Sesión iniciada";
  const b = document.createElement("button");
  b.className = "btn mini";
  b.type = "button";
  b.textContent = "Salir";
  b.addEventListener("click", async () => {
    await fbAuth.signOut(auth);
    location.reload();
  });
  c.append(s, b);
}

function mostrarLogin() {
  document.body.classList.remove("esperando");
  let capa = document.getElementById("login");
  if (!capa) {
    capa = document.createElement("div");
    capa.id = "login";
    capa.className = "login";
    capa.innerHTML = `
      <form class="login-card" novalidate>
        <h1>mi yo</h1>
        <p>Entrá para ver lo tuyo desde cualquier dispositivo.</p>
        <label>Email<input type="email" name="email" autocomplete="email" required></label>
        <label>Contraseña<input type="password" name="pass" autocomplete="current-password" required></label>
        <p class="error" role="alert"></p>
        <button class="btn primario" type="submit">Entrar</button>
        <button class="btn" type="button" data-a="crear">Crear cuenta</button>
        <button class="btn" type="button" data-a="google">Continuar con Google</button>
        <button class="link" type="button" data-a="reset">Olvidé mi contraseña</button>
      </form>`;
    document.body.append(capa);
    conectarLogin(capa);
  }
  capa.hidden = false;
}

function conectarLogin(capa) {
  const form = capa.querySelector("form");
  const error = capa.querySelector(".error");
  const datos = () => ({ email: form.elements.email.value.trim(), pass: form.elements.pass.value });
  const correr = async (fn) => {
    error.textContent = "";
    try {
      await fn();
    } catch (e) {
      console.error(e);
      error.textContent = ERRORES[e && e.code] || "No se pudo completar. Probá de nuevo.";
    }
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    correr(() => {
      const d = datos();
      return fbAuth.signInWithEmailAndPassword(auth, d.email, d.pass);
    });
  });
  capa.querySelector('[data-a="crear"]').addEventListener("click", () =>
    correr(() => {
      const d = datos();
      return fbAuth.createUserWithEmailAndPassword(auth, d.email, d.pass);
    })
  );
  capa.querySelector('[data-a="google"]').addEventListener("click", () =>
    correr(() => fbAuth.signInWithPopup(auth, new fbAuth.GoogleAuthProvider()))
  );
  capa.querySelector('[data-a="reset"]').addEventListener("click", () =>
    correr(async () => {
      const d = datos();
      if (!d.email) {
        error.textContent = "Escribí tu email arriba y volvé a tocar este botón.";
        return;
      }
      await fbAuth.sendPasswordResetEmail(auth, d.email);
      error.textContent = "Te mandamos un email para restablecer la contraseña.";
    })
  );
}

// Llamar una vez por página. onListo se ejecuta cuando hay sesión (o en modo local).
export async function iniciar(onListo) {
  if (modoLocal) {
    usuario = { uid: "local", email: "" };
    document.body.classList.remove("esperando");
    banner("Modo local: tus datos se guardan solo en este navegador. Pegá tu configuración de Firebase en js/firebase-config.js para guardarlos en la nube.");
    barraUsuario();
    await onListo(usuario);
    return;
  }
  try {
    await cargarFirebase();
  } catch (e) {
    console.error(e);
    document.body.classList.remove("esperando");
    banner("No se pudo cargar Firebase. Revisá tu conexión y recargá la página.");
    return;
  }
  fbAuth.onAuthStateChanged(auth, async (u) => {
    if (!u) {
      usuario = null;
      mostrarLogin();
      return;
    }
    usuario = u;
    const capa = document.getElementById("login");
    if (capa) capa.hidden = true;
    document.body.classList.remove("esperando");
    barraUsuario();
    if (!yaListo) {
      yaListo = true;
      await onListo(u);
    }
  });
}

export async function leer(clave) {
  if (modoLocal) {
    const t = localStorage.getItem("miyo_" + clave);
    return t ? JSON.parse(t) : null;
  }
  try {
    const s = await fbStore.getDoc(fbStore.doc(db, "users", usuario.uid, "datos", clave));
    return s.exists() ? s.data() : null;
  } catch (e) {
    lecturaFallida = true; // así no se pisa lo que hay en la nube con una pantalla vacía
    throw e;
  }
}

export async function escribir(clave, datos) {
  const limpio = JSON.parse(JSON.stringify(datos)); // Firestore no acepta undefined
  if (modoLocal) {
    localStorage.setItem("miyo_" + clave, JSON.stringify(limpio));
    return;
  }
  if (lecturaFallida) throw new Error("No se pudieron leer tus datos; no se guarda para no pisarlos.");
  await fbStore.setDoc(fbStore.doc(db, "users", usuario.uid, "datos", clave), limpio);
}
