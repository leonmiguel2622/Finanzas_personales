/*
 * Controlador de Mis Finanzas: rutas por hash (#/gastos), eventos y diálogos.
 * Funciona abriendo index.html directamente, sin servidor ni instalación.
 */
(function () {
  "use strict";

  const F = window.Finance;
  const UI = window.UI;
  const V = window.Views;

  let storage;
  try {
    storage = window.localStorage;
  } catch (error) {
    storage = {
      getItem() {
        throw error;
      },
      setItem() {
        throw error;
      },
    };
  }
  const store = window.Store.createStore({ storage, notify: UI.toast.error, today: F.localDate() });
  store.load();

  const app = document.getElementById("app");
  let view = "summary";
  let filters = V.blankFilters();

  const currentView = () => V.ROUTES[(location.hash || "#/").slice(1) || "/"] || "summary";
  const defaultType = () =>
    view === "income" ? "income" : view === "savings" ? "saving" : "expense";

  /* ---------- Dibujo ---------- */
  function render(keepScroll) {
    const y = window.scrollY;
    app.innerHTML = V.shell(view, store.state, filters);
    const meta = V.META[view];
    document.title = meta.title + " · Mis Finanzas";
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", meta.description);
    window.scrollTo(0, keepScroll ? y : 0);
  }

  function refreshList() {
    const list = document.getElementById("movement-list");
    if (list) list.innerHTML = V.movementList(view, V.filteredRows(view, store.state, filters));
    const clear = document.getElementById("clear-filters");
    if (clear) clear.hidden = !V.hasFilters(filters);
  }

  function showError(id, message) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  const formValues = (form) => Object.fromEntries(new FormData(form));

  /* ---------- Movimientos ---------- */
  function openMovementForm(initial) {
    const editing = Boolean(initial.id);
    const { period, data } = store.state;
    const today = F.localDate();
    const type = initial.type || "expense";
    let current = {
      type,
      description: initial.description || "",
      amount: initial.amount !== undefined ? String(initial.amount) : "",
      date: initial.date || (today.startsWith(period) ? today : period + "-01"),
      category: initial.category || V.defaultCategory(type),
      method: initial.method || "Transferencia",
      notes: initial.notes || "",
      goalId: initial.goalId || "",
    };
    const dialog = UI.openDialog({
      title: editing ? "Editar movimiento" : "Nuevo movimiento",
      description: V.movementDescription(type),
      content:
        '<form id="movement-form" class="space-y-4">' +
        V.movementFormFields(current, data.goals, editing) +
        "</form>",
    });
    const form = dialog.querySelector("#movement-form");

    // Al cambiar el tipo se reinician la categoría y el objetivo; el resto se conserva.
    form.addEventListener("change", (event) => {
      if (event.target.name !== "type") return;
      current = Object.assign({}, current, formValues(form), {
        type: event.target.value,
        category: V.defaultCategory(event.target.value),
        goalId: "",
      });
      form.innerHTML = V.movementFormFields(current, store.state.data.goals, editing);
      dialog.querySelector(".dialog-desc").textContent = V.movementDescription(current.type);
      form.querySelector('[name="type"]').focus();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const v = Object.assign({}, current, formValues(form));
      const parsed = F.parseMovement(
        Object.assign({}, v, { amount: Number(v.amount), id: initial.id || F.uid() }),
      );
      if (!parsed.success) {
        showError(
          "movement-error",
          "Escribe una descripción, una fecha válida y una cantidad mayor que cero, sin centavos.",
        );
        return;
      }
      const saved = store.update((previous) =>
        Object.assign({}, previous, {
          movements: editing
            ? previous.movements.map((m) => (m.id === initial.id ? parsed.data : m))
            : previous.movements.concat([parsed.data]),
        }),
      );
      if (saved) {
        UI.toast.success(editing ? "Movimiento actualizado" : "Movimiento registrado");
        dialog.close();
        render(true);
      }
    });
  }

  function confirmDeleteMovement(movement) {
    const dialog = UI.openDialog({
      title: "¿Eliminar este movimiento?",
      description:
        "«" +
        movement.description +
        "» por " +
        F.money(movement.amount) +
        " se eliminará. Tu balance se recalculará automáticamente. Esta acción no se puede deshacer.",
      content:
        '<div class="form-actions"><button type="button" class="btn btn-outline" data-dialog-close>Cancelar</button><button type="button" class="btn btn-destructive" id="confirm-yes">Eliminar movimiento</button></div>',
    });
    dialog.querySelector("#confirm-yes").addEventListener("click", () => {
      const done = store.update((previous) =>
        Object.assign({}, previous, {
          movements: previous.movements.filter((m) => m.id !== movement.id),
        }),
      );
      if (done) {
        dialog.close();
        UI.toast.success("Movimiento eliminado");
        render(true);
      }
    });
  }

  /* ---------- Objetivos de ahorro ---------- */
  function openGoalForm(goal) {
    const dialog = UI.openDialog({
      title: goal ? "Editar objetivo" : "Nuevo objetivo de ahorro",
      description: "Algo que vale la pena construir, un aporte a la vez.",
      content: '<form id="goal-form">' + V.goalFormFields(goal) + "</form>",
    });
    dialog.querySelector("#goal-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const fields = formValues(event.currentTarget);
      const parsed = F.parseGoal({
        id: goal ? goal.id : F.uid(),
        name: fields.name,
        target: Number(fields.target),
        deadline: fields.deadline,
        description: fields.description,
      });
      if (!parsed.success) {
        showError("goal-error", "Revisa el nombre, la fecha y la cantidad de tu objetivo.");
        return;
      }
      const saved = store.update((data) =>
        Object.assign({}, data, {
          goals: goal
            ? data.goals.map((g) => (g.id === goal.id ? parsed.data : g))
            : data.goals.concat([parsed.data]),
        }),
      );
      if (saved) {
        UI.toast.success("Objetivo guardado");
        dialog.close();
        render(true);
      }
    });
  }

  function confirmDeleteGoal(goal) {
    const dialog = UI.openDialog({
      title: "¿Eliminar este objetivo?",
      description: "Se eliminará «" + goal.name + "». Sus aportes se conservarán como ahorro general.",
      content:
        '<div class="form-actions"><button type="button" class="btn btn-outline" data-dialog-close>Cancelar</button><button type="button" class="btn btn-destructive" id="confirm-yes">Eliminar objetivo</button></div>',
    });
    dialog.querySelector("#confirm-yes").addEventListener("click", () => {
      const done = store.update((previous) =>
        Object.assign({}, previous, {
          goals: previous.goals.filter((g) => g.id !== goal.id),
          movements: previous.movements.map((m) =>
            m.goalId === goal.id ? Object.assign({}, m, { goalId: "" }) : m,
          ),
        }),
      );
      if (done) {
        dialog.close();
        UI.toast.success("Objetivo eliminado; aportes conservados");
        render(true);
      }
    });
  }

  /* ---------- Respaldo ---------- */
  function downloadBackup() {
    const blob = new Blob([JSON.stringify(store.state.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mis-finanzas-respaldo-" + F.localDate() + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    UI.toast.success("Respaldo descargado");
  }

  async function importBackup(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      if (file.size > 15000000) throw new Error("too large");
      const parsed = F.parseData(JSON.parse(await file.text()));
      if (!parsed.success) throw new Error("invalid");
      confirmImport(parsed.data);
    } catch (error) {
      UI.toast.error("El archivo no es un respaldo válido de Mis Finanzas.");
    }
    input.value = "";
  }

  function confirmImport(data) {
    const dialog = UI.openDialog({
      title: "¿Restaurar este respaldo?",
      description:
        "Reemplazará todos los datos actuales con " +
        data.movements.length +
        " movimientos y " +
        data.goals.length +
        " objetivos. Descarga primero tu respaldo actual si deseas conservarlo.",
      content:
        '<div class="form-actions"><button type="button" class="btn btn-outline" data-dialog-close>Cancelar</button><button type="button" class="btn" id="confirm-yes">Restaurar respaldo</button></div>',
    });
    dialog.querySelector("#confirm-yes").addEventListener("click", () => {
      if (store.update(() => data, true)) {
        dialog.close();
        UI.toast.success("Respaldo restaurado");
        render(true);
      }
    });
  }

  /* ---------- Otros diálogos ---------- */
  function openHelp() {
    UI.openDialog({
      title: "Tus compromisos de " + F.monthLabel(store.state.period),
      description:
        "Dinero reservado, no gastado. Los aportes reducen el pendiente sin descontar dos veces.",
      content: V.helpContent(store.state),
    });
  }

  function setMenu(open) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("backdrop");
    if (sidebar) sidebar.classList.toggle("open", open);
    if (backdrop) backdrop.hidden = !open;
  }

  /* ---------- Eventos ---------- */
  app.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (!el) return;
    const data = store.state.data;
    switch (el.dataset.action) {
      case "nav":
        setMenu(false);
        break;
      case "open-menu":
        setMenu(true);
        break;
      case "close-menu":
        setMenu(false);
        break;
      case "prev-month":
      case "next-month":
        store.setPeriod(F.shiftMonth(store.state.period, el.dataset.action === "prev-month" ? -1 : 1));
        render(true);
        break;
      case "new-movement":
        openMovementForm({ type: el.dataset.type || defaultType(), goalId: el.dataset.goal || "" });
        break;
      case "edit-movement": {
        const movement = data.movements.find((m) => m.id === el.dataset.id);
        if (movement) openMovementForm(movement);
        break;
      }
      case "delete-movement": {
        const movement = data.movements.find((m) => m.id === el.dataset.id);
        if (movement) confirmDeleteMovement(movement);
        break;
      }
      case "new-goal":
        openGoalForm(null);
        break;
      case "edit-goal": {
        const goal = data.goals.find((g) => g.id === el.dataset.id);
        if (goal) openGoalForm(goal);
        break;
      }
      case "delete-goal": {
        const goal = data.goals.find((g) => g.id === el.dataset.id);
        if (goal) confirmDeleteGoal(goal);
        break;
      }
      case "help":
        openHelp();
        break;
      case "download-backup":
        downloadBackup();
        break;
      case "import-backup": {
        const input = document.getElementById("import-file");
        if (input) input.click();
        break;
      }
      case "clear-filters":
        filters = V.blankFilters();
        render(true);
        break;
      default:
        break;
    }
  });

  function onFilterChange(event) {
    const key = event.target.dataset && event.target.dataset.filter;
    if (!key) return;
    filters[key] = event.target.value;
    refreshList();
  }
  app.addEventListener("input", onFilterChange);
  app.addEventListener("change", (event) => {
    onFilterChange(event);
    if (event.target.id === "period-input") {
      if (/^\d{4}-\d{2}$/.test(event.target.value)) {
        store.setPeriod(event.target.value);
        render(true);
      }
    } else if (event.target.id === "import-file") {
      importBackup(event.target);
    }
  });

  app.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-form]");
    if (!form) return;
    event.preventDefault();
    const fields = formValues(form);
    if (form.dataset.form === "budgets") {
      const parsed = F.parseBudget({
        transport: Number(fields.transport),
        savings: Number(fields.savings),
        home: Number(fields.home),
        personal: Number(fields.personal),
      });
      if (!parsed.success) {
        showError(
          "budgets-error",
          "Los presupuestos deben ser cantidades válidas, en pesos enteros y no negativas.",
        );
        return;
      }
      const period = store.state.period;
      const saved = store.update((previous) =>
        Object.assign({}, previous, {
          budgets: Object.assign({}, previous.budgets, { [period]: parsed.data }),
        }),
      );
      if (saved) {
        UI.toast.success("Presupuestos del mes actualizados");
        render(true);
      }
    } else if (form.dataset.form === "salary") {
      const parsed = F.parseSalary({
        base: Number(fields.base),
        transport: Number(fields.transport),
        health: Number(fields.health),
        pension: Number(fields.pension),
      });
      if (!parsed.success) {
        showError("salary-error", "Revisa las cantidades y los porcentajes (entre 0 y 100).");
        return;
      }
      const saved = store.update((previous) => Object.assign({}, previous, { salary: parsed.data }));
      if (saved) {
        UI.toast.success("Configuración del sueldo guardada");
        render(true);
      }
    }
  });

  window.addEventListener("hashchange", () => {
    view = currentView();
    filters = V.blankFilters();
    render(false);
  });

  view = currentView();
  render(false);
})();
