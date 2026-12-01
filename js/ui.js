/* Utilidades de interfaz: escape de HTML, avisos (toasts) y diálogos. */
(function (root) {
  "use strict";

  const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) =>
    String(value === null || value === undefined ? "" : value).replace(/[&<>"']/g, (c) => escapes[c]);

  function toast(message, kind) {
    const host = document.getElementById("toasts");
    if (!host) return;
    const type = kind || "success";
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.setAttribute("role", type === "error" ? "alert" : "status");
    el.textContent = message;
    host.appendChild(el);
    // El contenedor es un popover para quedar por encima de los diálogos abiertos.
    try {
      if (typeof host.showPopover === "function") {
        if (host.matches(":popover-open")) host.hidePopover();
        host.showPopover();
      }
    } catch (error) {
      /* sin soporte de popover: el aviso se muestra igualmente */
    }
    setTimeout(
      () => {
        el.classList.add("leaving");
        setTimeout(() => {
          el.remove();
          if (!host.children.length) {
            try {
              if (typeof host.hidePopover === "function" && host.matches(":popover-open"))
                host.hidePopover();
            } catch (error) {
              /* nada que hacer */
            }
          }
        }, 250);
      },
      type === "error" ? 5000 : 3000,
    );
  }
  toast.error = (message) => toast(message, "error");
  toast.success = (message) => toast(message, "success");

  // Abre un diálogo modal nativo (<dialog>). Se cierra con Esc, con la X, con
  // cualquier elemento [data-dialog-close] o al hacer clic fuera.
  function openDialog(options) {
    const dialog = document.createElement("dialog");
    dialog.className = "dialog";
    dialog.setAttribute("aria-labelledby", "dialog-title");
    dialog.innerHTML =
      '<div class="dialog-body">' +
      '<h2 class="dialog-title" id="dialog-title">' +
      esc(options.title) +
      "</h2>" +
      '<p class="dialog-desc">' +
      esc(options.description || "") +
      "</p>" +
      '<div class="dialog-content">' +
      options.content +
      "</div>" +
      '<button type="button" class="btn btn-ghost btn-icon dialog-close" data-dialog-close aria-label="Cerrar">' +
      root.icon("x", 16) +
      "</button></div>";
    document.body.appendChild(dialog);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-dialog-close]")) dialog.close();
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      if (options.onClose) options.onClose();
    });
    dialog.showModal();
    return dialog;
  }

  root.UI = { esc, toast, openDialog };
})(typeof window !== "undefined" ? window : globalThis);
