import { iniciar, leer, escribir, toast } from "./nube.js";
const $=s=>document.querySelector(s);
const API_KEY_KEY="myFranchupb_tmdb_v3_key";
const API="https://api.themoviedb.org/3";
const IMG="https://image.tmdb.org/t/p/";
let apiKey=localStorage.getItem(API_KEY_KEY)||"",library=[],activeType="all",activeFilter="all";
const genres={movie:[],tv:[]};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function poster(path,size="w342"){return path?IMG+size+path:"";}
async function api(path,params={}){if(!apiKey)throw Error("Falta configurar la clave de TMDB.");const url=new URL(API+path);url.searchParams.set("api_key",apiKey);url.searchParams.set("language",params.language||"es-ES");for(const [k,v] of Object.entries(params))if(k!=="language"&&v!==undefined&&v!==null)url.searchParams.set(k,v);const res=await fetch(url);if(!res.ok){if(res.status===401)throw Error("La clave de TMDB no es válida. Revisá la configuración.");if(res.status===429)throw Error("Se alcanzó el límite temporal de consultas. Probá más tarde.");throw Error("No se pudieron obtener los datos ("+res.status+").");}return res.json();}
async function ensureKey(){if(apiKey)return true;const key=prompt("Para buscar automáticamente películas, series, imágenes y episodios, pegá tu clave API de TMDB. Se guardará solo en este navegador, no en Firestore ni en GitHub.");if(!key?.trim())return false;apiKey=key.trim();localStorage.setItem(API_KEY_KEY,apiKey);try{await api("/configuration");return true;}catch(e){apiKey="";localStorage.removeItem(API_KEY_KEY);toast(e.message,4000);return false;}}
function year(item,type){const d=type==="movie"?item.release_date:item.first_air_date;return d?d.slice(0,4):"Año no disponible";}
function title(item,type){return type==="movie"?(item.title||item.original_title):(item.name||item.original_name);}
function genreNames(item,type){const source=genres[type];return (item.genre_ids||[]).map(id=>source.find(g=>g.id===id)?.name).filter(Boolean);}
function card(item,type,added=false){const el=document.createElement("article");el.className="film-card";const img=poster(item.poster_path);el.innerHTML=`<button class="film-poster" type="button" aria-label="Ver ${esc(title(item,type))}">${img?`<img src="${esc(img)}" alt="Póster de ${esc(title(item,type))}" loading="lazy">`:'<span class="poster-placeholder">Sin imagen</span>'}<span class="film-kind">${type==="movie"?"PELÍCULA":"SERIE"}</span></button><div class="film-card-info"><h3>${esc(title(item,type))}</h3><span class="film-year">${esc(year(item,type))}</span><div class="film-tags">${genreNames(item,type).map(g=>`<span>${esc(g)}</span>`).join("")}</div><p>${esc(item.overview||"Sin descripción disponible.")}</p><button class="btn mini primario film-action" type="button">${added?"Ver ficha":"＋ Agregar a mi biblioteca"}</button></div>`;el.querySelector(".film-poster").addEventListener("click",()=>openDetail(type,item.id));el.querySelector(".film-action").addEventListener("click",()=>added?openDetail(type,item.id):addTitle(type,item.id));return el;}
async function loadGenres(){const [m,t]=await Promise.all([api("/genre/movie/list"),api("/genre/tv/list")]);genres.movie=m.genres||[];genres.tv=t.genres||[];}
async function search(){const q=$("#search-query").value.trim();if(!q)return;try{if(!await ensureKey())return;$("#search-button").disabled=true;$("#search-button").textContent="Buscando…";await loadGenres();const [m,t,me,te]=await Promise.all([api("/search/movie",{query:q,include_adult:"false",page:1,language:"es-ES"}),api("/search/tv",{query:q,include_adult:"false",page:1,language:"es-ES"}),api("/search/movie",{query:q,include_adult:"false",page:1,language:"en-US"}),api("/search/tv",{query:q,include_adult:"false",page:1,language:"en-US"})]);const unique=new Map();[...(activeType==="tv"?[]:[...m.results,...me.results].map(x=>({...x,media_type:"movie"}))),...(activeType==="movie"?[]:[...t.results,...te.results].map(x=>({...x,media_type:"tv"})))].forEach(x=>unique.set(x.media_type+":"+x.id,x));const results=[...unique.values()].sort((a,b)=>(b.popularity||0)-(a.popularity||0)).slice(0,24);$("#results-wrap").hidden=false;$("#result-caption").textContent=results.length+" coincidencias · podés buscar en español o en inglés";const box=$("#search-results");box.replaceChildren();if(!results.length){box.textContent="No encontramos resultados. Probá con el título original o traducido.";return;}results.forEach(x=>box.append(card(x,x.media_type,library.some(a=>a.id===x.id&&a.type===x.media_type))));}catch(e){toast(e.message,4000);}finally{$("#search-button").disabled=false;$("#search-button").textContent="Buscar";}}
async function addTitle(type,id){try{const detail=await api("/"+(type==="movie"?"movie":"tv")+"/"+id);if(library.some(x=>x.id===id&&x.type===type)){toast("Ese título ya está en tu biblioteca.");return;}library.unshift({id,type,title:title(detail,type),poster_path:detail.poster_path,backdrop_path:detail.backdrop_path,overview:detail.overview||"",genres:detail.genres||[],year:year(detail,type),runtime:detail.runtime||null,number_of_seasons:detail.number_of_seasons||0,number_of_episodes:detail.number_of_episodes||0,status:detail.status||"",watched:false,watchedEpisodes:[],addedAt:Date.now(),lastActivityAt:Date.now()});await save();renderLibrary();toast("Agregado a tu biblioteca.");}catch(e){toast(e.message,4000);}}
async function save(){await escribir("filmoteca",{library});}
function isComplete(item){return item.type==="movie"?!!item.watched:(item.number_of_episodes>0&&item.watchedEpisodes.length>=item.number_of_episodes);}
function renderLibrary(){
 const pendingBox=$("#library"),completedBox=$("#library-completed");
 pendingBox.replaceChildren();completedBox.replaceChildren();
 const genreSelect=$("#library-genre"),yearSelect=$("#library-year");
 const allGenres=[...new Set(library.flatMap(x=>(x.genres||[]).map(g=>g.name).filter(Boolean)))].sort((a,b)=>a.localeCompare(b,"es"));
 const allYears=[...new Set(library.map(x=>String(x.year||"")).filter(x=>/^\d{4}$/.test(x)))].sort((a,b)=>b.localeCompare(a));
 const fill=(select,values,label)=>{const current=select.value;select.replaceChildren(new Option(label,"all"));values.forEach(v=>select.add(new Option(v,v)));select.value=values.includes(current)?current:"all";};
 fill(genreSelect,allGenres,"Todos los géneros");fill(yearSelect,allYears,"Todos los años");
 const status=$("#library-status").value,favorites=$("#library-favorites").value,sort=$("#library-sort").value,genre=genreSelect.value,yearValue=yearSelect.value;
 const filtered=library.filter(x=>(activeFilter==="all"||x.type===activeFilter)&&(genre==="all"||(x.genres||[]).some(g=>g.name===genre))&&(yearValue==="all"||String(x.year)===yearValue)&&(favorites!=="only"||!!x.favorite)&&(status==="all"||(status==="complete"?isComplete(x):!isComplete(x))));
 filtered.sort((a,b)=>sort==="oldest"?(a.addedAt||0)-(b.addedAt||0):((b.lastActivityAt||b.addedAt||0)-(a.lastActivityAt||a.addedAt||0)));
 const pending=filtered.filter(x=>!isComplete(x)),completed=filtered.filter(isComplete);
 $("#library-count").textContent=library.length+" títulos";
 $("#pending-count").textContent=pending.length+" "+(pending.length===1?"título":"títulos");
 $("#completed-count").textContent=completed.length+" "+(completed.length===1?"título":"títulos");
 $("#library-empty").hidden=pending.length>0;
 $("#library-completed-empty").hidden=completed.length>0;
 if(!library.length){$("#library-empty").textContent="Todavía no agregaste títulos. Usá el buscador para encontrar el primero.";$("#library-completed-empty").hidden=true;}
 else $("#library-empty").textContent="No hay títulos pendientes con estos filtros.";
 $("#library-completed-empty").textContent="No hay títulos terminados con estos filtros.";
 const createCard=item=>{
  const el=document.createElement("article");el.className="film-library-card";
  const img=poster(item.poster_path),done=isComplete(item);
  const progress=item.type==="tv"?((item.watchedEpisodes||[]).length+" / "+(item.number_of_episodes||"?")+" episodios"):"";
  el.innerHTML=`<button type="button" class="film-library-open">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:'<span class="poster-placeholder">Sin imagen</span>'}</button><div class="film-library-info"><span class="film-kind-text">${item.type==="movie"?"PELÍCULA":"SERIE"} · ${esc(item.year)}</span><h3>${esc(item.title)}</h3><p>${(item.genres||[]).map(g=>esc(g.name)).join(" · ")}</p><span class="soft-badge">${done?"Completada":item.type==="movie"?"Pendiente":progress}</span><div class="film-library-actions"><button class="btn mini favorite-toggle ${item.favorite?"is-favorite":""}" type="button" aria-label="${item.favorite?"Quitar de favoritos":"Agregar a favoritos"}" aria-pressed="${!!item.favorite}">${item.favorite?"★ Favorito":"☆ Favorito"}</button><button class="btn mini primario" type="button">Ver / episodios</button><button class="btn mini remove-title" type="button">Quitar</button></div></div>`;
  el.querySelector(".film-library-open").addEventListener("click",()=>openDetail(item.type,item.id));
  el.querySelector(".favorite-toggle").addEventListener("click",async()=>{item.favorite=!item.favorite;item.lastActivityAt=Date.now();await save();renderLibrary();toast(item.favorite?"Agregado a favoritos.":"Quitado de favoritos.");});
  el.querySelector(".film-library-actions .primario").addEventListener("click",()=>openDetail(item.type,item.id));
  el.querySelector(".remove-title").addEventListener("click",async()=>{if(confirm("¿Quitar este título de tu biblioteca?")){library=library.filter(x=>!(x.id===item.id&&x.type===item.type));await save();renderLibrary();}});
  return el;
 };
 pending.forEach(item=>pendingBox.append(createCard(item)));
 completed.forEach(item=>completedBox.append(createCard(item)));
}
function appendReview(item,container){
 if(!item)return;
 const box=document.createElement("section");box.className="film-review-editor";
 const heading=document.createElement("h3");heading.textContent="Mi puntuación y reseña";
 const form=document.createElement("form");form.className="film-review-form";
 const label=document.createElement("label");label.textContent="Puntuación personal";
 const select=document.createElement("select");select.name="rating";select.add(new Option("Sin puntuar",""));for(let n=1;n<=10;n++)select.add(new Option(n+" / 10",String(n)));select.value=item.rating?String(item.rating):"";
 const note=document.createElement("label");note.textContent="Mi reseña";
 const area=document.createElement("textarea");area.name="review";area.rows=3;area.maxLength=1200;area.placeholder="¿Qué te pareció?";area.value=item.review||"";
 const saveBtn=document.createElement("button");saveBtn.type="submit";saveBtn.className="btn primario";saveBtn.textContent="Guardar reseña";
 label.append(select);note.append(area);form.append(label,note,saveBtn);box.append(heading,form);container.append(box);
 form.addEventListener("submit",async e=>{e.preventDefault();const previous={rating:item.rating,review:item.review};item.rating=select.value?Number(select.value):null;item.review=area.value.trim();item.lastActivityAt=Date.now();saveBtn.disabled=true;try{await save();renderLibrary();toast("Puntuación y reseña guardadas.");}catch(err){item.rating=previous.rating;item.review=previous.review;toast("No se pudo guardar la reseña.");}finally{saveBtn.disabled=false;}});
}
async function openDetail(type,id){try{const detail=await api("/"+(type==="movie"?"movie":"tv")+"/"+id);const item=library.find(x=>x.id===id&&x.type===type);if(item){item.lastActivityAt=Date.now();save().then(renderLibrary).catch(()=>{});}$("#detail-title").textContent=title(detail,type);const content=$("#detail-content");content.replaceChildren();if(type==="tv"&&item){await renderSeasonBrowser(detail,item,content);appendReview(item,content);$("#film-dialog").showModal();return;}const hero=document.createElement("div");hero.className="film-detail-hero";const backdrop=poster(detail.backdrop_path,"w780")||poster(detail.poster_path,"w500");hero.innerHTML=`${backdrop?`<img src="${esc(backdrop)}" alt="" class="film-backdrop">`:""}<div class="film-detail-summary">${detail.poster_path?`<img class="film-detail-poster" src="${esc(poster(detail.poster_path,"w342"))}" alt="">`:""}<div><span class="film-kind-text">${type==="movie"?"PELÍCULA":"SERIE"} · ${esc(year(detail,type))}</span><h2>${esc(title(detail,type))}</h2><div class="film-tags">${(detail.genres||[]).map(g=>`<span>${esc(g.name)}</span>`).join("")}</div><p>${esc(detail.overview||"Sin descripción disponible.")}</p><p class="film-facts">${type==="movie"?(detail.runtime?detail.runtime+" min":"Duración no disponible"):(detail.number_of_seasons+" temporadas · "+detail.number_of_episodes+" episodios · "+(detail.episode_run_time?.[0]?detail.episode_run_time[0]+" min por episodio":"duración variable"))}${detail.status?" · "+esc(detail.status):""}</p></div></div></div>`;content.append(hero);appendReview(item,content);if(type==="movie"){if(item){const label=document.createElement("label");label.className="film-watched-toggle";label.innerHTML=`<input type="checkbox" ${item.watched?"checked":""}> <span>Ya vi esta película</span>`;label.querySelector("input").addEventListener("change",async e=>{item.watched=e.target.checked;item.lastActivityAt=Date.now();item.completedAt=item.watched?Date.now():null;await save();renderLibrary();});content.append(label);}else{const b=document.createElement("button");b.className="btn primario";b.textContent="＋ Agregar a mi biblioteca";b.onclick=()=>addTitle(type,id);content.append(b);}}else if(item){await renderSeasons(detail,item,content);}else{const b=document.createElement("button");b.className="btn primario";b.textContent="＋ Agregar serie y cargar episodios";b.onclick=async()=>{await addTitle(type,id);openDetail(type,id);};content.append(b);}$("#film-dialog").showModal();}catch(e){toast(e.message,4000);}}
async function renderSeasonBrowser(show,item,container){
 const section=document.createElement("section");section.className="season-browser";
 const top=document.createElement("div");top.className="season-browser-heading";
 top.innerHTML='<span class="film-kind-text">SERIE · TU PROGRESO</span><h3>Elegí una temporada</h3><p>Entrá en una temporada para consultar y marcar los episodios que viste.</p>';
 section.append(top);
 const grid=document.createElement("div");grid.className="season-card-grid";section.append(grid);container.append(section);
 const seasons=(show.seasons||[]).filter(s=>s.season_number>=0);
 seasons.forEach(s=>{
  const card=document.createElement("button");card.type="button";card.className="season-card";
  const img=s.poster_path?'<img src="'+esc(poster(s.poster_path,"w185"))+'" alt="" loading="lazy">':'<span class="season-card-placeholder">▶</span>';
  const seen=item.watchedEpisodes.length;
  card.innerHTML=img+'<span class="season-card-info"><strong>'+esc(s.name||("Temporada "+s.season_number))+'</strong><small>'+s.episode_count+' episodios</small></span><span class="season-card-arrow">›</span>';
  card.addEventListener("click",()=>showSeason(s));grid.append(card);
 });
 if(!seasons.length)grid.textContent="No hay temporadas disponibles.";
 async function showSeason(season){
  section.replaceChildren();
  const back=document.createElement("button");back.type="button";back.className="btn mini season-back";back.textContent="← Todas las temporadas";back.addEventListener("click",()=>openSeasonGrid());section.append(back);
  const heading=document.createElement("div");heading.className="season-browser-heading";heading.innerHTML='<span class="film-kind-text">CAPÍTULOS</span><h3>'+esc(season.name||("Temporada "+season.season_number))+'</h3><p>'+season.episode_count+' episodios</p>';section.append(heading);
  const progress=document.createElement("p");progress.className="season-progress sub";section.append(progress);
  const list=document.createElement("div");list.className="episode-list";section.append(list);
  const loading=document.createElement("p");loading.textContent="Cargando episodios…";list.append(loading);
  try{
   const data=await api("/tv/"+show.id+"/season/"+season.season_number);list.replaceChildren();
   const episodes=data.episodes||[];const countSeen=()=>episodes.filter(ep=>item.watchedEpisodes.includes(ep.id)).length;
   const update=()=>progress.textContent=countSeen()+" de "+episodes.length+" episodios vistos";
   update();
   episodes.forEach(ep=>{
    const row=document.createElement("label");row.className="episode-row";
    if(ep.still_path){const still=document.createElement("img");still.className="episode-still";still.src=poster(ep.still_path,"w300");still.alt="Imagen de "+(ep.name||"episodio");still.loading="lazy";row.append(still);}
    const check=document.createElement("input");check.type="checkbox";check.checked=item.watchedEpisodes.includes(ep.id);
    const text=document.createElement("span");text.className="episode-text";const meta=document.createElement("small");meta.textContent=(ep.air_date||"Fecha no disponible")+(ep.runtime?" · "+ep.runtime+" min":"");
    const name=document.createElement("strong");name.textContent=String(ep.episode_number).padStart(2,"0")+". "+(ep.name||"Episodio sin título");text.append(name,meta);row.append(check,text);
    check.addEventListener("change",async()=>{const previous=check.checked;if(previous){if(!item.watchedEpisodes.includes(ep.id))item.watchedEpisodes.push(ep.id);}else item.watchedEpisodes=item.watchedEpisodes.filter(x=>x!==ep.id);try{item.lastActivityAt=Date.now();item.completedAt=item.number_of_episodes>0&&item.watchedEpisodes.length>=item.number_of_episodes?Date.now():null;await save();update();renderLibrary();}catch(e){check.checked=!previous;toast("No se pudo guardar el progreso.");}});
    list.append(row);
   });
   if(!episodes.length)list.textContent="No hay episodios disponibles para esta temporada.";
  }catch(e){list.textContent=e.message;}
 }
 function openSeasonGrid(){section.replaceChildren(top,grid);}
}
async function renderSeasons(show,item,container){const section=document.createElement("section");section.className="episode-section";const h=document.createElement("h3");h.textContent="Temporadas y episodios";section.append(h);const select=document.createElement("select");select.className="season-select";select.setAttribute("aria-label","Elegir temporada");const seasons=(show.seasons||[]).filter(s=>s.season_number>=0);seasons.forEach(s=>{const op=document.createElement("option");op.value=s.season_number;op.textContent=s.name+" · "+s.episode_count+" episodios";select.append(op);});section.append(select);const progress=document.createElement("p");progress.className="sub";section.append(progress);const list=document.createElement("div");list.className="episode-list";section.append(list);container.append(section);async function loadSeason(){list.replaceChildren();const num=Number(select.value);const loading=document.createElement("p");loading.textContent="Cargando episodios…";list.append(loading);try{const data=await api("/tv/"+show.id+"/season/"+num);list.replaceChildren();const episodes=data.episodes||[];const seen=episodes.filter(ep=>item.watchedEpisodes.includes(ep.id)).length;progress.textContent=seen+" de "+episodes.length+" episodios vistos en esta temporada";if(data.poster_path){const seasonPoster=document.createElement("div");seasonPoster.className="season-feature";seasonPoster.innerHTML=`<img src="${esc(poster(data.poster_path,"w185"))}" alt="Póster de ${esc(data.name||"la temporada")}"><div><strong>${esc(data.name||"Temporada "+num)}</strong><p>${esc(data.overview||"Información y episodios de esta temporada.")}</p></div>`;list.append(seasonPoster);}episodes.forEach(ep=>{const row=document.createElement("label");row.className="episode-row";if(ep.still_path){const still=document.createElement("img");still.className="episode-still";still.src=poster(ep.still_path,"w300");still.alt="Imagen de "+(ep.name||"episodio");still.loading="lazy";row.append(still);}const check=document.createElement("input");check.type="checkbox";check.checked=item.watchedEpisodes.includes(ep.id);const text=document.createElement("span");text.className="episode-text";const desc=document.createElement("small");desc.textContent=(ep.air_date||"Fecha no disponible")+(ep.runtime?" · "+ep.runtime+" min":"");text.innerHTML=`<strong>${String(ep.episode_number).padStart(2,"0")}. ${esc(ep.name||"Episodio sin título")}</strong>`;text.append(desc);row.append(check,text);check.addEventListener("change",async()=>{if(check.checked){if(!item.watchedEpisodes.includes(ep.id))item.watchedEpisodes.push(ep.id);}else item.watchedEpisodes=item.watchedEpisodes.filter(x=>x!==ep.id);try{item.lastActivityAt=Date.now();await save();progress.textContent=item.watchedEpisodes.filter(id=>episodes.some(ep=>ep.id===id)).length+" de "+episodes.length+" episodios vistos en esta temporada";renderLibrary();}catch(e){check.checked=!check.checked;toast("No se pudo guardar el progreso.");}});list.append(row);});if(!episodes.length)list.textContent="No hay episodios disponibles para esta temporada.";}catch(e){list.textContent=e.message;}}select.addEventListener("change",loadSeason);if(seasons.length)await loadSeason();else list.textContent="No hay temporadas disponibles.";}
$("#search-button").addEventListener("click",search);$("#search-query").addEventListener("keydown",e=>{if(e.key==="Enter")search();});document.querySelectorAll("[data-type]").forEach(b=>b.addEventListener("click",()=>{activeType=b.dataset.type;document.querySelectorAll("[data-type]").forEach(x=>x.classList.toggle("active",x===b));}));document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));renderLibrary();}));["library-genre","library-year","library-status","library-favorites","library-sort"].forEach(id=>$("#"+id).addEventListener("change",renderLibrary));
$("#detail-close").addEventListener("click",()=>$("#film-dialog").close());
iniciar(async()=>{try{const data=await leer("filmoteca");library=Array.isArray(data?.library)?data.library:[];renderLibrary();if(apiKey)try{await loadGenres();}catch(e){console.warn(e);}}catch(e){toast("No se pudo cargar tu biblioteca desde la nube.",4000);}});
