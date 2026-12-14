# mi yo

Sitio personal con tres partes: portada, calendario completo y reto de ahorro del 1 al 100 (cada número x $200).
Los datos se guardan en Firebase (Firestore) y cada persona ve solo lo suyo.

## Estructura

```
public/
  index.html        portada
  calendario.html   calendario
  ahorro.html       reto de ahorro
  css/estilos.css   estilos de todo el sitio
  js/firebase-config.js   AQUÍ van tus claves de Firebase
  js/nube.js        login y lectura/escritura en la nube
firestore.rules     reglas de seguridad de Firestore
firebase.json       configuración de Firebase Hosting
.github/workflows/pages.yml   publicación automática en GitHub Pages
```

## 1. Probarlo en tu compu (modo local)

Los módulos JS no funcionan abriendo el archivo con doble clic. Servilo así:

```
npx serve public
```

Mientras `firebase-config.js` tenga "PEGA_AQUI...", el sitio guarda en el navegador (modo local).

## 2. Conectar Firebase

1. En la consola de Firebase, abrí tu proyecto.
2. **Authentication > Método de acceso**: activá *Correo/contraseña* y *Google*.
3. **Authentication > Configuración > Dominios autorizados**: agregá `TU_USUARIO.github.io` (y `localhost` si no está).
4. **Firestore Database**: creala si todavía no existe.
5. **Configuración del proyecto > Tus apps > Web**: copiá el bloque `firebaseConfig` y pegalo en `public/js/firebase-config.js`.
6. Subí las reglas nuevas (las anteriores bloqueaban todo):

```
npm install -g firebase-tools
firebase login
firebase use --add          # elegí tu proyecto
firebase deploy --only firestore:rules
```

## 3. Publicar

**GitHub Pages**
1. Subí esta carpeta a un repositorio (por ejemplo `mi-yo`) en la rama `main`.
2. En el repositorio: **Settings > Pages > Source: GitHub Actions**.
3. Cada vez que hagas push, se publica sola en `https://TU_USUARIO.github.io/mi-yo/`.

**Firebase Hosting** (alternativa o extra)
```
firebase deploy --only hosting
```

## Cómo agregar otra página

1. Copiá `ahorro.html` con otro nombre y cambiá el contenido.
2. Agregá el link en el `<nav>` de todas las páginas.
3. Para guardar datos: `import { iniciar, leer, escribir } from "./nube.js"` y usá `leer("miClave")` / `escribir("miClave", objeto)`.
