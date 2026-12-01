/*
 * Almacenamiento local de Mis Finanzas.
 * Guarda el libro de cuentas en localStorage bajo "mis-finanzas-v1" (el mismo
 * formato que la versión React, así que los respaldos JSON son intercambiables).
 */
(function (root) {
  "use strict";

  const F = typeof module === "object" && module.exports ? require("./finance.js") : root.Finance;
  const KEY = "mis-finanzas-v1";

  function createStore({ storage, notify, today }) {
    const say = typeof notify === "function" ? notify : () => {};
    const state = {
      data: F.DEFAULT_DATA,
      ready: false,
      period: (today || F.localDate()).slice(0, 7),
      storageError: "",
    };

    function load() {
      try {
        const raw = storage.getItem(KEY);
        if (raw) {
          const parsed = F.parseData(JSON.parse(raw));
          if (parsed.success) state.data = parsed.data;
          else
            state.storageError =
              "El respaldo local no es válido. No se ha sobrescrito; importa un respaldo válido en Configuración.";
        }
      } catch (error) {
        state.storageError =
          "No pudimos leer tus datos locales. No se han sobrescrito. Revisa el almacenamiento del navegador.";
      }
      state.ready = true;
    }

    // Aplica un cambio, lo valida y lo guarda. Devuelve true si todo salió bien.
    function update(updater, recover) {
      if (!state.ready || (state.storageError && !recover)) {
        say("Resuelve el problema de almacenamiento antes de guardar.");
        return false;
      }
      const parsed = F.parseData(updater(state.data));
      if (!parsed.success) {
        say("Los datos no son válidos. Revisa las cantidades y las fechas.");
        return false;
      }
      try {
        storage.setItem(KEY, JSON.stringify(parsed.data));
        state.data = parsed.data;
        state.storageError = "";
        return true;
      } catch (error) {
        say("No se pudo guardar. El almacenamiento puede estar lleno o deshabilitado.");
        return false;
      }
    }

    function setPeriod(value) {
      state.period = value;
    }

    return { state, load, update, setPeriod, KEY };
  }

  const api = { createStore, KEY };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Store = api;
})(typeof window !== "undefined" ? window : globalThis);
