/*
 * Vistas de Mis Finanzas. Cada función devuelve HTML como texto; app.js lo
 * inserta en la página y conecta los eventos. Todo texto escrito por el usuario
 * pasa por esc() para evitar inyección de HTML.
 */
(function (root) {
  "use strict";

  const F = root.Finance;
  const I = root.icon;
  const esc = root.UI.esc;
  const money = F.money;
  const pct = (value, target) => Math.round(F.progress(value, target));
  const dot = '<span class="dot"></span>';

  const NAV = [
    { view: "summary", title: "Resumen", path: "#/", icon: "layout-dashboard" },
    { view: "income", title: "Ingresos", path: "#/ingresos", icon: "arrow-down-left" },
    { view: "expense", title: "Gastos", path: "#/gastos", icon: "arrow-up-right" },
    { view: "movements", title: "Movimientos", path: "#/movimientos", icon: "arrow-left-right" },
    { view: "budgets", title: "Presupuestos", path: "#/presupuestos", icon: "wallet" },
    { view: "savings", title: "Ahorros", path: "#/ahorros", icon: "piggy-bank" },
    { view: "reports", title: "Reportes", path: "#/reportes", icon: "chart-no-axes-combined" },
  ];

  const ROUTES = {
    "/": "summary",
    "/ingresos": "income",
    "/gastos": "expense",
    "/movimientos": "movements",
    "/presupuestos": "budgets",
    "/ahorros": "savings",
    "/reportes": "reports",
    "/configuracion": "settings",
  };

  const META = {
    summary: {
      title: "Resumen",
      description:
        "Administra tu sueldo, gastos, ahorro y compromisos personales en pesos colombianos.",
      subtitle: "Un vistazo a tus finanzas. Cada decisión cuenta.",
    },
    income: {
      title: "Ingresos",
      description: "Registra y consulta tus ingresos reales, sueldo y bonificaciones en COP.",
      subtitle: "El dinero que recibes, siempre bajo control.",
    },
    expense: {
      title: "Gastos",
      description:
        "Organiza tus gastos de transporte, hogar y personales sin confundirlos con el ahorro.",
      subtitle: "Tus gastos, claros y organizados.",
    },
    movements: {
      title: "Movimientos",
      description:
        "Consulta, busca, filtra y edita tu historial de ingresos, gastos y aportes al ahorro.",
      subtitle: "La historia completa de tu dinero.",
    },
    budgets: {
      title: "Presupuestos",
      description:
        "Distribuye tus ingresos entre transporte, ahorro, aporte en casa y dinero personal.",
      subtitle: "Un equilibrio entre tus responsabilidades y tus gustos.",
    },
    savings: {
      title: "Ahorros",
      description:
        "Sigue tu meta mensual de ahorro, crea objetivos y consulta tus aportes acumulados.",
      subtitle: "Pequeños pasos hoy, grandes posibilidades mañana.",
    },
    reports: {
      title: "Reportes",
      description:
        "Compara tus ingresos y gastos, analiza categorías y revisa la evolución de tu ahorro.",
      subtitle: "Tus números reales, una perspectiva más clara.",
    },
    settings: {
      title: "Configuración",
      description:
        "Actualiza tu sueldo y deducciones, descarga tus datos y restaura respaldos personales.",
      subtitle: "Tus finanzas, a tu medida.",
    },
  };

  const CAT_ICON = { transport: "bus", savings: "piggy-bank", home: "house", personal: "sparkles" };
  const TYPE_NAMES = { income: "Ingreso", expense: "Gasto", saving: "Ahorro" };

  const byDateDesc = (a, b) => b.date.localeCompare(a.date);
  const sum = (rows) => rows.reduce((a, m) => a + m.amount, 0);

  /* ---------- Piezas pequeñas ---------- */
  function statCard(o) {
    return (
      '<article class="stat-card' +
      (o.salary ? " salary" : "") +
      '"><div class="stat-label"><span>' +
      esc(o.label) +
      '</span><span class="small-icon">' +
      I(o.icon, 15) +
      '</span></div><div class="stat-value">' +
      money(o.value) +
      '</div><div class="stat-foot">' +
      (o.salary ? I("shield-check", 12) : dot) +
      esc(o.foot) +
      "</div></article>"
    );
  }

  function progressBar(value, target) {
    const percent = target > 0 ? Math.max(0, Math.min(100, (value / target) * 100)) : 0;
    return (
      '<svg class="progress-track" viewBox="0 0 100 5" preserveAspectRatio="none" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
      Math.round(percent) +
      '" aria-label="Progreso"><rect width="' +
      percent +
      '" height="5" rx="2"/></svg>'
    );
  }

  function budgetCards(s) {
    return (
      '<div class="budget-grid">' +
      F.categories
        .map((c) => {
          const used = s.used[c.key];
          const target = s.budget[c.key];
          const percent = F.progress(used, target);
          const remaining = target - used;
          const statusIcon =
            remaining < 0
              ? I("arrow-up-right", 12)
              : used >= target && target > 0
                ? I("check", 12)
                : dot;
          const statusText =
            remaining < 0
              ? "Excedido en " + money(-remaining)
              : c.key === "savings" || c.key === "home"
                ? remaining === 0
                  ? "Compromiso cumplido"
                  : "Pendiente: " + money(remaining)
                : percent >= 90
                  ? "Cerca del límite · " + money(remaining) + " restantes"
                  : "Disponible: " + money(remaining);
          return (
            '<article class="budget-card ' +
            c.key +
            '"><div class="budget-top"><span class="category-icon">' +
            I(CAT_ICON[c.key], 17) +
            "</span>" +
            esc(c.name) +
            '</div><div class="budget-value">' +
            money(target) +
            '</div><div class="budget-unit">' +
            esc(c.hint) +
            "</div>" +
            progressBar(used, target) +
            '<div class="budget-detail"><span>' +
            (c.key === "savings" ? "Ahorrado" : "Utilizado") +
            " <strong>" +
            money(used) +
            "</strong></span><span>" +
            Math.round(percent) +
            '%</span></div><div class="budget-status">' +
            statusIcon +
            esc(statusText) +
            "</div></article>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  /* ---------- Gráficos ---------- */
  function budgetChart(budget) {
    const total = Object.values(budget).reduce((a, b) => a + b, 0);
    let offset = 0;
    const slices = F.categories
      .map((c) => {
        const length = total > 0 ? (budget[c.key] / total) * 408.407 : 0;
        const previous = offset;
        offset += length;
        const dash = Math.max(0, length - 3);
        return (
          '<circle class="donut-slice ' +
          c.key +
          '" cx="80" cy="80" r="65" stroke-width="17" stroke-dasharray="' +
          dash +
          " " +
          (408.407 - dash) +
          '" stroke-dashoffset="' +
          -previous +
          '" transform="rotate(-90 80 80)"/>'
        );
      })
      .join("");
    const legend = F.categories
      .map(
        (c) =>
          '<div class="legend-row ' +
          c.key +
          '"><span class="legend-dot"></span><span>' +
          esc(c.name) +
          "</span><strong>" +
          (total > 0 ? ((budget[c.key] / total) * 100).toFixed(1) : "0") +
          "%</strong></div>",
      )
      .join("");
    return (
      '<section class="panel"><div class="panel-head"><h2>Así se distribuye tu sueldo</h2><span class="panel-tag">Presupuesto</span></div>' +
      '<p class="panel-description">Un lugar para cada peso de tu ingreso.</p>' +
      '<div class="distribution"><svg viewBox="0 0 160 160" class="donut" role="img" aria-label="Distribución del presupuesto: ' +
      esc(money(total)) +
      '"><circle cx="80" cy="80" r="65" stroke-width="17" class="donut-base"/>' +
      slices +
      '<text x="80" y="74" text-anchor="middle" class="donut-sub">TOTAL ASIGNADO</text><text x="80" y="94" text-anchor="middle" class="donut-main">' +
      esc(money(total)) +
      '</text></svg><div class="legend">' +
      legend +
      "</div></div></section>"
    );
  }

  function comparisonChart(data, period, savingOnly) {
    const compact = new Intl.NumberFormat("es-CO", { notation: "compact", maximumFractionDigits: 1 });
    const points = Array.from({ length: 6 }, (_, i) => {
      const month = F.shiftMonth(period, i - 5);
      const s = F.summarize(data, month);
      return {
        label: new Date(month + "-02T12:00:00")
          .toLocaleDateString("es-CO", { month: "short" })
          .replace(".", ""),
        income: s.income,
        expense: s.expenses,
        saving: s.used.savings,
      };
    });
    const max = Math.max(
      1,
      ...points.flatMap((p) => (savingOnly ? [p.saving] : [p.income, p.expense])),
    );
    const nonempty = points.some((p) =>
      savingOnly ? p.saving > 0 : p.income > 0 || p.expense > 0,
    );
    const grid = [0, 1, 2, 3]
      .map(
        (i) =>
          '<g><line x1="45" x2="435" y1="' +
          (12 + i * 36) +
          '" y2="' +
          (12 + i * 36) +
          '" class="chart-grid"/><text x="37" y="' +
          (15 + i * 36) +
          '" text-anchor="end" class="chart-text">' +
          (nonempty ? compact.format(max * (1 - i / 3)) : i === 3 ? "0" : "—") +
          "</text></g>",
      )
      .join("");
    const bars = points
      .map((p, i) => {
        const x = 60 + i * 64;
        const label =
          '<text x="' + (x + 14) + '" y="148" text-anchor="middle" class="chart-text">' + esc(p.label) + "</text>";
        if (savingOnly) {
          const h = (p.saving / max) * 108;
          return (
            "<g>" +
            label +
            '<rect x="' +
            (x + 3) +
            '" y="' +
            (120 - h) +
            '" width="24" height="' +
            h +
            '" rx="3" class="chart-savings"><title>' +
            esc(p.label + ": " + money(p.saving)) +
            "</title></rect></g>"
          );
        }
        const hi = (p.income / max) * 108;
        const he = (p.expense / max) * 108;
        return (
          "<g>" +
          label +
          '<rect x="' +
          x +
          '" y="' +
          (120 - hi) +
          '" width="13" height="' +
          hi +
          '" rx="3" class="chart-income"><title>' +
          esc("Ingresos " + p.label + ": " + money(p.income)) +
          '</title></rect><rect x="' +
          (x + 18) +
          '" y="' +
          (120 - he) +
          '" width="13" height="' +
          he +
          '" rx="3" class="chart-expense"><title>' +
          esc("Gastos " + p.label + ": " + money(p.expense)) +
          "</title></rect></g>"
        );
      })
      .join("");
    const legend = savingOnly
      ? '<span class="transport"><i class="legend-dot"></i>Aportes al ahorro</span>'
      : '<span class="savings"><i class="legend-dot"></i>Ingresos</span><span class="home"><i class="legend-dot"></i>Gastos de consumo</span>';
    return (
      '<section class="panel"><div class="panel-head"><h2>' +
      (savingOnly ? "Evolución de tu ahorro" : "Ingresos vs. gastos") +
      '</h2><span class="panel-tag">Últimos 6 meses</span></div><p class="panel-description">' +
      (savingOnly ? "Cada aporte suma a tu futuro." : "Tu actividad real, mes a mes.") +
      '</p><div class="chart-wrap"><svg viewBox="0 0 440 160" class="comparison-chart" role="img" aria-label="' +
      (nonempty
        ? "Comparación mensual de movimientos registrados"
        : "Sin movimientos registrados en los últimos seis meses") +
      '">' +
      grid +
      bars +
      "</svg>" +
      (nonempty ? "" : '<p class="empty-chart">Todavía no hay movimientos en este periodo</p>') +
      '<div class="chart-legend">' +
      legend +
      "</div></div></section>"
    );
  }

  /* ---------- Movimientos ---------- */
  function movementsTable(rows) {
    if (!rows.length)
      return (
        '<div class="empty-state">' +
        I("arrow-left-right", 26) +
        "<h3>Tus movimientos aparecerán aquí</h3><p>Aún no hay registros que coincidan con este periodo.</p>" +
        '<button type="button" class="btn btn-outline btn-sm" data-action="new-movement">' +
        I("plus") +
        "Registrar movimiento</button></div>"
      );
    const body = rows
      .map((m) => {
        const key = F.movementCategory(m);
        const icon = m.type === "income" ? "arrow-down-left" : CAT_ICON[key];
        const date = new Date(m.date + "T12:00:00").toLocaleDateString("es-CO", {
          day: "2-digit",
          month: "short",
        });
        return (
          "<tr><td><div class=\"movement-title\"><span class=\"category-icon " +
          (m.type === "income" ? "savings" : key) +
          '">' +
          I(icon, 16) +
          "</span><span>" +
          esc(m.description) +
          '<span class="movement-category">' +
          esc(m.category) +
          (m.type === "saving" ? " · Transferencia interna" : "") +
          '</span></span></div></td><td class="hide-mobile">' +
          esc(date) +
          '</td><td class="hide-mobile"><span class="type-pill ' +
          m.type +
          '">' +
          TYPE_NAMES[m.type] +
          '</span></td><td class="movement-amount' +
          (m.type === "income" ? " text-primary" : "") +
          '">' +
          (m.type === "income" ? "+" : "−") +
          money(m.amount) +
          '</td><td><div class="flex"><button type="button" class="btn btn-ghost btn-icon" data-action="edit-movement" data-id="' +
          esc(m.id) +
          '" aria-label="Editar ' +
          esc(m.description) +
          '" title="Editar movimiento">' +
          I("pencil", 13) +
          '</button><button type="button" class="btn btn-ghost btn-icon" data-action="delete-movement" data-id="' +
          esc(m.id) +
          '" aria-label="Eliminar ' +
          esc(m.description) +
          '" title="Eliminar movimiento">' +
          I("trash-2", 13) +
          "</button></div></td></tr>"
        );
      })
      .join("");
    return (
      '<table class="movement-table"><thead><tr><th>Descripción</th><th class="hide-mobile">Fecha</th><th class="hide-mobile">Tipo</th><th>Cantidad</th><th><span class="sr-only">Acciones</span></th></tr></thead><tbody>' +
      body +
      "</tbody></table>"
    );
  }

  function blankFilters() {
    return { search: "", type: "", category: "", from: "", to: "" };
  }

  function hasFilters(f) {
    return Boolean(f.search || f.type || f.category || f.from || f.to);
  }

  function filteredRows(view, state, f) {
    const s = F.summarize(state.data, state.period);
    const q = f.search.toLocaleLowerCase("es");
    return s.movements
      .filter(
        (m) =>
          (view !== "income" || m.type === "income") &&
          (view !== "expense" || m.type === "expense") &&
          (!f.type || m.type === f.type) &&
          (!f.category || m.category === f.category) &&
          m.description.toLocaleLowerCase("es").includes(q) &&
          (!f.from || m.date >= f.from) &&
          (!f.to || m.date <= f.to),
      )
      .sort(byDateDesc);
  }

  function movementList(view, rows) {
    const heading =
      view === "income"
        ? "Ingresos registrados"
        : view === "expense"
          ? "Gastos registrados"
          : "Todos los movimientos";
    return (
      '<div class="movement-head"><h2>' +
      heading +
      '</h2><span class="text-xs text-muted">' +
      rows.length +
      " registros</span></div>" +
      movementsTable(rows)
    );
  }

  function movementSection(view, state, f) {
    const cats = Array.from(new Set(F.incomeCategories.concat(F.expenseCategories, ["Ahorro"])));
    const typeSelect =
      view === "movements"
        ? '<select class="field" aria-label="Filtrar por tipo" data-filter="type">' +
          [
            ["", "Todos los tipos"],
            ["income", "Ingresos"],
            ["expense", "Gastos"],
            ["saving", "Ahorros"],
          ]
            .map(
              (o) =>
                '<option value="' + o[0] + '"' + (f.type === o[0] ? " selected" : "") + ">" + o[1] + "</option>",
            )
            .join("") +
          "</select>"
        : "";
    return (
      '<section class="movement-section"><div class="filters">' +
      '<div class="search-field">' +
      I("search", 15) +
      '<input class="field" aria-label="Buscar movimientos" placeholder="Buscar por descripción…" data-filter="search" value="' +
      esc(f.search) +
      '"></div>' +
      typeSelect +
      '<select class="field" aria-label="Filtrar por categoría" data-filter="category"><option value="">Todas las categorías</option>' +
      cats
        .map((c) => "<option" + (f.category === c ? " selected" : "") + ">" + esc(c) + "</option>")
        .join("") +
      '</select><input class="field" type="date" aria-label="Desde" data-filter="from" value="' +
      esc(f.from) +
      '"><input class="field" type="date" aria-label="Hasta" data-filter="to" value="' +
      esc(f.to) +
      '"><button type="button" class="btn btn-ghost btn-icon" id="clear-filters" data-action="clear-filters" title="Limpiar filtros" aria-label="Limpiar filtros"' +
      (hasFilters(f) ? "" : " hidden") +
      ">" +
      I("x") +
      '</button></div><div id="movement-list">' +
      movementList(view, filteredRows(view, state, f)) +
      "</div></section>"
    );
  }

  /* ---------- Vistas ---------- */
  function summaryView(state) {
    const { data, period } = state;
    const s = F.summarize(data, period);
    const recent = s.movements.slice().sort(byDateDesc).slice(0, 4);
    return (
      '<div class="stats-grid">' +
      statCard({
        label: "Ingreso neto mensual",
        value: s.expected,
        foot: "Después de salud y pensión · Estimado",
        icon: "wallet",
        salary: true,
      }) +
      statCard({
        label: "Disponible para ti",
        value: s.available,
        foot: s.income ? "Después de reservar tus compromisos" : "Sin ingresos registrados aún",
        icon: "arrow-up-right",
      }) +
      statCard({
        label: "Gastos del mes",
        value: s.expenses,
        foot: s.movements.filter((m) => m.type === "expense").length + " gastos registrados · Sin ahorro",
        icon: "arrow-down-right",
      }) +
      statCard({
        label: "Ahorrado este mes",
        value: s.used.savings,
        foot: pct(s.used.savings, s.budget.savings) + "% de tu meta de " + money(s.budget.savings),
        icon: "piggy-bank",
      }) +
      '</div><div class="section-heading"><h2>Tu presupuesto, en equilibrio</h2><a class="btn btn-link btn-sm" href="#/presupuestos">Administrar ' +
      I("arrow-right", 13) +
      "</a></div>" +
      budgetCards(s) +
      '<div class="analysis-grid">' +
      budgetChart(s.budget) +
      comparisonChart(data, period, false) +
      '</div><section class="movement-section"><div class="movement-head"><h2>Últimos movimientos</h2><a class="btn btn-link btn-sm" href="#/movimientos">Ver todos ' +
      I("arrow-right", 13) +
      "</a></div>" +
      movementsTable(recent) +
      "</section>"
    );
  }

  function movementsView(view, state, filters) {
    const s = F.summarize(state.data, state.period);
    return (
      '<div class="stats-grid">' +
      statCard({
        label: "Ingresos recibidos",
        value: s.income,
        foot: "Dinero realmente registrado este mes",
        icon: "arrow-down-left",
        salary: true,
      }) +
      statCard({
        label: "Gastos de consumo",
        value: s.expenses,
        foot: "Sin incluir transferencias al ahorro",
        icon: "arrow-up-right",
      }) +
      statCard({
        label: "Saldo en cuenta",
        value: s.cash,
        foot: "Ingresos menos gastos y ahorro",
        icon: "wallet",
      }) +
      statCard({
        label: "Compromisos pendientes",
        value: s.reserved,
        foot: "Transporte, hogar y ahorro",
        icon: "shield-check",
      }) +
      "</div>" +
      movementSection(view, state, filters) +
      (view === "expense"
        ? '<div class="notice mt-5">' +
          I("circle-help", 16) +
          "Los aportes al ahorro se registran como transferencias internas. No se incluyen como gastos de consumo.</div>"
        : "")
    );
  }

  function budgetsView(state) {
    const { data, period } = state;
    const s = F.summarize(data, period);
    const total = Object.values(s.budget).reduce((a, b) => a + b, 0);
    const fields = F.categories
      .map(
        (c) =>
          '<label class="form-field">' +
          esc(c.name) +
          ' (COP)<input class="field" type="number" min="0" step="1" max="1000000000000" name="' +
          c.key +
          '" value="' +
          s.budget[c.key] +
          '" required></label>',
      )
      .join("");
    return (
      budgetCards(s) +
      '<section class="panel settings-panel mt-6"><div class="settings-section"><h2>Tu distribución mensual</h2><p>Presupuestos de ' +
      esc(F.monthLabel(period)) +
      '. Los cambios no modifican tus movimientos ni otros periodos.</p><form data-form="budgets">' +
      '<p class="form-error" role="alert" id="budgets-error" hidden></p><div class="form-grid">' +
      fields +
      '</div><div class="salary-breakdown"><span>Total asignado actualmente</span><strong>' +
      money(total) +
      "</strong></div>" +
      (total > s.expected
        ? '<p class="form-error mt-4">Tus presupuestos superan el ingreso neto estimado.</p>'
        : "") +
      '<div class="form-actions"><button type="submit" class="btn">Guardar presupuestos</button></div></form></div>' +
      '<div class="settings-section"><h2>Tu recorrido de transporte</h2><p>Ida: ' +
      money(3000) +
      " + " +
      money(2500) +
      " · Regreso: " +
      money(2500) +
      " + " +
      money(3000) +
      "<br>Total diario: <strong>" +
      money(11000) +
      "</strong> · 5 días laborables por semana</p></div></section>"
    );
  }

  function savingsView(state) {
    const { data, period } = state;
    const s = F.summarize(data, period);
    const goals = data.goals
      .map((goal) => {
        const amount = sum(data.movements.filter((m) => m.type === "saving" && m.goalId === goal.id));
        const deadline = goal.deadline
          ? " · Hasta " + new Date(goal.deadline + "T12:00:00").toLocaleDateString("es-CO")
          : "";
        return (
          '<article class="goal-card transport"><div class="flex items-center justify-between"><span class="category-icon">' +
          I("target", 21) +
          '</span><div class="flex"><button type="button" class="btn btn-ghost btn-icon" data-action="edit-goal" data-id="' +
          esc(goal.id) +
          '" aria-label="Editar objetivo ' +
          esc(goal.name) +
          '" title="Editar objetivo">' +
          I("pencil") +
          '</button><button type="button" class="btn btn-ghost btn-icon" data-action="delete-goal" data-id="' +
          esc(goal.id) +
          '" aria-label="Eliminar objetivo ' +
          esc(goal.name) +
          '" title="Eliminar objetivo">' +
          I("trash-2") +
          "</button></div></div><h3>" +
          esc(goal.name) +
          "</h3><p>" +
          esc(goal.description || "Tu próximo propósito financiero") +
          esc(deadline) +
          '</p><div class="budget-value">' +
          money(amount) +
          "</div>" +
          progressBar(amount, goal.target) +
          '<div class="budget-detail"><span>de ' +
          money(goal.target) +
          "</span><strong>" +
          pct(amount, goal.target) +
          "%</strong></div><p>Faltan " +
          money(Math.max(0, goal.target - amount)) +
          '</p><button type="button" class="btn btn-outline mt-2 w-full" data-action="new-movement" data-type="saving" data-goal="' +
          esc(goal.id) +
          '">' +
          I("plus") +
          "Aportar a este objetivo</button></article>"
        );
      })
      .join("");
    const contributions = s.movements.filter((m) => m.type === "saving").sort(byDateDesc);
    const history = contributions.length
      ? '<div class="p-5 space-y-4">' +
        contributions
          .map(
            (m) =>
              '<div class="flex justify-between gap-3 text-xs"><span>' +
              esc(m.description) +
              '<small class="block mt-1 text-muted">' +
              esc(m.date) +
              "</small></span><strong>" +
              money(m.amount) +
              "</strong></div>",
          )
          .join("") +
        "</div>"
      : '<div class="empty-state">' +
        I("piggy-bank", 25) +
        "<h3>Tu primer aporte es el comienzo</h3><p>Todavía no has registrado ahorros este mes.</p></div>";
    return (
      '<div class="stats-grid">' +
      statCard({
        label: "Ahorro acumulado",
        value: s.accumulated,
        foot: "Todos tus aportes, de todos los meses",
        icon: "piggy-bank",
        salary: true,
      }) +
      statCard({
        label: "Ahorrado este mes",
        value: s.used.savings,
        foot: pct(s.used.savings, s.budget.savings) + "% de tu meta mensual",
        icon: "trending-up",
      }) +
      statCard({
        label: "Meta mensual",
        value: s.budget.savings,
        foot: "Tu compromiso contigo mismo",
        icon: "target",
      }) +
      statCard({
        label: "Falta para tu meta",
        value: Math.max(0, s.budget.savings - s.used.savings),
        foot: s.used.savings >= s.budget.savings ? "¡Meta del mes cumplida!" : "Un aporte a la vez",
        icon: "wallet",
      }) +
      '</div><div class="section-heading"><h2>Mis objetivos de ahorro</h2><button type="button" class="btn btn-outline btn-sm" data-action="new-goal">' +
      I("plus") +
      'Nuevo objetivo</button></div><div class="goals-grid"><article class="goal-card savings"><div class="flex items-center justify-between"><span class="category-icon">' +
      I("piggy-bank", 21) +
      '</span><span class="panel-tag">Mensual</span></div><h3>Ahorro del mes</h3><p>' +
      esc(F.monthLabel(period)) +
      ' · Tu meta principal</p><div class="budget-value">' +
      money(s.used.savings) +
      "</div>" +
      progressBar(s.used.savings, s.budget.savings) +
      '<div class="budget-detail"><span>de ' +
      money(s.budget.savings) +
      "</span><strong>" +
      pct(s.used.savings, s.budget.savings) +
      '%</strong></div><button type="button" class="btn mt-5 w-full" data-action="new-movement" data-type="saving">' +
      I("plus") +
      "Registrar aporte</button></article>" +
      goals +
      '</div><div class="analysis-grid">' +
      comparisonChart(data, period, true) +
      '<section class="panel"><div class="panel-head"><h2>Historial de aportes</h2></div>' +
      history +
      "</section></div>"
    );
  }

  function reportsView(state) {
    const { data, period } = state;
    const s = F.summarize(data, period);
    const expenseGroups = F.expenseCategories
      .map((category) => ({
        category,
        total: sum(s.movements.filter((m) => m.type === "expense" && m.category === category)),
      }))
      .filter((g) => g.total > 0);
    const daysInMonth = new Date(Number(period.slice(0, 4)), Number(period.slice(5)), 0).getDate();
    const weeks = [0, 1, 2, 3, 4]
      .filter((i) => i * 7 + 1 <= daysInMonth)
      .map((i) => {
        const total = sum(
          s.movements.filter(
            (m) =>
              m.type === "expense" &&
              m.category === "Transporte" &&
              Math.floor((Number(m.date.slice(-2)) - 1) / 7) === i,
          ),
        );
        return (
          '<div><div class="flex justify-between text-xs mb-2"><span>Días ' +
          (i * 7 + 1) +
          "–" +
          Math.min(i * 7 + 7, daysInMonth) +
          "</span><strong>" +
          money(total) +
          "</strong></div>" +
          progressBar(total, s.budget.transport) +
          "</div>"
        );
      })
      .join("");
    const groups = expenseGroups.length
      ? '<div class="p-6 space-y-5 personal">' +
        expenseGroups
          .map(
            (g) =>
              '<div><div class="flex justify-between text-xs mb-2"><span>' +
              esc(g.category) +
              "</span><strong>" +
              money(g.total) +
              "</strong></div>" +
              progressBar(g.total, s.expenses) +
              "</div>",
          )
          .join("") +
        "</div>"
      : '<div class="empty-state">' +
        I("wallet", 25) +
        "<h3>Sin gastos registrados</h3><p>El gasto de cada categoría aparecerá cuando lo registres.</p></div>";
    const compliance = F.categories
      .map(
        (c) =>
          '<div class="' +
          c.key +
          '"><div class="flex justify-between text-xs mb-2"><span>' +
          esc(c.name) +
          "</span><strong>" +
          pct(s.used[c.key], s.budget[c.key]) +
          "%</strong></div>" +
          progressBar(s.used[c.key], s.budget[c.key]) +
          '<p class="form-hint mt-1">' +
          money(s.used[c.key]) +
          " de " +
          money(s.budget[c.key]) +
          "</p></div>",
      )
      .join("");
    return (
      '<div class="analysis-grid mt-0">' +
      comparisonChart(data, period, false) +
      comparisonChart(data, period, true) +
      budgetChart(s.budget) +
      '<section class="panel"><div class="panel-head"><h2>Gastos por categoría</h2><span class="panel-tag">' +
      money(s.expenses) +
      "</span></div>" +
      groups +
      '</section><section class="panel"><div class="panel-head"><h2>Transporte por semana</h2></div><div class="p-6 space-y-5 transport">' +
      weeks +
      '</div></section><section class="panel"><div class="panel-head"><h2>Cumplimiento de presupuestos</h2></div><div class="p-6 space-y-5">' +
      compliance +
      "</div></section></div>"
    );
  }

  function settingsView(state) {
    const sal = state.data.salary;
    const field = (label, name, value, extra, hint) =>
      '<label class="form-field">' +
      label +
      '<input class="field" name="' +
      name +
      '" type="number" min="0" ' +
      extra +
      ' value="' +
      value +
      '" required>' +
      (hint ? '<span class="form-hint">' + hint + "</span>" : "") +
      "</label>";
    return (
      '<section class="panel settings-panel"><div class="settings-section"><h2>Tu sueldo y deducciones</h2><p>El auxilio de transporte no se incluye en la base de salud y pensión.</p><form data-form="salary">' +
      '<p class="form-error" role="alert" id="salary-error" hidden></p><div class="form-grid">' +
      field("Salario base bruto (COP)", "base", sal.base, 'step="1" max="1000000000000"') +
      field("Auxilio de transporte (COP)", "transport", sal.transport, 'step="1" max="1000000000000"') +
      field(
        "Salud (%)",
        "health",
        sal.health,
        'max="100" step="0.01"',
        "Deducción: " + money(Math.round((sal.base * sal.health) / 100)),
      ) +
      field(
        "Pensión (%)",
        "pension",
        sal.pension,
        'max="100" step="0.01"',
        "Deducción: " + money(Math.round((sal.base * sal.pension) / 100)),
      ) +
      '</div><div class="salary-breakdown"><span>Ingreso neto mensual estimado</span><strong>' +
      money(F.netSalary(sal)) +
      '</strong></div><div class="form-actions"><button type="submit" class="btn">Guardar configuración</button></div></form></div>' +
      '<div class="settings-section"><h2>Respaldo de tus finanzas</h2><p>Tus datos se guardan en este navegador y dispositivo. Descarga un respaldo antes de borrar los datos del navegador o cambiar de equipo.</p><div class="flex flex-wrap gap-3">' +
      '<button type="button" class="btn btn-outline" data-action="download-backup">' +
      I("download") +
      'Descargar respaldo</button><button type="button" class="btn btn-outline" data-action="import-backup">' +
      I("upload") +
      'Importar respaldo</button><input type="file" id="import-file" accept="application/json,.json" class="hidden" aria-label="Importar archivo de respaldo"></div></div>' +
      '<div class="settings-section"><h2>Acerca de Mis Finanzas</h2><p>Moneda: peso colombiano (COP). Las deducciones se redondean a pesos enteros. El sueldo estimado es una referencia; el dinero disponible se calcula a partir de los ingresos que registras, los gastos, los ahorros y los compromisos pendientes.</p></div></section>'
    );
  }

  /* ---------- Estructura de la página ---------- */
  function shell(view, state, filters) {
    const meta = META[view];
    const { period, storageError, ready } = state;
    const nav = NAV.map(
      (n) =>
        '<a class="nav-item' +
        (view === n.view ? " active" : "") +
        '" href="' +
        n.path +
        '"' +
        (view === n.view ? ' aria-current="page"' : "") +
        ' data-action="nav">' +
        I(n.icon, 18) +
        n.title +
        "</a>",
    ).join("");
    const newLabel =
      view === "savings"
        ? "Registrar aporte"
        : view === "income"
          ? "Nuevo ingreso"
          : view === "expense"
            ? "Nuevo gasto"
            : "Nuevo movimiento";
    const showNew = view !== "settings" && view !== "budgets" && view !== "reports";
    let body;
    if (view === "summary") body = summaryView(state);
    else if (view === "income" || view === "expense" || view === "movements")
      body = movementsView(view, state, filters);
    else if (view === "budgets") body = budgetsView(state);
    else if (view === "savings") body = savingsView(state);
    else if (view === "reports") body = reportsView(state);
    else body = settingsView(state);
    return (
      '<div class="app-shell"><div class="backdrop" id="backdrop" data-action="close-menu" hidden></div>' +
      '<aside class="sidebar" id="sidebar"><div class="brand"><span class="brand-icon">' +
      I("dollar-sign", 20) +
      '</span>Mis Finanzas<button type="button" class="btn btn-ghost btn-icon mobile-menu ml-auto" data-action="close-menu" aria-label="Cerrar menú">' +
      I("x") +
      '</button></div><div class="nav-label">Tu espacio financiero</div><nav aria-label="Navegación principal" class="nav-list">' +
      nav +
      '</nav><div class="sidebar-bottom"><a class="nav-item' +
      (view === "settings" ? " active" : "") +
      '" href="#/configuracion" data-action="nav">' +
      I("settings-2", 18) +
      'Configuración</a><div class="local-state">' +
      I("shield-check", 13) +
      (ready ? "Datos guardados en este dispositivo" : "Cargando tus datos…") +
      '</div><div class="profile"><span class="avatar">ML</span><div><div class="profile-name">Miguel León</div><div class="profile-sub">Mi cuenta personal</div></div><a class="btn btn-ghost btn-icon" href="#/configuracion" title="Configuración de cuenta" aria-label="Configuración de cuenta" data-action="nav">' +
      I("chevron-down", 14) +
      "</a></div></div></aside>" +
      '<div class="main-shell"><header class="topbar"><div class="breadcrumb"><button type="button" class="btn btn-ghost btn-icon mobile-menu" data-action="open-menu" aria-label="Abrir menú">' +
      I("menu") +
      "</button><span>Mi espacio</span>" +
      I("chevron-right", 12) +
      "<strong>" +
      meta.title +
      '</strong></div><div class="topbar-right"><span class="currency-label">COP · Peso colombiano</span><button type="button" class="btn btn-ghost btn-icon" data-action="help" title="Estado de tus compromisos" aria-label="Ver compromisos pendientes">' +
      I("bell", 17) +
      '</button><span class="avatar size-8">ML</span></div></header>' +
      '<main class="workspace"><div class="page-heading"><div>' +
      (view === "summary" ? '<div class="eyebrow">Tu dinero, con propósito</div>' : "") +
      "<h1>" +
      (view === "summary" ? "Hola, Miguel" : meta.title) +
      '</h1><p class="subtitle">' +
      meta.subtitle +
      '</p></div><div class="heading-actions">' +
      (view !== "settings"
        ? '<div class="period-control"><button type="button" class="btn btn-ghost btn-icon size-7" data-action="prev-month" aria-label="Mes anterior" title="Mes anterior">' +
          I("chevron-left", 14) +
          '</button><input type="month" id="period-input" aria-label="Periodo financiero" value="' +
          esc(period) +
          '"><button type="button" class="btn btn-ghost btn-icon size-7" data-action="next-month" aria-label="Mes siguiente" title="Mes siguiente">' +
          I("chevron-right", 14) +
          "</button></div>"
        : "") +
      (showNew
        ? '<button type="button" class="btn" data-action="new-movement"' +
          (ready ? "" : " disabled") +
          ">" +
          I("plus") +
          newLabel +
          "</button>"
        : "") +
      "</div></div>" +
      (storageError ? '<p role="alert" class="form-error mb-5">' + esc(storageError) + "</p>" : "") +
      body +
      '<footer class="footer"><span class="flex items-center gap-1">' +
      I("shield-check", 11) +
      "Tus finanzas son personales. Tus datos también.</span><span>" +
      esc(F.monthLabel(period)) +
      " · COP</span></footer></main></div></div>"
    );
  }

  /* ---------- Formularios de los diálogos ---------- */
  const defaultCategory = (type) =>
    type === "income" ? "Salario" : type === "saving" ? "Ahorro" : "Transporte";

  const option = (value, label, selected) =>
    '<option value="' + esc(value) + '"' + (selected ? " selected" : "") + ">" + esc(label) + "</option>";

  function movementFormFields(v, goals, editing) {
    const cats = v.type === "income" ? F.incomeCategories : F.expenseCategories;
    const catList = cats.indexOf(v.category) >= 0 ? cats : [v.category].concat(cats);
    const methods =
      F.paymentMethods.indexOf(v.method) >= 0 ? F.paymentMethods : [v.method].concat(F.paymentMethods);
    const placeholder =
      v.type === "income"
        ? "Ej. Sueldo de noviembre"
        : v.type === "saving"
          ? "Ej. Aporte de mi quincena"
          : "Ej. Autobuses de hoy";
    const categoryOrGoal =
      v.type !== "saving"
        ? '<label class="form-field">Categoría<select name="category" aria-label="Categoría" class="field">' +
          catList.map((c) => option(c, c, c === v.category)).join("") +
          "</select></label>"
        : '<label class="form-field">Objetivo<select name="goalId" class="field">' +
          option("", "Ahorro general", v.goalId === "") +
          goals.map((g) => option(g.id, g.name, g.id === v.goalId)).join("") +
          "</select></label>";
    return (
      '<p role="alert" class="form-error" id="movement-error" hidden></p><div class="form-grid">' +
      '<label class="form-field full">Tipo de movimiento<select name="type" class="field">' +
      option("expense", "Gasto", v.type === "expense") +
      option("income", "Ingreso", v.type === "income") +
      option("saving", "Aporte al ahorro", v.type === "saving") +
      '</select></label><label class="form-field full">Descripción<input autofocus class="field" name="description" placeholder="' +
      esc(placeholder) +
      '" value="' +
      esc(v.description) +
      '" maxlength="120" required></label>' +
      '<label class="form-field">Cantidad (COP)<input class="field" name="amount" type="number" min="1" step="1" max="1000000000000" placeholder="0" value="' +
      esc(v.amount) +
      '" required></label><label class="form-field">Fecha<input class="field" name="date" type="date" value="' +
      esc(v.date) +
      '" required></label>' +
      categoryOrGoal +
      '<label class="form-field">' +
      (v.type === "income" ? "Método de recepción" : "Método de pago") +
      '<select name="method" class="field">' +
      methods.map((m) => option(m, m, m === v.method)).join("") +
      '</select></label><label class="form-field full">Notas <span class="form-hint">Opcional</span><textarea class="field" name="notes" maxlength="1000" placeholder="Un detalle que quieras recordar…">' +
      esc(v.notes) +
      "</textarea></label>" +
      (v.type === "income"
        ? '<p class="form-hint col-span-2">Registra el dinero realmente recibido. Si registras el salario neto con el auxilio incluido, no vuelvas a registrar el auxilio.</p>'
        : "") +
      '</div><div class="form-actions"><button type="button" class="btn btn-outline" data-dialog-close>Cancelar</button><button type="submit" class="btn">' +
      (editing ? "Guardar cambios" : "Registrar movimiento") +
      "</button></div>"
    );
  }

  const movementDescription = (type) =>
    type === "saving"
      ? "Tu aporte aumenta el ahorro, no los gastos de consumo."
      : "Cada movimiento cuenta para tu balance del mes.";

  function goalFormFields(goal) {
    const g = goal || { name: "", target: "", deadline: "", description: "" };
    return (
      '<p role="alert" class="form-error" id="goal-error" hidden></p><div class="form-grid">' +
      '<label class="form-field full">Nombre<input class="field" name="name" placeholder="Ej. Fondo de emergencia" maxlength="80" value="' +
      esc(g.name) +
      '" required></label><label class="form-field">Meta (COP)<input class="field" type="number" name="target" min="1" step="1" max="1000000000000" value="' +
      esc(g.target) +
      '" required></label><label class="form-field">Fecha límite (opcional)<input class="field" name="deadline" type="date" value="' +
      esc(g.deadline) +
      '"></label><label class="form-field full">Descripción<textarea class="field" name="description" maxlength="500">' +
      esc(g.description) +
      '</textarea></label></div><div class="form-actions"><button type="button" class="btn btn-outline" data-dialog-close>Cancelar</button><button type="submit" class="btn">Guardar objetivo</button></div>'
    );
  }

  function helpContent(state) {
    const s = F.summarize(state.data, state.period);
    const rows = F.categories
      .filter((c) => c.key !== "personal")
      .map(
        (c) =>
          '<div class="flex justify-between text-sm"><span>' +
          esc(c.name) +
          "</span><strong>" +
          money(Math.max(0, s.budget[c.key] - s.used[c.key])) +
          " pendientes</strong></div>",
      )
      .join("");
    return (
      '<div class="space-y-4">' +
      rows +
      '<div class="notice">Ingresos registrados: ' +
      money(s.income) +
      ". " +
      (s.shortfall > 0
        ? "Faltan " + money(s.shortfall) + " para cubrir las reservas pendientes."
        : "Tus compromisos están cubiertos con el saldo registrado.") +
      "</div></div>"
    );
  }

  root.Views = {
    ROUTES,
    META,
    shell,
    blankFilters,
    hasFilters,
    filteredRows,
    movementList,
    movementFormFields,
    movementDescription,
    goalFormFields,
    helpContent,
    defaultCategory,
  };
})(typeof window !== "undefined" ? window : globalThis);
