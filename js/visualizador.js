/* Visualizador 3D: veja, gire e ouça os animais sem câmera nem marcador. */
(function () {
  "use strict";
  if (window.NAVEGADOR_BLOQUEADO) return;

  var RAS = window.RAS;
  var ANIMAIS = window.ANIMAIS;
  var $ = function (id) { return document.getElementById(id); };

  var indice = Math.max(0, ANIMAIS.findIndex(function (a) {
    return a.id === new URLSearchParams(location.search).get("animal");
  }));
  var giro, efeito, modelo, gestos;
  var autoGiro = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pedido = 0; // evita corrida ao trocar de animal rapidamente

  var carregado = false;
  function alvo() { return { efeito: efeito, modelo: modelo, gestos: gestos, carregado: carregado }; }
  var ficha = new RAS.Ficha($("ficha"), {
    aoTocarSom: function () { if (efeito && carregado) efeito.components.efeitos.reagir("pular"); },
    aoInteragir: function (acao, animal, origem) { RAS.interagir(acao, animal, alvo(), origem); },
  });

  $("btn-voltar").innerHTML = RAS.icone("voltar");
  $("btn-ar").innerHTML = RAS.icone("camera");
  $("btn-anterior").innerHTML = RAS.icone("voltar");
  $("btn-proximo").innerHTML = RAS.icone("avancar");
  atualizarBotaoGiro();
  setTimeout(function () { $("dica-gestos").hidden = true; }, 7000);

  $("seletor").innerHTML = ANIMAIS.map(function (a, i) {
    return '<button type="button" class="seletor__item" data-i="' + i + '" style="--cor-animal:' + a.cor + '">' +
      '<span aria-hidden="true">' + a.emoji + "</span>" + a.nome + "</button>";
  }).join("");
  $("seletor").addEventListener("click", function (e) {
    var b = e.target.closest("[data-i]");
    if (b) mostrar(Number(b.getAttribute("data-i")));
  });
  $("btn-anterior").addEventListener("click", function () { mostrar((indice - 1 + ANIMAIS.length) % ANIMAIS.length); });
  $("btn-proximo").addEventListener("click", function () { mostrar((indice + 1) % ANIMAIS.length); });
  $("btn-girar").addEventListener("click", function () { autoGiro = !autoGiro; atualizarBotaoGiro(); });
  document.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("button, a, input")) return;
    if (e.key === "ArrowLeft") $("btn-anterior").click();
    if (e.key === "ArrowRight") $("btn-proximo").click();
  });

  RAS.carregarScript(RAS.LIBS.aframe)
    .then(function () { return RAS.carregarScript("js/componentes.js"); })
    .then(criarCena, function () {
      $("carregando-texto").textContent = "Não foi possível carregar o 3D. Verifique sua conexão.";
    });

  function criarCena() {
    $("palco").innerHTML =
      '<a-scene embedded vr-mode-ui="enabled: false" loading-screen="enabled: false"' +
      ' renderer="colorManagement: true; antialias: true; alpha: true">' +
        '<a-entity light="type: hemisphere; color: #ffffff; groundColor: #9b8f80; intensity: 1.05"></a-entity>' +
        '<a-entity light="type: directional; color: #fff7e8; intensity: 0.95" position="2 4 3"></a-entity>' +
        '<a-entity light="type: directional; color: #dfeeff; intensity: 0.35" position="-3 2 -2"></a-entity>' +
        '<a-circle radius="0.95" rotation="-90 0 0" position="0 0.002 0" material="shader: flat; color: #0f2e24; opacity: 0.14; transparent: true"></a-circle>' +
        '<a-entity id="giro" rotation="0 30 0">' +
          '<a-entity id="efeito" efeitos>' +
            '<a-entity id="modelo" animacao-modelo ajustar-modelo="tamanho: 1.7; base: true"></a-entity>' +
          "</a-entity>" +
        "</a-entity>" +
        '<a-entity id="camera" camera="fov: 40" position="0 1.15 3.7" rotation="-11 0 0" look-controls="enabled: false" wasd-controls="enabled: false"></a-entity>' +
      "</a-scene>";

    var cena = $("palco").querySelector("a-scene");
    giro = $("giro");
    efeito = $("efeito");
    modelo = $("modelo");

    modelo.addEventListener("model-loaded", function () {
      carregado = true;
      $("carregando").classList.remove("carregando-3d--visivel");
      efeito.components.efeitos.aparecer();
    });
    modelo.addEventListener("model-error", function () {
      $("carregando-texto").textContent = "Não foi possível abrir este modelo.";
    });

    // Em tela de celular (retrato) afasta a câmera para o animal caber na largura.
    var enquadrar = function () {
      var aspecto = window.innerWidth / window.innerHeight;
      var fator = Math.min(1, aspecto * 1.6);
      var z = 3.7 / fator;
      $("camera").object3D.position.set(0, 1.15 + (z - 3.7) * 0.28, z);
    };
    window.addEventListener("resize", enquadrar);

    var iniciar = function () {
      enquadrar();
      gestos = RAS.Gestos(cena.canvas, {
        min: 0.5,
        max: 2.5,
        aoTocar: function (x, y) {
          if (carregado && RAS.Cena.tocou(modelo, x, y)) RAS.interagir("carinho", ANIMAIS[indice], alvo(), { x: x, y: y });
        },
      });
      gestos.definirAlvo(giro);
      mostrar(indice);
      (function girar() {
        if (autoGiro && giro && !gestos.ativo()) giro.object3D.rotation.y += 0.0045;
        requestAnimationFrame(girar);
      })();
    };
    if (cena.hasLoaded) iniciar();
    else cena.addEventListener("loaded", iniciar);
  }

  function mostrar(i) {
    indice = i;
    var animal = ANIMAIS[i];
    var meu = ++pedido;
    RAS.Sons.parar();
    RAS.Narracao.parar();
    ficha.mostrar(animal);
    history.replaceState(null, "", "?animal=" + animal.id);
    document.title = animal.nome + " em 3D · RA Animals Sound";

    document.querySelectorAll(".seletor__item").forEach(function (b, j) {
      b.classList.toggle("seletor__item--ativo", j === i);
      b.setAttribute("aria-current", j === i ? "true" : "false");
      if (j === i) b.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    });

    if (gestos) gestos.redefinir(30 * Math.PI / 180);
    $("carregando-texto").textContent = "Carregando " + animal.nome + "…";
    $("carregando-barra").style.width = "0%";
    $("carregando").classList.add("carregando-3d--visivel");
    modelo.removeAttribute("gltf-model");
    carregado = false;
    if (RAS.Ficha.adAutomatica()) RAS.Narracao.falar(animal);

    RAS.Carregador.obter(animal.modelo, function (p) {
      if (meu === pedido && p != null) $("carregando-barra").style.width = Math.round(p * 100) + "%";
    }).then(function (url) {
      if (meu !== pedido) return;
      modelo.setAttribute("gltf-model", url);
      // Adianta o próximo e o anterior para a navegação ficar instantânea.
      RAS.Carregador.preCarregar([
        ANIMAIS[(i + 1) % ANIMAIS.length].modelo,
        ANIMAIS[(i - 1 + ANIMAIS.length) % ANIMAIS.length].modelo,
      ]);
    }, function () {
      if (meu === pedido) $("carregando-texto").textContent = "Falha ao baixar o modelo. Verifique sua conexão.";
    });
  }

  function atualizarBotaoGiro() {
    var b = $("btn-girar");
    b.innerHTML = RAS.icone(autoGiro ? "parar" : "girar");
    b.setAttribute("aria-pressed", String(autoGiro));
    b.setAttribute("aria-label", autoGiro ? "Parar giro automático" : "Girar automaticamente");
  }
})();
