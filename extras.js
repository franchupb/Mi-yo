import { iniciar, leer, escribir, toast } from "./nube.js";
const $=s=>document.querySelector(s),id=()=>globalThis.crypto?.randomUUID?.()||"x-"+Date.now()+"-"+Math.random().toString(36).slice(2);
const safeDate=s=>s?new Date(s+"T12:00:00"):null,fmt=s=>s?new Intl.DateTimeFormat("es-AR",{day:"2-digit",month:"short",year:"numeric"}).format(safeDate(s)):"Sin fecha";
const peso=n=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(Number(n)||0);
let exams=[],resources=[],trips=[],goals=[],buys=[],materias=[],calendar=[],saving={},visitedCountries=[],visitedProvinces=[],places=[],editingBuyId=null;
let travelMap=null,travelGeoLayer=null,travelMarkers=null,travelMode="world",argentinaMap=null,provinceGeoLayer=null;
const WORLD_GEOJSON="https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries-110m.geojson";
const PROVINCES_GEOJSON_SOURCES=[
 "https://api.argentinadatos.com/v1/geo/provincias",
 "https://apis.datos.gob.ar/georef/api/v2.0/provincias.geojson",
 "https://apis.datos.gob.ar/georef/api/provincias.geojson"
];
const normGeo=s=>String(s||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLocaleLowerCase("es").trim();
function validWebUrl(value){const raw=clean(value);if(!raw)return "";try{const candidate=/^https?:\/\//i.test(raw)?raw:"https://"+raw;const u=new URL(candidate);return (u.protocol==="https:"||u.protocol==="http:")&&u.hostname.includes(".")?u.href:"";}catch{return "";}}
function clean(v){return String(v??"").trim();}
async function save(key,data){await escribir(key,data);}
function empty(box,msg){if(!box.children.length){const p=document.createElement("p");p.className="extra-empty";p.textContent=msg;box.append(p);}}
function row(box,title,meta,onDelete,extra){const el=document.createElement("article");el.className="extra-item";const main=document.createElement("main"),strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=title;small.textContent=meta||"";main.append(strong,small);if(extra)main.append(extra);if(typeof onDelete==="function"){const b=document.createElement("button");b.className="btn mini";b.type="button";b.textContent="Eliminar";b.addEventListener("click",onDelete);el.append(main,b);}else el.append(main);box.append(el);}
function pct(a,b){return b>0?Math.min(100,Math.round(a/b*100)):0;}
async function loadAcademic(){const d=await leer("materias");materias=Array.isArray(d)?d:(d?.materias||[]);const approved=materias.filter(x=>x.estado==="promocionada").length;$("#ac-total").textContent=materias.length;$("#ac-aprobadas").textContent=approved;const notes=exams.filter(x=>x.nota!==null&&x.nota!==undefined&&x.nota!=="").map(x=>Number(x.nota)).filter(Number.isFinite);$("#ac-promedio").textContent=notes.length?(notes.reduce((a,b)=>a+b,0)/notes.length).toFixed(2).replace(".",","):"—";const p=pct(approved,materias.length);$("#ac-bar").style.width=p+"%";$("#ac-progreso").textContent=p+"% de avance · "+approved+" de "+materias.length+" materias promocionadas.";}
function renderExams(){const box=$("#exam-list");box.replaceChildren();[...exams].sort((a,b)=>(a.fecha||"").localeCompare(b.fecha||"")).forEach(x=>row(box,x.materia,x.tipo+" · "+fmt(x.fecha)+(x.nota!==""&&x.nota!=null?" · Nota: "+x.nota:"")+(x.detalle?" · "+x.detalle:""),async()=>{if(!confirm("¿Eliminar este registro de examen?"))return;exams=exams.filter(y=>y.id!==x.id);await save("academico",{examenes:exams});renderExams();await loadAcademic();}));empty(box,"Todavía no registraste exámenes.");}
function renderResources(){const box=$("#library-list");box.replaceChildren();resources.forEach(x=>{const meta=x.tipo+" · "+x.estado+(x.url?" · "+x.url:"")+(x.detalle?" · "+x.detalle:"");row(box,x.titulo,meta,async()=>{if(!confirm("¿Eliminar este recurso?"))return;resources=resources.filter(y=>y.id!==x.id);await save("biblioteca",{items:resources});renderResources();});});empty(box,"Tu biblioteca está vacía.");}
function renderTrips(){const box=$("#trip-list");box.replaceChildren();trips.forEach(x=>row(box,x.nombre,x.tipo+" · "+fmt(x.fecha)+(x.ubicacion?" · "+x.ubicacion:"")+(x.detalle?" · "+x.detalle:""),async()=>{if(!confirm("¿Eliminar este viaje?"))return;const previous=trips;trips=trips.filter(y=>y.id!==x.id);try{await persistTravel();renderTrips();}catch(err){trips=previous;toast("No se pudo eliminar el viaje.");}}));empty(box,"Todavía no guardaste viajes.");}
function updateTravelCounters(){
 $("#visited-country-count").textContent=visitedCountries.length;
 $("#visited-province-count").textContent=visitedProvinces.length;
 $("#saved-place-count").textContent=places.length;
 $("#visited-country-list").textContent=visitedCountries.length?[...visitedCountries].sort((a,b)=>a.localeCompare(b,"es")).join(" · "):"Todavía no marcaste países.";
 $("#visited-province-list").textContent=visitedProvinces.length?[...visitedProvinces].sort((a,b)=>a.localeCompare(b,"es")).join(" · "):"Todavía no marcaste provincias.";
}
async function persistTravel(){await escribir("viajes",{items:trips,visitedCountries,visitedProvinces,places});updateTravelCounters();}
function provinceName(feature){const p=feature?.properties||{};const raw=p.nombre||p.name||p.NOMBRE||p.nam||p.NAM||p.name_1||p.provincia||p.nombre_provincia||p.provinciaNombre||p.provincia_nombre||p.NAM_1||"";return String(raw||"").replace(/^Provincia de /i,"").replace(/^Ciudad Autónoma de Buenos Aires$/i,"Ciudad Autónoma de Buenos Aires");}
function countryName(feature){const p=feature?.properties||{};return String(p.name||p.NAME||p.ADMIN||p.admin||p.name_en||p.NAME_EN||"");}
function mapStyle(visited){return {color:visited?"#ffffff":"#8996aa",weight:visited?1.3:.65,opacity:.95,fillColor:visited?"#6e83d8":"#b9c5d5",fillOpacity:visited?.78:.28};}
function setMapMode(mode){
 travelMode=mode;
 ["world","places"].forEach(k=>$("#map-"+k).classList.toggle("active",k===mode));
 if(!travelMap)return;
 if(travelGeoLayer){travelMap.removeLayer(travelGeoLayer);travelGeoLayer=null;}
 if(travelMarkers){travelMap.removeLayer(travelMarkers);travelMarkers=null;}
 if(mode==="world")loadWorldMap();
 if(mode==="places")showSavedPlaces();
 setTimeout(()=>travelMap.invalidateSize(),120);
}
async function initTravelMap(){
 if(!window.L||!$("#travel-map")){$("#map-help").textContent="No se pudo cargar el motor del mapa. Revisá la conexión y volvé a intentarlo.";return;}
 if(travelMap)return;
 travelMap=L.map("travel-map",{scrollWheelZoom:false,preferCanvas:true}).setView([-25,-20],2);
 travelMap.on("click",event=>{if(travelMode!=="places")return;$("#place-form").elements.lat.value=event.latlng.lat.toFixed(6);$("#place-form").elements.lng.value=event.latlng.lng.toFixed(6);toast("Coordenadas cargadas en el formulario.");});
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(travelMap);
 travelMarkers=L.layerGroup().addTo(travelMap);
 await loadWorldMap();
 setTimeout(()=>travelMap.invalidateSize(),250);
}
async function loadWorldMap(){
 $("#map-help").textContent="Tocá los países para marcarlos o desmarcarlos. Seleccioná Argentina para abrir el mapa de provincias.";
 try{
  const response=await fetch(WORLD_GEOJSON);if(!response.ok)throw new Error("No se pudo descargar el mapa mundial.");
  const data=await response.json();
  travelGeoLayer=L.geoJSON(data,{style:f=>mapStyle(visitedCountries.some(x=>normGeo(x)===normGeo(countryName(f)))),onEachFeature:(feature,layer)=>{
   const name=countryName(feature);if(!name)return;
   layer.bindTooltip(name,{sticky:true});
   layer.on("click",async()=>{
    const key=visitedCountries.find(x=>normGeo(x)===normGeo(name));
    const old=[...visitedCountries];
    visitedCountries=key?visitedCountries.filter(x=>x!==key):[...visitedCountries,name];
    try{await persistTravel();layer.setStyle(mapStyle(!key));toast(key?"País quitado de visitados: "+name:"País agregado a visitados: "+name);}
    catch(err){visitedCountries=old;layer.setStyle(mapStyle(!!key));toast("No se pudo guardar el cambio del mapa.");}
   });
  }}).addTo(travelMap);
  travelMap.fitBounds(travelGeoLayer.getBounds(),{padding:[8,8]});
 }catch(error){console.error(error);$("#map-help").textContent="No se pudo cargar el mapa mundial. Podés volver a intentar cambiando de pestaña.";}
}
async function initProvinceMap(){
 const help=$("#province-map-help");
 if(!window.L||!$("#argentina-map")){help.textContent="No se pudo cargar el motor del mapa provincial.";return;}
 if(argentinaMap)return;
 argentinaMap=L.map("argentina-map",{scrollWheelZoom:false,preferCanvas:true}).setView([-38.5,-63.5],4);
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(argentinaMap);
 help.textContent="Cargando límites oficiales de las 23 provincias y CABA…";
 try{
  let data=null,lastError=null,sourceUsed="";
  for(const source of PROVINCES_GEOJSON_SOURCES){
   try{
    const response=await fetch(source,{cache:"no-cache"});
    if(!response.ok)throw new Error("HTTP "+response.status+" en "+source);
    const candidate=await response.json();
    if(candidate?.type!=="FeatureCollection"||!Array.isArray(candidate.features)||candidate.features.length<20)throw new Error("GeoJSON incompleto o con formato inesperado en "+source);
    data=candidate;sourceUsed=source;break;
   }catch(sourceError){lastError=sourceError;console.warn("Fuente provincial no disponible:",sourceError);}
  }
  if(!data)throw lastError||new Error("No se encontró una fuente de polígonos provinciales.");
  console.info("Mapa provincial cargado desde:",sourceUsed);
  provinceGeoLayer=L.geoJSON(data,{
   style:f=>mapStyle(visitedProvinces.some(x=>normGeo(x)===normGeo(provinceName(f)))),
   onEachFeature:(feature,layer)=>{
    const name=provinceName(feature);if(!name)return;
    layer.bindTooltip(name,{sticky:true});
    layer.on("click",async()=>{
     const key=visitedProvinces.find(x=>normGeo(x)===normGeo(name)),old=[...visitedProvinces];
     visitedProvinces=key?visitedProvinces.filter(x=>x!==key):[...visitedProvinces,name];
     try{await persistTravel();layer.setStyle(mapStyle(!key));help.textContent=key?"Provincia desmarcada: "+name:"Provincia marcada como visitada: "+name;}
     catch(err){visitedProvinces=old;layer.setStyle(mapStyle(!!key));toast("No se pudo guardar la provincia.");}
    });
   }
  }).addTo(argentinaMap);
  argentinaMap.fitBounds(provinceGeoLayer.getBounds(),{padding:[14,14]});
  help.textContent="Tocá una provincia para marcarla o desmarcarla. Incluye CABA.";
 }catch(error){
  console.error("Error cargando provincias argentinas:",error);
  help.textContent="No se pudo descargar el mapa provincial desde las fuentes disponibles. Revisá la conexión y recargá la página.";
 }
 setTimeout(()=>argentinaMap.invalidateSize(),200);
}
function showSavedPlaces(){
 $("#map-help").textContent="Tus favoritos aparecen con estrella y los lugares deseados con un corazón. Seleccioná un marcador para ver por qué lo guardaste.";
 travelMarkers=L.layerGroup().addTo(travelMap);
 const bounds=[];
 places.forEach(p=>{
  const marker=L.marker([Number(p.lat),Number(p.lng)]).addTo(travelMarkers);
  marker.bindPopup("<strong>"+escapeMapText(p.nombre)+"</strong><br>"+(p.tipo==="favorito"?"⭐ Favorito":"♡ Quiero conocer")+"<br>"+escapeMapText(p.motivo||"Sin motivo agregado"));
  bounds.push([Number(p.lat),Number(p.lng)]);
 });
 if(bounds.length)travelMap.fitBounds(bounds,{padding:[30,30],maxZoom:12});else travelMap.setView([-34.6,-58.4],4);
}
function escapeMapText(v){return String(v||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderPlaces(){
 const box=$("#place-list");box.replaceChildren();
 places.forEach(p=>{
  const extra=document.createElement("div");extra.className="extra-note";extra.textContent=(p.tipo==="favorito"?"⭐ Favorito":"♡ Deseado")+" · "+Number(p.lat).toFixed(5)+", "+Number(p.lng).toFixed(5)+(p.motivo?" · "+p.motivo:"");
  row(box,p.nombre,extra.textContent,async()=>{if(!confirm("¿Eliminar este lugar guardado?"))return;const old=places;places=places.filter(x=>x.id!==p.id);try{await persistTravel();renderPlaces();if(travelMode==="places")setMapMode("places");}catch(err){places=old;toast("No se pudo eliminar el lugar.");}},extra);
 });
 empty(box,"Todavía no guardaste lugares favoritos o deseados.");
 updateTravelCounters();
}
$("#map-world").addEventListener("click",()=>setMapMode("world"));
$("#map-places").addEventListener("click",()=>setMapMode("places"));
$("#place-form").addEventListener("submit",async e=>{
 e.preventDefault();const f=e.currentTarget.elements,lat=Number(f.lat.value),lng=Number(f.lng.value);
 if(!Number.isFinite(lat)||lat< -90||lat>90||!Number.isFinite(lng)||lng< -180||lng>180)return toast("Revisá las coordenadas: latitud −90 a 90 y longitud −180 a 180.");
 const item={id:id(),nombre:clean(f.nombre.value),tipo:f.tipo.value,lat,lng,motivo:clean(f.motivo.value),createdAt:Date.now()};
 places.push(item);try{await persistTravel();e.currentTarget.reset();renderPlaces();setMapMode("places");toast("Lugar guardado en tu mapa.");}catch(err){places=places.filter(x=>x.id!==item.id);toast("No se pudo guardar el lugar.");}
});
function renderGoals(){const box=$("#goal-list");box.replaceChildren();goals.forEach(x=>{const wrap=document.createElement("div"),meter=document.createElement("div"),bar=document.createElement("span"),line=document.createElement("small");wrap.className="extra-note";meter.className="extra-meter";bar.style.width=pct(x.ahorrado,x.meta)+"%";meter.append(bar);line.textContent=peso(x.ahorrado)+" de "+peso(x.meta)+" · "+pct(x.ahorrado,x.meta)+"%";wrap.append(meter,line);row(box,x.nombre,"Meta: "+peso(x.meta)+(x.fecha?" · "+fmt(x.fecha):""),async()=>{if(!confirm("¿Eliminar este objetivo?"))return;goals=goals.filter(y=>y.id!==x.id);await save("objetivos-ahorro",{items:goals});renderGoals();},wrap);});empty(box,"Todavía no creaste objetivos de ahorro.");}
function renderBuys(){
 const box=$("#buy-list");box.replaceChildren();
 buys.forEach(x=>{
  const extra=document.createElement("div");extra.className="buy-preview";
  const photo=validWebUrl(x.foto);
  if(photo){const img=document.createElement("img");img.src=photo;img.alt="Foto de "+x.nombre;img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();extra.append(img);}
  const details=document.createElement("div");details.className="buy-links";
  const edit=document.createElement("button");edit.type="button";edit.className="btn mini";edit.textContent="Editar";
  edit.addEventListener("click",()=>{editingBuyId=x.id;const form=$("#buy-form"),f=form.elements;f.nombre.value=x.nombre||"";f.tipo.value=x.tipo||"Necesito";f.precio.value=x.precio||"";f.prioridad.value=x.prioridad||"Normal";f.foto.value=x.foto||"";f.compra.value=x.compra||"";form.querySelector('button[type="submit"]').textContent="Guardar cambios";form.scrollIntoView({behavior:"smooth",block:"center"});f.nombre.focus();});
  details.append(edit);
  const product=validWebUrl(x.compra);
  if(product){const link=document.createElement("a");link.href=product;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Ver dónde comprar ↗";details.append(link);}
  const toggle=document.createElement("button");toggle.type="button";toggle.className="btn mini";toggle.textContent=x.comprado?"Marcar pendiente":"Marcar comprado";
  toggle.addEventListener("click",async()=>{const previous=x.comprado;x.comprado=!previous;try{await save("compras",{items:buys});renderBuys();}catch(err){x.comprado=previous;toast("No se pudo actualizar el artículo.");}});
  details.append(toggle);extra.append(details);
  row(box,x.nombre,x.tipo+" · "+x.prioridad+(x.precio?" · "+peso(x.precio):"")+(x.comprado?" · Comprado":""),async()=>{if(!confirm("¿Eliminar este artículo?"))return;const previous=buys;buys=buys.filter(y=>y.id!==x.id);try{await save("compras",{items:buys});if(editingBuyId===x.id){editingBuyId=null;$("#buy-form").reset();$("#buy-form").querySelector('button[type="submit"]').textContent="＋ Agregar artículo";}renderBuys();}catch(err){buys=previous;toast("No se pudo eliminar el artículo.");}},extra);
 });
 empty(box,"No hay artículos en tu lista.");
}
function renderReminders(){const box=$("#reminder-list");box.replaceChildren();const now=new Date(),items=[];for(const e of calendar){if(!e.fecha)continue;const d=safeDate(e.fecha);if(d>=new Date(now.getFullYear(),now.getMonth(),now.getDate()))items.push({date:d,title:e.titulo||"Evento",type:"Evento"});}for(const e of exams){if(!e.fecha)continue;const d=safeDate(e.fecha);if(d>=new Date(now.getFullYear(),now.getMonth(),now.getDate()))items.push({date:d,title:e.materia+" · "+e.tipo,type:"Examen"});}items.sort((a,b)=>a.date-b.date).slice(0,12).forEach(x=>row(box,x.title,x.type+" · "+fmt(x.date.toISOString().slice(0,10)),()=>toast("Editá o eliminá este elemento desde su sección de origen.")));empty(box,"No hay eventos ni exámenes próximos.");}
$("#exam-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget.elements,item={id:id(),materia:clean(f.materia.value),tipo:f.tipo.value,fecha:f.fecha.value,nota:f.nota.value===""?null:Number(f.nota.value),detalle:clean(f.detalle.value),createdAt:Date.now()};if(item.nota!==null&&(item.nota<1||item.nota>10))return toast("La nota debe estar entre 1 y 10.");exams.push(item);try{await save("academico",{examenes:exams});e.currentTarget.reset();renderExams();await loadAcademic();renderReminders();toast("Examen guardado.");}catch(err){exams=exams.filter(x=>x.id!==item.id);toast("No se pudo guardar el examen. "+(err.code||""),4000);}});
$("#library-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget.elements,item={id:id(),titulo:clean(f.titulo.value),tipo:f.tipo.value,estado:f.estado.value,url:clean(f.url.value),detalle:clean(f.detalle.value),updatedAt:Date.now()};resources.push(item);try{await save("biblioteca",{items:resources});e.currentTarget.reset();renderResources();toast("Recurso agregado.");}catch(err){resources=resources.filter(x=>x.id!==item.id);toast("No se pudo guardar el recurso.",3500);}});
$("#trip-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget.elements,item={id:id(),nombre:clean(f.nombre.value),tipo:f.tipo.value,fecha:f.fecha.value,ubicacion:clean(f.ubicacion.value),detalle:clean(f.detalle.value)};trips.push(item);try{await persistTravel();e.currentTarget.reset();renderTrips();toast("Viaje guardado.");}catch(err){trips=trips.filter(x=>x.id!==item.id);toast("No se pudo guardar.",3500);}});
$("#goal-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget.elements,item={id:id(),nombre:clean(f.nombre.value),meta:Number(f.meta.value),ahorrado:Number(f.ahorrado.value)||0,fecha:f.fecha.value};if(item.meta<=0||item.ahorrado<0)return toast("Revisá los montos ingresados.");goals.push(item);try{await save("objetivos-ahorro",{items:goals});e.currentTarget.reset();renderGoals();toast("Objetivo creado.");}catch(err){goals=goals.filter(x=>x.id!==item.id);toast("No se pudo guardar el objetivo.");}});
$("#buy-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const form=e.currentTarget,f=form.elements,button=form.querySelector('button[type="submit"]');
 const nombre=clean(f.nombre.value),fotoRaw=clean(f.foto.value),compraRaw=clean(f.compra.value);
 const foto=validWebUrl(fotoRaw),compra=validWebUrl(compraRaw);
 if(!nombre)return toast("Escribí el nombre del artículo.");
 if(fotoRaw&&!foto)return toast("El enlace de la foto no parece válido. Pegá una dirección web o agregá https://.",4000);
 if(compraRaw&&!compra)return toast("El enlace de compra no parece válido. Pegá una dirección web o agregá https://.",4000);
 const previous=[...buys],old=editingBuyId?buys.find(x=>x.id===editingBuyId):null;
 const item={id:old?.id||id(),nombre,tipo:f.tipo.value,precio:Number(f.precio.value)||0,prioridad:f.prioridad.value,foto,compra,comprado:old?.comprado||false,createdAt:old?.createdAt||Date.now(),updatedAt:Date.now()};
 buys=old?buys.map(x=>x.id===old.id?item:x):[...buys,item];
 if(button){button.disabled=true;button.textContent="Guardando…";}
 try{
  await save("compras",{items:buys});
  editingBuyId=null;form.reset();renderBuys();if(button)button.textContent="＋ Agregar artículo";
  toast(old?"Artículo actualizado correctamente.":"Artículo guardado correctamente.");
 }catch(err){
  buys=previous;console.error("Error guardando artículo en Firestore:",err);
  const detail=[err?.code,err?.message].filter(Boolean).join(" · ");
  toast("No se pudo guardar el artículo"+(detail?": "+detail:"."),6500);
 }finally{if(button){button.disabled=false;button.textContent=editingBuyId?"Guardar cambios":"＋ Agregar artículo";}}
});
function notifyDue(){
 if(!("Notification" in window)||Notification.permission!=="granted")return;
 const today=new Date(),iso=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");
 const due=[...calendar.filter(x=>x.fecha===iso).map(x=>({id:x.id||x.titulo,title:x.titulo||"Evento",body:"Tenés un evento agendado para hoy."})),...exams.filter(x=>x.fecha===iso).map(x=>({id:x.id,title:x.materia+" · "+x.tipo,body:"Hoy tenés una fecha de examen."}))];
 due.forEach(x=>{const key="myFranchupb-notified-"+iso+"-"+x.id;if(localStorage.getItem(key))return;try{new Notification(x.title,{body:x.body,tag:key});localStorage.setItem(key,"1");}catch(err){console.warn("Notificación no disponible",err);}});
}
$("#enable-notifications").addEventListener("click",async()=>{if(!("Notification" in window))return toast("Este navegador no admite notificaciones.");const p=await Notification.requestPermission();toast(p==="granted"?"Avisos habilitados. Recordá que el sitio debe permanecer abierto.":"No se habilitaron los avisos.");});
$("#accent-color").addEventListener("input",e=>{document.documentElement.style.setProperty("--azul",e.target.value);localStorage.setItem("myFranchupb-accent",e.target.value);});
$("#reset-accent").addEventListener("click",()=>{document.documentElement.style.removeProperty("--azul");localStorage.removeItem("myFranchupb-accent");$("#accent-color").value="#667eea";});
const savedAccent=localStorage.getItem("myFranchupb-accent");if(savedAccent&&/^#[0-9a-f]{6}$/i.test(savedAccent)){document.documentElement.style.setProperty("--azul",savedAccent);$("#accent-color").value=savedAccent;}
iniciar(async()=>{const [a,b,c,d,bu,cal,sa,film]=await Promise.all([leer("academico"),leer("biblioteca"),leer("viajes"),leer("objetivos-ahorro"),leer("compras"),leer("calendario"),leer("ahorro"),leer("filmoteca")]);exams=Array.isArray(a?.examenes)?a.examenes:[];resources=Array.isArray(b?.items)?b.items:[];trips=Array.isArray(c?.items)?c.items:[];visitedCountries=Array.isArray(c?.visitedCountries)?c.visitedCountries:[];visitedProvinces=Array.isArray(c?.visitedProvinces)?c.visitedProvinces:[];places=Array.isArray(c?.places)?c.places:[];goals=Array.isArray(d?.items)?d.items:[];buys=Array.isArray(bu?.items)?bu.items:[];calendar=Array.isArray(cal?.eventos)?cal.eventos:[];saving=sa||{};const thisYear=new Date().getFullYear();const library=Array.isArray(film?.library)?film.library:[];const completed=library.filter(x=>Number(x.completedAt)>0&&new Date(Number(x.completedAt)).getFullYear()===thisYear).length;const promoted=materias.filter(x=>x.estado==="promocionada"&&Number(x.promocionadaAt)>0&&new Date(Number(x.promocionadaAt)).getFullYear()===thisYear).length;$("#year-films").textContent=completed;$("#year-subjects").textContent=promoted;await loadAcademic();renderExams();renderResources();renderTrips();renderGoals();renderBuys();renderReminders();renderPlaces();notifyDue();setInterval(notifyDue,60000);await initTravelMap();await initProvinceMap();$("#saving-count").textContent=(saving.marcados||[]).length;$("#saving-total").textContent=peso((saving.marcados||[]).reduce((s,n)=>s+n*200,0));});
