/* Experiência de Realidade Aumentada (AR.js + A-Frame). */
(function () {
  "use strict";
  if (window.NAVEGADOR_BLOQUEADO) return;

  var RAS = window.RAS;
  var ANIMAIS = window.ANIMAIS;
  var $ = function (id) { return document.getElementById(id); };

  var MODOS = {
    parede: { rotacao: "-90 0 0", base: false, rotulo: "Marcador na parede", icone: "parede" },
    mesa: { rotacao: "0 0 0", base: true, rotulo: "Marcador na mesa", icone: "mesa" },
  };
  var TAMANHO_BASE = 1.4;      // tamanho do animal em larguras de marcador
  var ESPERA_PERDIDO = 1200;   // ms antes de esconder a ficha quando o marcador some

  var modo = lerModo();
  var estados = {};            // id -> { marcador, suporte, giro, efeito, modelo, carregado, carregando }
  var atual = null;
  var timerPerdido = null;
  var dicaMostrada = false;
  var cena = null;
  var gestos = null;
  function alvoDe(id) {
    var e = estados[id];
    return e ? { efeito: e.efeito, modelo: e.modelo, gestos: gestos, carregado: e.carregado } : null;
  }
  var ficha = new RAS.Ficha($("ficha"), {
    aoTocarSom: function (animal) {
      var e = estados[animal.id];
      if (e && e.carregado) e.efeito.components.efeitos.reagir("pular");
    },
    aoInteragir: function (acao, animal, origem) {
      RAS.interagir(acao, animal, alvoDe(animal.id), origem);
    },
  });

  /* ---------- ícones estáticos ---------- */
  $("btn-sair").innerHTML = RAS.icone("voltar");
  $("btn-ajuda").innerHTML = RAS.icone("ajuda");
  $("icone-album").innerHTML = RAS.icone("trofeu");
  $("icone-modo-ajuda").innerHTML = RAS.icone("parede", "icone--inline");
  document.querySelectorAll("[data-fechar]").forEach(function (b) {
    b.innerHTML = RAS.icone("fechar");
    b.addEventListener("click", function () { b.closest("dialog").close(); });
  });
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
  });
  atualizarBotaoModo();
  atualizarAlbum();

  /* ---------- 1. Carrega as bibliotecas enquanto o usuário lê a tela inicial ---------- */
  var btnComecar = $("btn-comecar");
  var bibliotecas = RAS.carregarScript(RAS.LIBS.aframe)
    .then(function () { return RAS.carregarScript(RAS.LIBS.arjs); })
    .then(function () { return RAS.carregarScript("js/componentes.js"); });

  bibliotecas.then(function () {
    btnComecar.disabled = false;
    btnComecar.innerHTML = RAS.icone("camera") + "<span>Abrir câmera</span>";
  }, function () {
    mostrarErro("Não foi possível carregar os recursos de realidade aumentada. Verifique sua conexão com a internet e tente novamente.");
  });

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    mostrarErro(location.protocol === "https:" || location.hostname === "localhost"
      ? "Este aparelho não permite acesso à câmera pelo navegador."
      : "A câmera só funciona em endereços seguros (https).");
  }

  /* ---------- 2. Ao tocar em "Abrir câmera", cria a cena ---------- */
  var timerDica = null;
  var timerLimite = null;
  var cameraPronta = false;

  btnComecar.addEventListener("click", function () {
    btnComecar.disabled = true;
    btnComecar.innerHTML = '<span class="spinner spinner--pequeno" aria-hidden="true"></span><span>Abrindo câmera…</span>';
    desbloquearAudio();
    // Se o Chrome estiver esperando a resposta do pedido de permissão, avisa o usuário.
    timerDica = setTimeout(function () {
      $("dica-permissao").hidden = false;
    }, 1500);

    // Pede a câmera antes de criar a cena: assim tratamos cada erro com uma mensagem clara.
    // Depois de liberada, o AR.js abre a câmera na hora, sem perguntar de novo.
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then(function (stream) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        clearTimeout(timerDica);
        $("dica-permissao").hidden = true;
        btnComecar.innerHTML = '<span class="spinner spinner--pequeno" aria-hidden="true"></span><span>Iniciando…</span>';
        criarCena();
        timerLimite = setTimeout(function () {
          if (!cameraPronta) mostrarErro("A câmera demorou demais para abrir. Feche outros aplicativos ou abas que estejam usando a câmera e tente novamente.");
        }, 20000);
      })
      .catch(function (erro) {
        clearTimeout(timerDica);
        $("dica-permissao").hidden = true;
        mostrarErro(mensagemErroCamera(erro));
      });
  });

  function mensagemErroCamera(erro) {
    switch (erro && erro.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "O acesso à câmera foi bloqueado. Libere a câmera para este site e tente de novo.";
      case "NotFoundError":
      case "OverconstrainedError":
        return "Nenhuma câmera foi encontrada neste aparelho.";
      case "NotReadableError":
      case "AbortError":
        return "A câmera está sendo usada por outro aplicativo ou aba. Feche-o e tente novamente.";
      default:
        return "Não foi possível abrir a câmera (" + ((erro && erro.name) || "erro desconhecido") + ").";
    }
  }

  /* O AR.js dimensiona a cena (o <body>) sempre em 4:3, mas em pé o celular entrega o vídeo
     em 3:4. Aí o vídeo e a cena ficam com tamanhos diferentes: a imagem sai deslocada e o
     animal não fica em cima do marcador. Aqui a cena passa a ter exatamente o tamanho do vídeo. */
  function alinharCenaAoVideo() {
    var video = document.getElementById("arjs-video") || document.querySelector("body > video");
    if (!video || !video.videoWidth) return;
    var largura = window.innerWidth, altura = window.innerHeight;
    var proporcao = video.videoWidth / video.videoHeight;
    var w, h;
    if (largura / altura < proporcao) { h = altura; w = altura * proporcao; }
    else { w = largura; h = largura / proporcao; }
    var estilo = { width: w + "px", height: h + "px", marginLeft: (largura - w) / 2 + "px", marginTop: (altura - h) / 2 + "px" };
    [video, document.body].forEach(function (el) { Object.assign(el.style, estilo); });
    if (cena && cena.resize) cena.resize(); // a cena (embedded) acompanha o tamanho do body
  }
  function agendarAlinhamento() {
    // Depois do ajuste do próprio AR.js (que roda no mesmo evento).
    setTimeout(alinharCenaAoVideo, 50);
    setTimeout(alinharCenaAoVideo, 500);
  }
  window.addEventListener("resize", agendarAlinhamento);
  window.addEventListener("orientationchange", agendarAlinhamento);

  window.addEventListener("arjs-video-loaded", function () {
    agendarAlinhamento();
    cameraPronta = true;
    clearTimeout(timerLimite);
    $("tela-inicio").hidden = true;
    $("barra-topo").hidden = false;
    $("mira").hidden = false;
    // Baixa os demais modelos em segundo plano para que apareçam na hora.
    setTimeout(function () {
      RAS.Carregador.preCarregar(ANIMAIS.map(function (a) { return a.modelo; }));
    }, 1500);
  });

  window.addEventListener("camera-error", function () {
    mostrarErro("O Chrome não conseguiu acessar a câmera. Talvez a permissão tenha sido negada ou outro aplicativo esteja usando a câmera.");
  });

  function criarCena() {
    var m = MODOS[modo];
    var html =
      '<a-scene embedded vr-mode-ui="enabled: false" loading-screen="enabled: false"' +
      ' device-orientation-permission-ui="enabled: false"' +
      ' renderer="logarithmicDepthBuffer: true; colorManagement: true; precision: mediump; antialias: true"' +
      ' arjs="sourceType: webcam; debugUIEnabled: false; detectionMode: mono; patternRatio: 0.5; trackingMethod: best;">' +
      '<a-entity light="type: hemisphere; color: #ffffff; groundColor: #7a6f63; intensity: 1.1"></a-entity>' +
      '<a-entity light="type: directional; color: #ffffff; intensity: 0.9" position="1 3 2"></a-entity>';

    ANIMAIS.forEach(function (a) {
      html +=
        '<a-marker type="pattern" url="' + a.marcador + '.patt" data-animal="' + a.id + '"' +
        ' smooth="true" smoothCount="5" smoothTolerance="0.01" smoothThreshold="2">' +
          '<a-entity class="suporte" rotation="' + m.rotacao + '">' +
            '<a-entity class="giro" rotation="0 ' + (30 + (a.giro || 0)) + ' 0">' +
              '<a-entity class="efeito" efeitos>' +
                '<a-entity class="modelo" animacao-modelo ajustar-modelo="tamanho: ' + (TAMANHO_BASE * (a.tamanho || 1)) + "; base: " + m.base + '"></a-entity>' +
              "</a-entity>" +
            "</a-entity>" +
          "</a-entity>" +
        "</a-marker>";
    });
    html += '<a-entity camera></a-entity></a-scene>';

    var temp = document.createElement("div");
    temp.innerHTML = html;
    cena = temp.firstChild;
    document.body.insertBefore(cena, document.body.firstChild);

    cena.querySelectorAll("a-marker").forEach(function (marcador) {
      var id = marcador.getAttribute("data-animal");
      var e = estados[id] = {
        marcador: marcador,
        suporte: marcador.querySelector(".suporte"),
        giro: marcador.querySelector(".giro"),
        efeito: marcador.querySelector(".efeito"),
        modelo: marcador.querySelector(".modelo"),
        carregado: false,
        carregando: false,
      };
      marcador.addEventListener("markerFound", function () { aoEncontrar(id); });
      marcador.addEventListener("markerLost", function () { aoPerder(id); });
      e.modelo.addEventListener("model-loaded", function () {
        e.carregado = true;
        e.carregando = false;
        if (atual === id) {
          $("chip-carregando").hidden = true;
          e.efeito.components.efeitos.aparecer();
          mostrarDicaGestos();
        }
      });
      e.modelo.addEventListener("model-error", function () {
        e.carregando = false;
        if (atual === id) falhaModelo(id);
      });
    });

    var iniciarGestos = function () {
      gestos = RAS.Gestos(cena.canvas, {
        min: 0.4,
        max: 3,
        // Tocar no animal = fazer carinho.
        aoTocar: function (x, y) {
          if (!atual) return;
          var e = estados[atual];
          if (e.carregado && RAS.Cena.tocou(e.modelo, x, y)) {
            RAS.interagir("carinho", window.animalPorId(atual), alvoDe(atual), { x: x, y: y });
          }
        },
      });
      if (atual) gestos.definirAlvo(estados[atual].giro);
    };
    if (cena.canvas) iniciarGestos();
    else cena.addEventListener("render-target-loaded", iniciarGestos);
  }

  /* ---------- 3. Marcadores ---------- */
  function aoEncontrar(id) {
    var animal = window.animalPorId(id);
    var e = estados[id];
    clearTimeout(timerPerdido);
    var trocou = atual !== id;
    atual = id;
    $("mira").hidden = true;
    if (gestos) gestos.definirAlvo(e.giro);
    ficha.mostrar(animal);

    if (e.carregado) {
      if (trocou) e.efeito.components.efeitos.aparecer();
    } else {
      carregarModelo(id);
    }

    if (RAS.Album.marcar(id)) {
      atualizarAlbum();
      var total = RAS.Album.lista().length;
      RAS.Aviso("<strong>" + animal.emoji + " Novo animal descoberto!</strong><span>" + total + " de " + ANIMAIS.length + " no seu álbum</span>", 3000);
    }
  }

  function aoPerder(id) {
    if (atual !== id) return;
    clearTimeout(timerPerdido);
    timerPerdido = setTimeout(function () {
      if (atual !== id) return;
      atual = null;
      ficha.ocultar();
      $("chip-carregando").hidden = true;
      $("mira").hidden = false;
    }, ESPERA_PERDIDO);
  }

  function carregarModelo(id) {
    var animal = window.animalPorId(id);
    var e = estados[id];
    $("chip-nome").textContent = animal.nome;
    $("chip-progresso").style.width = "0%";
    $("chip-carregando").classList.remove("chip-carregando--erro");
    $("chip-carregando").hidden = false;
    if (e.carregando) return;
    e.carregando = true;
    RAS.Carregador.obter(animal.modelo, function (p) {
      if (atual === id && p != null) $("chip-progresso").style.width = Math.round(p * 100) + "%";
    }).then(function (url) {
      e.modelo.setAttribute("gltf-model", url);
    }, function () {
      e.carregando = false;
      if (atual === id) falhaModelo(id);
    });
  }

  function falhaModelo(id) {
    var chip = $("chip-carregando");
    chip.classList.add("chip-carregando--erro");
    $("chip-nome").textContent = window.animalPorId(id).nome + " — falha na conexão. Aponte de novo para tentar.";
  }

  /* ---------- 4. Modo parede / mesa ---------- */
  $("btn-modo").addEventListener("click", function () {
    modo = modo === "parede" ? "mesa" : "parede";
    try { localStorage.setItem("ras-modo", modo); } catch (e) {}
    var m = MODOS[modo];
    Object.keys(estados).forEach(function (id) {
      estados[id].suporte.setAttribute("rotation", m.rotacao);
      estados[id].modelo.setAttribute("ajustar-modelo", "base", m.base);
    });
    atualizarBotaoModo();
    RAS.Aviso("<strong>" + m.rotulo + "</strong>");
  });

  function lerModo() {
    try { return MODOS[localStorage.getItem("ras-modo")] ? localStorage.getItem("ras-modo") : "parede"; } catch (e) { return "parede"; }
  }
  function atualizarBotaoModo() {
    var m = MODOS[modo];
    var b = $("btn-modo");
    b.innerHTML = RAS.icone(m.icone);
    b.setAttribute("aria-label", m.rotulo + " (toque para trocar)");
    b.title = m.rotulo;
  }

  /* ---------- 5. Álbum e ajuda ---------- */
  $("btn-album").addEventListener("click", function () { atualizarAlbum(); $("dialogo-album").showModal(); });
  $("btn-ajuda").addEventListener("click", function () { $("dialogo-ajuda").showModal(); });

  function atualizarAlbum() {
    var descobertos = RAS.Album.lista();
    var n = descobertos.filter(function (id) { return window.animalPorId(id); }).length;
    $("contador-album").textContent = n + "/" + ANIMAIS.length;
    $("album-resumo").textContent = n === ANIMAIS.length
      ? "Parabéns! Você encontrou todos os animais. 🎉"
      : "Você encontrou " + n + " de " + ANIMAIS.length + " animais. Aponte a câmera para outros marcadores para completar!";
    $("grade-album").innerHTML = ANIMAIS.map(function (a) {
      var ok = descobertos.indexOf(a.id) >= 0;
      return '<li class="' + (ok ? "descoberto" : "bloqueado") + '" style="--cor-animal:' + a.cor + '">' +
        '<span class="grade-album__emoji" aria-hidden="true">' + (ok ? a.emoji : "?") + "</span>" +
        "<span>" + (ok ? a.nome : "???") + "</span></li>";
    }).join("");
  }

  /* ---------- utilitários ---------- */
  function mostrarDicaGestos() {
    if (dicaMostrada) return;
    dicaMostrada = true;
    var d = $("dica-gestos");
    d.hidden = false;
    setTimeout(function () { d.hidden = true; }, 4500);
  }

  function desbloquearAudio() {
    // No celular, áudio e voz só funcionam depois de um toque do usuário.
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume().then(function () { ctx.close(); });
    } catch (e) {}
    if (RAS.Narracao.suportada) speechSynthesis.getVoices();
  }

  function mostrarErro(msg) {
    $("te-mensagem").textContent = msg;
    $("tela-erro").hidden = false;
    $("tela-inicio").hidden = true;
    $("barra-topo").hidden = true;
    $("mira").hidden = true;
  }
})();
