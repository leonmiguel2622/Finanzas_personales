/*
 * Reglas financieras de Mis Finanzas.
 * cálculos, validaciones y formato de pesos colombianos (COP).
 */
(function (root) {
  "use strict";

  const MAX = 1e12;

  /* ---------- Validación (reemplaza a zod) ---------- */
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const isStr = (v) => typeof v === "string";
  const isInt = (v) => typeof v === "number" && Number.isInteger(v);
  const intIn = (v, min, max) => isInt(v) && v >= min && v <= max;
  const numIn = (v, min, max) =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  const strIn = (v, min, max) => isStr(v) && v.length >= min && v.length <= max;
  const ok = (data) => ({ success: true, data });
  const fail = () => ({ success: false });

  function isValidDate(value) {
    if (!isStr(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function parseSalary(v) {
    if (!isObj(v)) return fail();
    if (
      !intIn(v.base, 0, MAX) ||
      !intIn(v.transport, 0, MAX) ||
      !numIn(v.health, 0, 100) ||
      !numIn(v.pension, 0, 100)
    )
      return fail();
    return ok({ base: v.base, transport: v.transport, health: v.health, pension: v.pension });
  }

  function parseBudget(v) {
    if (!isObj(v)) return fail();
    if (
      !intIn(v.transport, 0, MAX) ||
      !intIn(v.savings, 0, MAX) ||
      !intIn(v.home, 0, MAX) ||
      !intIn(v.personal, 0, MAX)
    )
      return fail();
    return ok({ transport: v.transport, savings: v.savings, home: v.home, personal: v.personal });
  }

  function parseMovement(v) {
    if (!isObj(v)) return fail();
    const description = isStr(v.description) ? v.description.trim() : null;
    if (!strIn(v.id, 1, Infinity)) return fail();
    if (v.type !== "income" && v.type !== "expense" && v.type !== "saving") return fail();
    if (description === null || description.length < 1 || description.length > 120) return fail();
    if (!isInt(v.amount) || v.amount <= 0 || v.amount > MAX) return fail();
    if (!isValidDate(v.date)) return fail();
    if (!strIn(v.category, 1, 60)) return fail();
    if (!strIn(v.method, 1, 60)) return fail();
    if (!strIn(v.notes, 0, 1000)) return fail();
    if (!isStr(v.goalId)) return fail();
    return ok({
      id: v.id,
      type: v.type,
      description,
      amount: v.amount,
      date: v.date,
      category: v.category,
      method: v.method,
      notes: v.notes,
      goalId: v.goalId,
    });
  }

  function parseGoal(v) {
    if (!isObj(v)) return fail();
    const name = isStr(v.name) ? v.name.trim() : null;
    if (!strIn(v.id, 1, Infinity)) return fail();
    if (name === null || name.length < 1 || name.length > 80) return fail();
    if (!isInt(v.target) || v.target <= 0 || v.target > MAX) return fail();
    if (!(v.deadline === "" || isValidDate(v.deadline))) return fail();
    if (!strIn(v.description, 0, 500)) return fail();
    return ok({
      id: v.id,
      name,
      target: v.target,
      deadline: v.deadline,
      description: v.description,
    });
  }

  function parseData(v) {
    if (!isObj(v) || v.version !== 1) return fail();
    const salary = parseSalary(v.salary);
    if (!salary.success) return fail();
    if (!isObj(v.budgets)) return fail();
    // Sin prototipo: una clave como "__proto__" en un respaldo no puede alterar el objeto.
    const budgets = Object.create(null);
    for (const key of Object.keys(v.budgets)) {
      const budget = parseBudget(v.budgets[key]);
      if (!budget.success) return fail();
      budgets[key] = budget.data;
    }
    if (!Array.isArray(v.movements) || v.movements.length > 100000) return fail();
    const movements = [];
    for (const item of v.movements) {
      const m = parseMovement(item);
      if (!m.success) return fail();
      movements.push(m.data);
    }
    if (!Array.isArray(v.goals) || v.goals.length > 1000) return fail();
    const goals = [];
    for (const item of v.goals) {
      const g = parseGoal(item);
      if (!g.success) return fail();
      goals.push(g.data);
    }
    return ok({ version: 1, salary: salary.data, budgets, movements, goals });
  }

  /* ---------- Valores por defecto y catálogos ---------- */
  const DEFAULT_SALARY = { base: 1750905, transport: 249095, health: 4, pension: 4 };
  const DEFAULT_BUDGET = { transport: 242000, savings: 500000, home: 500000, personal: 617928 };
  const DEFAULT_DATA = {
    version: 1,
    salary: DEFAULT_SALARY,
    budgets: {},
    movements: [],
    goals: [],
  };
  const categories = [
    { key: "transport", name: "Transporte", hint: "Presupuesto mensual" },
    { key: "savings", name: "Ahorro", hint: "Meta mensual" },
    { key: "home", name: "Aporte en casa", hint: "Compromiso mensual" },
    { key: "personal", name: "Dinero personal", hint: "Para tus gustos" },
  ];
  const incomeCategories = [
    "Salario",
    "Auxilio de transporte",
    "Bonificaciones",
    "Ingresos adicionales",
    "Otros",
  ];
  const expenseCategories = [
    "Transporte",
    "Aporte en casa",
    "Alimentación",
    "Compras personales",
    "Entretenimiento",
    "Regalos",
    "Educación",
    "Salud",
    "Otros",
  ];
  const paymentMethods = ["Transferencia", "Efectivo", "Tarjeta débito", "Tarjeta crédito", "Otro"];

  /* ---------- Utilidades ---------- */
  const copFormat = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });
  const money = (value) => copFormat.format(value);

  const netSalary = (salary) =>
    salary.base +
    salary.transport -
    Math.round((salary.base * salary.health) / 100) -
    Math.round((salary.base * salary.pension) / 100);

  const progress = (amount, target) => (target > 0 ? (amount / target) * 100 : 0);

  const localDate = () => {
    const now = new Date();
    return (
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0")
    );
  };

  const monthLabel = (period) =>
    new Date(period + "-02T12:00:00").toLocaleDateString("es-CO", {
      month: "long",
      year: "numeric",
    });

  function shiftMonth(period, delta) {
    const date = new Date(period + "-02T12:00:00");
    date.setMonth(date.getMonth() + delta);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
  }

  function uid() {
    if (root.crypto && typeof root.crypto.randomUUID === "function") return root.crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  const movementCategory = (movement) =>
    movement.type === "saving"
      ? "savings"
      : movement.category === "Transporte"
        ? "transport"
        : movement.category === "Aporte en casa"
          ? "home"
          : "personal";

  /* ---------- Resumen del periodo ---------- */
  function summarize(data, period) {
    const budget = data.budgets[period] || DEFAULT_BUDGET;
    const movements = data.movements.filter((m) => m.date.startsWith(period));
    const income = movements.filter((m) => m.type === "income").reduce((a, m) => a + m.amount, 0);
    const expenses = movements.filter((m) => m.type === "expense").reduce((a, m) => a + m.amount, 0);
    const used = { transport: 0, savings: 0, home: 0, personal: 0 };
    for (const m of movements) if (m.type !== "income") used[movementCategory(m)] += m.amount;
    const reserved =
      Math.max(0, budget.transport - used.transport) +
      Math.max(0, budget.home - used.home) +
      Math.max(0, budget.savings - used.savings);
    const cash = income - expenses - used.savings;
    return {
      budget,
      movements,
      income,
      expenses,
      used,
      reserved,
      cash,
      available: Math.max(0, cash - reserved),
      shortfall: Math.max(0, reserved - cash),
      accumulated: data.movements
        .filter((m) => m.type === "saving")
        .reduce((a, m) => a + m.amount, 0),
      expected: netSalary(data.salary),
    };
  }

  const api = {
    MAX,
    isValidDate,
    parseSalary,
    parseBudget,
    parseMovement,
    parseGoal,
    parseData,
    DEFAULT_SALARY,
    DEFAULT_BUDGET,
    DEFAULT_DATA,
    categories,
    incomeCategories,
    expenseCategories,
    paymentMethods,
    money,
    netSalary,
    progress,
    localDate,
    monthLabel,
    shiftMonth,
    uid,
    movementCategory,
    summarize,
  };

  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Finance = api;
})(typeof window !== "undefined" ? window : globalThis);
