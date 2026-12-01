// Pruebas de las reglas financieras. Ejecutar con: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../js/finance.js");
const { createStore } = require("../js/store.js");

const {
  DEFAULT_DATA,
  DEFAULT_BUDGET,
  DEFAULT_SALARY,
  netSalary,
  summarize,
  progress,
  parseMovement,
  parseData,
} = F;

const movement = (type, amount, category, date = "2026-11-21") => ({
  id: `${type}-${category}`,
  type,
  amount,
  category,
  date,
  description: category,
  method: "Transferencia",
  notes: "",
  goalId: "",
});

test("excluye el auxilio de las deducciones y calcula el neto de 1.859.928", () => {
  assert.equal(Math.round(DEFAULT_SALARY.base * 0.04), 70036);
  assert.equal(netSalary(DEFAULT_SALARY), 1859928);
});

test("asigna los cuatro presupuestos reales sin exceder el neto", () => {
  assert.deepEqual(DEFAULT_BUDGET, {
    transport: 242000,
    savings: 500000,
    home: 500000,
    personal: 617928,
  });
  assert.equal(Object.values(DEFAULT_BUDGET).reduce((a, b) => a + b, 0), 1859928);
});

test("no cuenta el ingreso estimado como dinero recibido", () => {
  const result = summarize(DEFAULT_DATA, "2026-11");
  assert.equal(result.income, 0);
  assert.equal(result.available, 0);
});

test("mantiene 617.928 disponibles al cumplir los compromisos sin descontarlos dos veces", () => {
  const data = {
    ...DEFAULT_DATA,
    movements: [
      movement("income", 1859928, "Salario"),
      movement("saving", 500000, "Ahorro"),
      movement("expense", 500000, "Aporte en casa"),
      movement("expense", 11000, "Transporte"),
    ],
  };
  const result = summarize(data, "2026-11");
  assert.equal(result.available, 617928);
  assert.equal(result.expenses, 511000);
  assert.equal(result.used.savings, 500000);
  assert.equal(result.reserved, 231000);
});

test("descuenta el gasto personal del dinero libre y no bloquea un exceso", () => {
  const result = summarize(
    {
      ...DEFAULT_DATA,
      movements: [
        movement("income", 1859928, "Salario"),
        movement("expense", 700000, "Compras personales"),
      ],
    },
    "2026-11",
  );
  assert.equal(result.used.personal, 700000);
  assert.equal(result.budget.personal - result.used.personal, -82072);
  assert.equal(result.available, 0);
});

test("separa los meses y acumula solamente las transferencias al ahorro", () => {
  const result = summarize(
    {
      ...DEFAULT_DATA,
      movements: [
        movement("saving", 500000, "Ahorro", "2026-10-01"),
        movement("saving", 250000, "Ahorro"),
      ],
    },
    "2026-11",
  );
  assert.equal(result.used.savings, 250000);
  assert.equal(result.accumulated, 750000);
  assert.equal(result.budget.savings, 500000);
});

test("calcula el progreso de la meta de 500.000 y protege la división por cero", () => {
  assert.equal(progress(250000, 500000), 50);
  assert.equal(progress(250000, 0), 0);
});

test("editar o eliminar recalcula el saldo a partir de movimientos únicos", () => {
  const income = movement("income", 1859928, "Salario");
  const spending = movement("expense", 50000, "Alimentación");
  assert.equal(summarize({ ...DEFAULT_DATA, movements: [income, spending] }, "2026-11").available, 567928);
  assert.equal(
    summarize({ ...DEFAULT_DATA, movements: [income, { ...spending, amount: 20000 }] }, "2026-11")
      .available,
    597928,
  );
  assert.equal(summarize({ ...DEFAULT_DATA, movements: [income] }, "2026-11").available, 617928);
});

test("editar noviembre no altera los presupuestos de octubre", () => {
  const data = {
    ...DEFAULT_DATA,
    budgets: { "2026-11": { ...DEFAULT_BUDGET, transport: 300000 } },
  };
  assert.equal(summarize(data, "2026-10").budget.transport, 242000);
  assert.equal(summarize(data, "2026-11").budget.transport, 300000);
});

test("valida cantidades positivas, pesos enteros y fechas reales", () => {
  assert.equal(parseMovement(movement("expense", -1, "Transporte")).success, false);
  assert.equal(parseMovement(movement("expense", 1.5, "Transporte")).success, false);
  assert.equal(parseMovement(movement("expense", 0, "Transporte")).success, false);
  assert.equal(parseMovement(movement("expense", 3000, "Transporte", "2026-02-30")).success, false);
  assert.equal(parseMovement(movement("expense", 3000, "Transporte", "2026-02-28")).success, true);
});

