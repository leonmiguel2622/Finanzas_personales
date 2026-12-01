// Prueba de humo de las vistas: todas se generan sin errores ni valores rotos.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = { Intl, Date, Math, Number, String, Array, Object, Set, JSON, console };
ctx.window = ctx;
vm.createContext(ctx);
for (const file of ["icons.js", "finance.js", "ui.js", "views.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", file), "utf8"), ctx, { filename: file });
}
const { Finance: F, Views: V } = ctx;

const sample = {
  version: 1,
  salary: F.DEFAULT_SALARY,
  budgets: {},
  goals: [{ id: "g1", name: "Fondo <b>de</b> emergencia", target: 1000000, deadline: "2027-06-30", description: "" }],
  movements: [
    { id: "1", type: "income", description: "Sueldo", amount: 1859928, date: "2026-11-05", category: "Salario", method: "Transferencia", notes: "", goalId: "" },
    { id: "2", type: "expense", description: "Bus <script>alert(1)</script>", amount: 11000, date: "2026-11-06", category: "Transporte", method: "Efectivo", notes: "", goalId: "" },
    { id: "3", type: "expense", description: "Mercado", amount: 80000, date: "2026-11-07", category: "Alimentación", method: "Efectivo", notes: "", goalId: "" },
    { id: "4", type: "saving", description: "Aporte", amount: 250000, date: "2026-11-08", category: "Ahorro", method: "Transferencia", notes: "", goalId: "g1" },
  ],
};

for (const period of ["2026-11", "2026-02", "2025-12"]) {
  for (const view of Object.keys(V.META)) {
    test(`la vista "${view}" se genera bien (${period}, con datos)`, () => {
      const html = V.shell(view, { data: sample, period, ready: true, storageError: "" }, V.blankFilters());
      assert.ok(html.length > 500);
      assert.doesNotMatch(html, /undefined|NaN|\[object|Invalid Date|Infinity/);
      assert.doesNotMatch(html, /<script>alert/);
    });
  }
}

for (const view of Object.keys(V.META)) {
  test(`la vista "${view}" se genera bien sin datos`, () => {
    const html = V.shell(view, { data: F.DEFAULT_DATA, period: "2026-11", ready: true, storageError: "" }, V.blankFilters());
    assert.doesNotMatch(html, /undefined|NaN|\[object|Invalid Date|Infinity/);
  });
}

test("el texto del usuario se escapa en el HTML", () => {
  const html = V.shell("savings", { data: sample, period: "2026-11", ready: true, storageError: "" }, V.blankFilters());
  assert.match(html, /Fondo &lt;b&gt;de&lt;\/b&gt; emergencia/);
  assert.doesNotMatch(html, /<b>de<\/b>/);
});

test("los filtros combinan búsqueda, tipo, categoría y fechas", () => {
  const state = { data: sample, period: "2026-11" };
  const rows = (f) => V.filteredRows("movements", state, { ...V.blankFilters(), ...f });
  assert.equal(rows({}).length, 4);
  assert.equal(rows({ search: "MERCA" }).length, 1);
  assert.equal(rows({ type: "expense" }).length, 2);
  assert.equal(rows({ category: "Transporte" }).length, 1);
  assert.equal(rows({ from: "2026-11-07" }).length, 2);
  assert.equal(rows({ to: "2026-11-05" }).length, 1);
  assert.deepEqual(rows({}).map((m) => m.id), ["4", "3", "2", "1"]);
  assert.equal(V.filteredRows("income", state, V.blankFilters()).length, 1);
  assert.equal(V.filteredRows("expense", state, V.blankFilters()).length, 2);
});

test("los formularios se generan para cada tipo de movimiento", () => {
  for (const type of ["expense", "income", "saving"]) {
    const html = V.movementFormFields(
      { type, description: "", amount: "", date: "2026-11-21", category: V.defaultCategory(type), method: "Efectivo", notes: "", goalId: "" },
      sample.goals,
      false,
    );
    assert.doesNotMatch(html, /undefined|NaN/);
    assert.equal(type === "saving", html.includes('name="goalId"'));
    assert.equal(type !== "saving", html.includes('name="category"'));
  }
  assert.doesNotMatch(V.goalFormFields(null), /undefined/);
});
