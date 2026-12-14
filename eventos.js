// Lógica de eventos compartida (calendario y portada).

export const CATEGORIAS = {
  personal: { nombre: "Personal" },
  trabajo: { nombre: "Trabajo" },
  salud: { nombre: "Salud" },
  estudio: { nombre: "Estudio" },
  finanzas: { nombre: "Finanzas" },
  social: { nombre: "Familia y amigos" },
};

export const DIAS_CORTOS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

// Feriados fijos de Argentina (los trasladables o puentes no están incluidos).
const FERIADOS = {
  "01-01": "Año Nuevo",
  "03-24": "Día de la Memoria",
  "04-02": "Malvinas",
  "05-01": "Día del Trabajador",
  "05-25": "Revolución de Mayo",
  "06-20": "Día de la Bandera",
  "07-09": "Día de la Independencia",
  "12-08": "Inmaculada Concepción",
  "12-25": "Navidad",
};

export const pad = (n) => String(n).padStart(2, "0");
export const fechaISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const difDias = (a, b) =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);

export const feriado = (d) => FERIADOS[`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`] || "";

export function rangoHora(ev) {
  if (ev.todoElDia) return "Todo el día";
  if (ev.horaInicio && ev.horaFin) return `${ev.horaInicio} a ${ev.horaFin}`;
  return ev.horaInicio || "";
}

// ¿El evento tiene una ocurrencia que EMPIEZA el día d?
function esInicio(ev, d) {
  const ini = parseISO(ev.fecha);
  if (d < ini) return false;
  if (ev.repiteHasta && d > parseISO(ev.repiteHasta)) return false;
  switch (ev.repite || "nunca") {
    case "diaria": return true;
    case "laborales": return d.getDay() >= 1 && d.getDay() <= 5;
    case "semanal": return difDias(ini, d) % 7 === 0;
    case "mensual": return d.getDate() === ini.getDate();
    case "anual": return d.getDate() === ini.getDate() && d.getMonth() === ini.getMonth();
    default: return difDias(ini, d) === 0;
  }
}

const orden = (it) => (it.ev.todoElDia ? "0" : it.ev.horaInicio ? "2" + it.ev.horaInicio : "1");

// Devuelve [{ ev, inicio (ISO de la ocurrencia), k (día dentro del tramo), span }]
export function eventosDelDia(eventos, dia) {
  const out = [];
  for (const ev of eventos) {
    const ini = parseISO(ev.fecha);
    const span = ev.fechaFin ? Math.max(0, difDias(ini, parseISO(ev.fechaFin))) : 0;
    for (let k = 0; k <= span; k++) {
      const c = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() - k);
      if (esInicio(ev, c)) {
        out.push({ ev, inicio: fechaISO(c), k, span });
        break;
      }
    }
  }
  return out.sort((a, b) => orden(a).localeCompare(orden(b)) || a.ev.titulo.localeCompare(b.ev.titulo));
}
