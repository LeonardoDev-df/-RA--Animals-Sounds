/**
 * Restringe o acesso ao Google Chrome.
 * Carregue este script no <head> antes dos demais. Em outros navegadores ele
 * mostra uma tela explicando como abrir o site no Chrome e define
 * window.NAVEGADOR_BLOQUEADO = true para que as páginas não iniciem a câmera.
 */
(function () {
  var ua = navigator.userAgent || "";
  var ehIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var ehAndroid = /Android/i.test(ua);

  // Navegadores embutidos em apps (Instagram, Facebook, WhatsApp, app do Google...) costumam bloquear a câmera.
  var emApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Snapchat|TikTok|musical_ly|; wv\)|GSA\//i.test(ua);
  var outros = /Edg\/|EdgA|EdgiOS|OPR\/|OPiOS|Opera|SamsungBrowser|YaBrowser|UCBrowser|Firefox|FxiOS|Vivaldi|DuckDuckGo|MiuiBrowser|HuaweiBrowser|Brave/i.test(ua);

  function ehChrome() {
    if (emApp || outros || navigator.brave) return false;
    if (ehIOS) return /CriOS\//.test(ua);
    // Client Hints identificam o Chrome com precisão (Edge, Opera, Samsung etc. usam outros nomes).
    var dados = navigator.userAgentData;
    if (dados && dados.brands && dados.brands.length) {
      return dados.brands.some(function (b) { return b.brand === "Google Chrome"; });
    }
    return /Chrome\/\d+/.test(ua) && !!window.chrome;
  }

  window.NAVEGADOR = { ehIOS: ehIOS, ehAndroid: ehAndroid, emApp: emApp, ehChrome: ehChrome() };
  window.NAVEGADOR_BLOQUEADO = !window.NAVEGADOR.ehChrome;
  if (!window.NAVEGADOR_BLOQUEADO) return;

  document.documentElement.classList.add("navegador-bloqueado");

  function montarTela() {
    var url = location.href;
    var semProtocolo = url.replace(/^https?:\/\//, "");
    var acoes = "";

    if (ehAndroid) {
      var intent = "intent://" + semProtocolo + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" +
        encodeURIComponent("https://play.google.com/store/apps/details?id=com.android.chrome") + ";end";
      acoes += '<a class="btn btn-primario btn-grande" href="' + intent + '">Abrir no Chrome</a>';
    } else if (ehIOS) {
      acoes += '<a class="btn btn-primario btn-grande" href="googlechromes://' + semProtocolo + '">Abrir no Chrome</a>';
      acoes += '<a class="btn btn-secundario" href="https://apps.apple.com/app/google-chrome/id535886823" target="_blank" rel="noopener">Instalar o Chrome</a>';
    } else {
      acoes += '<a class="btn btn-primario btn-grande" href="https://www.google.com/chrome/" target="_blank" rel="noopener">Baixar o Google Chrome</a>';
    }
    acoes += '<button class="btn btn-secundario" type="button" id="copiar-link">Copiar link do site</button>';

    var dica = emApp
      ? "Você abriu o link dentro de outro aplicativo. Toque no menu (⋮ ou ···) e escolha <strong>“Abrir no Chrome”</strong> ou <strong>“Abrir no navegador”</strong>."
      : "Copie o link e cole na barra de endereços do Chrome.";

    var tela = document.createElement("div");
    tela.className = "tela-navegador";
    tela.setAttribute("role", "alertdialog");
    tela.setAttribute("aria-labelledby", "tn-titulo");
    tela.innerHTML =
      '<div class="tela-navegador__cartao">' +
        '<div class="tela-navegador__icone" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M2.5 8.5h19"/><circle cx="5.5" cy="6.3" r=".6" fill="currentColor"/>' +
          '<circle cx="7.8" cy="6.3" r=".6" fill="currentColor"/><path d="M12 11.5v4m0 2.2v.1"/></svg>' +
        "</div>" +
        '<h1 id="tn-titulo">Abra no Google Chrome</h1>' +
        "<p>O <strong>RA Animals Sound</strong> usa a câmera e gráficos 3D que foram testados para funcionar no Google Chrome. Para ver os animais, abra este site no Chrome.</p>" +
        '<div class="tela-navegador__acoes">' + acoes + "</div>" +
        '<p class="tela-navegador__dica">' + dica + "</p>" +
        '<p class="tela-navegador__link" id="link-site">' + url + "</p>" +
      "</div>";
    document.body.appendChild(tela);

    document.getElementById("copiar-link").addEventListener("click", function () {
      var botao = this;
      function ok() { botao.textContent = "Link copiado!"; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(ok, selecionar);
      } else {
        selecionar();
      }
      function selecionar() {
        var r = document.createRange();
        r.selectNodeContents(document.getElementById("link-site"));
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        botao.textContent = "Link selecionado — copie";
      }
    });
  }

  if (document.body) montarTela();
  else document.addEventListener("DOMContentLoaded", montarTela);
})();
