import { leer, escribir } from "./nube.js";

export const RETO_BALANCE_ID = "myfranchupb-reto-ahorro";

export async function sincronizarRetoEnBalance() {
  const [ahorro, balance] = await Promise.all([leer("ahorro"), leer("balance")]);
  const marcados = Array.isArray(ahorro?.marcados) ? ahorro.marcados : [];
  const total = marcados.reduce((s, n) => {
    const numero = Number(n);
    return Number.isInteger(numero) && numero >= 1 && numero <= 100 ? s + numero * 200 : s;
  }, 0);
  const accounts = Array.isArray(balance?.accounts) ? balance.accounts : [];
  const reto = {
    id: RETO_BALANCE_ID,
    nombre: "Reto de ahorro",
    tipo: "Reto",
    moneda: "ARS",
    saldo: total,
    detalle: "Saldo calculado automáticamente según los números tachados en la página Ahorro.",
    automatico: true,
    updated: Date.now()
  };
  const sinReto = accounts.filter(a => a.id !== RETO_BALANCE_ID);
  await escribir("balance", { accounts: [...sinReto, reto] });
  return total;
}