test("rechaza descripciones vacías y recorta los espacios sobrantes", () => {
  assert.equal(parseMovement({ ...movement("expense", 1000, "Otros"), description: "   " }).success, false);
  const parsed = parseMovement({ ...movement("expense", 1000, "Otros"), description: "  Café  " });
  assert.equal(parsed.data.description, "Café");
});

test("neto con porcentajes decimales redondea cada deducción a pesos", () => {
  const salary = { base: 1000001, transport: 0, health: 4.5, pension: 4 };
  assert.equal(netSalary(salary), 1000001 - Math.round(45000.045) - Math.round(40000.04));
});

test("los períodos se desplazan correctamente entre años", () => {
  assert.equal(F.shiftMonth("2026-01", -1), "2025-12");
  assert.equal(F.shiftMonth("2026-12", 1), "2027-01");
  assert.equal(F.shiftMonth("2026-11", -5), "2026-06");
});

test("el formato de pesos usa el estilo colombiano", () => {
  assert.match(F.money(1859928), /1\.859\.928/);
});

test("importar un respaldo rechaza datos inválidos y limpia claves peligrosas", () => {
  assert.equal(parseData(null).success, false);
  assert.equal(parseData({ version: 2 }).success, false);
  assert.equal(parseData({ ...DEFAULT_DATA, movements: [{ id: "x" }] }).success, false);
  const hostile = JSON.parse(
    '{"version":1,"salary":{"base":1,"transport":0,"health":4,"pension":4},"budgets":{"__proto__":{"transport":1,"savings":1,"home":1,"personal":1}},"movements":[],"goals":[]}',
  );
  const parsed = parseData(hostile);
  assert.equal(parsed.success, true);
  assert.equal({}.transport, undefined);
});

test("un respaldo de la versión React se importa sin cambios", () => {
  const backup = {
    version: 1,
    salary: DEFAULT_SALARY,
    budgets: { "2026-11": DEFAULT_BUDGET },
    movements: [movement("income", 1859928, "Salario")],
    goals: [{ id: "g1", name: "Fondo", target: 1000000, deadline: "", description: "" }],
  };
  const parsed = parseData(JSON.parse(JSON.stringify(backup)));
  assert.equal(parsed.success, true);
  assert.deepEqual(JSON.parse(JSON.stringify(parsed.data)), backup);
});

/* ---------- Almacenamiento ---------- */
function memoryStorage(initial) {
  const map = new Map(initial ? [["mis-finanzas-v1", initial]] : []);
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    map,
  };
}

test("el almacén guarda cambios válidos y los recupera al recargar", () => {
  const storage = memoryStorage();
  const store = createStore({ storage, today: "2026-11-21" });
  store.load();
  const ok = store.update((d) => ({ ...d, movements: [movement("income", 5000, "Salario")] }));
  assert.equal(ok, true);
  const again = createStore({ storage, today: "2026-11-21" });
  again.load();
  assert.equal(again.state.data.movements.length, 1);
  assert.equal(again.state.period, "2026-11");
});

test("el almacén no sobrescribe datos locales dañados salvo al importar un respaldo", () => {
  const messages = [];
  const storage = memoryStorage("{no es json");
  const store = createStore({ storage, notify: (m) => messages.push(m), today: "2026-11-21" });
  store.load();
  assert.ok(store.state.storageError);
  assert.equal(store.update((d) => d), false);
  assert.equal(storage.map.get("mis-finanzas-v1"), "{no es json");
  assert.equal(messages.length, 1);
  assert.equal(store.update(() => DEFAULT_DATA, true), true);
  assert.equal(store.state.storageError, "");
});

test("el almacén rechaza datos inválidos sin guardarlos", () => {
  const storage = memoryStorage();
  const store = createStore({ storage, today: "2026-11-21" });
  store.load();
  const bad = store.update((d) => ({ ...d, movements: [{ ...movement("expense", 10, "Otros"), amount: -5 }] }));
  assert.equal(bad, false);
  assert.equal(storage.map.size, 0);
});

test("el almacén informa si el almacenamiento está lleno", () => {
  const messages = [];
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  const store = createStore({ storage, notify: (m) => messages.push(m), today: "2026-11-21" });
  store.load();
  assert.equal(store.update((d) => d), false);
  assert.match(messages[0], /No se pudo guardar/);
});
