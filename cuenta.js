import { iniciar, leer, toast } from "./nube.js";
const $=s=>document.querySelector(s);
const claves=["calendario","ahorro","horarios","materias","filmoteca","notas","fechas","compras","viajes","objetivos-ahorro","biblioteca","academico"];
$("#settings-theme").addEventListener("click",()=>document.querySelector("#theme-toggle")?.click());
function estadoAvisos(){
 const p=("Notification" in window)?Notification.permission:"unsupported";
 $("#notification-status").textContent=p==="granted"?"Notificaciones permitidas":p==="denied"?"Notificaciones bloqueadas en el navegador":p==="unsupported"?"Este navegador no admite notificaciones":"Notificaciones sin activar";
 $("#enable-notifications").textContent=p==="granted"?"Notificaciones activadas":"Activar notificaciones";
}
$("#enable-notifications").addEventListener("click",async()=>{
 if(!("Notification" in window)){toast("Este navegador no admite notificaciones.");return;}
 const p=await Notification.requestPermission();estadoAvisos();toast(p==="granted"?"Notificaciones activadas.":"No se otorgó permiso para las notificaciones.");
});
$("#download-backup").addEventListener("click",async()=>{
 const button=$("#download-backup"),status=$("#backup-status");button.disabled=true;status.textContent="Preparando la copia de seguridad…";
 try{
  const respaldo={aplicacion:"My Franchupb",version:1,fechaExportacion:new Date().toISOString(),datos:{}};
  for(const key of claves)respaldo.datos[key]=await leer(key);
  const blob=new Blob([JSON.stringify(respaldo,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="my-franchupb-respaldo-"+new Date().toISOString().slice(0,10)+".json";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);
  status.textContent="Respaldo descargado correctamente.";toast("Copia de seguridad lista.");
 }catch(e){console.error(e);status.textContent="No se pudo crear el respaldo. Revisá tu conexión.";toast("Error al descargar el respaldo.",3500);}
 finally{button.disabled=false;}
});
iniciar(async()=>{$("#cloud-status").textContent=navigator.onLine?"Conectado a Firestore":"Sin conexión";$("#cloud-status").dataset.state=navigator.onLine?"online":"offline";});
window.addEventListener("myfranchupb:sync",e=>{const el=$("#cloud-status");if(!el)return;const s=e.detail.estado;el.dataset.state=s;el.textContent=s==="online"?"Conectado a Firestore":s==="offline"?"Sin conexión":s==="saving"?"Guardando cambios…":s==="error"?"Error de sincronización":"Sincronizado";});
window.addEventListener("online",()=>{$("#cloud-status").textContent="Conexión disponible";$("#cloud-status").dataset.state="online";});
window.addEventListener("offline",()=>{$("#cloud-status").textContent="Sin conexión";$("#cloud-status").dataset.state="offline";});
estadoAvisos();
