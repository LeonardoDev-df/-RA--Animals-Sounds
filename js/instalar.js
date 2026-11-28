/* Instalação como app (PWA): registra o service worker e controla os botões [data-instalar]. */
(function () {
  "use strict";
  if (window.NAVEGADOR_BLOQUEADO) return;

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  var instalado = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var pedido = null; // evento beforeinstallprompt guardado
  var nav = window.NAVEGADOR || {};

  function botoes() { return document.querySelectorAll("[data-instalar]"); }
  function mostrarBotoes(sim) {
    botoes().forEach(function (b) { b.hidden = !sim; });
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    pedido = e;
    mostrarBotoes(true);
  });
  window.addEventListener("appinstalled", function () {
    pedido = null;
    instalado = true;
    mostrarBotoes(false);
    if (window.RAS && window.RAS.Aviso) window.RAS.Aviso("<strong>App instalado! 🎉</strong><span>Procure o ícone RA Animais na tela inicial</span>", 3500);
  });

  function instrucoes() {
    var passos = nav.ehIOS
      ? "<li>Toque no botão <strong>Compartilhar</strong> (quadrado com seta para cima).</li>" +
        "<li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>" +
        "<li>Toque em <strong>Adicionar</strong>.</li>"
      : "<li>Toque no menu <strong>⋮</strong> do Chrome (canto superior direito).</li>" +
        "<li>Escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</li>" +
        "<li>Confirme em <strong>Instalar</strong>.</li>";
    var d = document.createElement("dialog");
    d.className = "dialogo dialogo-instalar";
    d.setAttribute("aria-labelledby", "di-titulo");
    d.innerHTML =
      '<div class="dialogo__cabecalho"><h2 id="di-titulo">Instalar o app</h2>' +
      '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar-instalar>✕</button></div>' +
      '<p class="dialogo__texto">Tenha o RA Animals Sound na tela inicial do celular, como um aplicativo:</p>' +
      '<ol class="lista-dicas">' + passos + "</ol>";
    document.body.appendChild(d);
    d.querySelector("[data-fechar-instalar]").addEventListener("click", function () { d.close(); });
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    d.addEventListener("close", function () { d.remove(); });
    d.showModal();
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-instalar]");
    if (!b) return;
    e.preventDefault();
    if (pedido) {
      pedido.prompt();
      pedido.userChoice.then(function () { pedido = null; });
    } else {
      instrucoes();
    }
  });

  // No celular o botão aparece mesmo sem o prompt automático (mostra as instruções);
  // no computador, só quando o Chrome oferece a instalação.
  document.addEventListener("DOMContentLoaded", function () {
    var celular = nav.ehIOS || nav.ehAndroid;
    mostrarBotoes(!instalado && (celular || !!pedido));
  });
})();
