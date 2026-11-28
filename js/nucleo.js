/**
 * Núcleo compartilhado entre a RA, o visualizador 3D e a página inicial.
 * Não depende do A-Frame.
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Ícones (SVG inline)                                                 */
  /* ------------------------------------------------------------------ */
  var ICONES = {
    som: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    parar: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    falar: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
    fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
    voltar: '<path d="M15 5l-7 7 7 7"/>',
    avancar: '<path d="M9 5l7 7-7 7"/>',
    trofeu: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
    ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.2"/>',
    parede: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h6v6H9z"/>',
    mesa: '<path d="M3 15l6-6h12l-6 6H3z"/><path d="M10.5 12h4"/>',
    girar: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5"/>',
    cubo: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    menos: '<path d="M5 12h14"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  };
  function icone(nome, classe) {
    return '<svg class="icone ' + (classe || "") + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONES[nome] + "</svg>";
  }

  /* ------------------------------------------------------------------ */
  /* Carregador de modelos com progresso e cache em memória              */
  /* ------------------------------------------------------------------ */
  var Carregador = (function () {
    var prontos = {};   // url -> blob URL
    var andamento = {}; // url -> Promise
    var ouvintes = {};  // url -> [fn(progresso 0..1 | null)]
    var fila = [];
    var preCarregando = false;

    function baixar(url) {
      if (prontos[url]) return Promise.resolve(prontos[url]);
      if (andamento[url]) return andamento[url];
      andamento[url] = fetch(url).then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status + " ao baixar " + url);
        var total = Number(resp.headers.get("Content-Length")) || 0;
        if (!resp.body || !resp.body.getReader) return resp.blob();
        var leitor = resp.body.getReader();
        var partes = [];
        var recebido = 0;
        function ler() {
          return leitor.read().then(function (r) {
            if (r.done) return new Blob(partes, { type: "model/gltf-binary" });
            partes.push(r.value);
            recebido += r.value.length;
            avisar(url, total ? Math.min(1, recebido / total) : null);
            return ler();
          });
        }
        return ler();
      }).then(function (blob) {
        prontos[url] = URL.createObjectURL(blob);
        delete andamento[url];
        avisar(url, 1);
        return prontos[url];
      }, function (erro) {
        delete andamento[url];
        throw erro;
      });
      return andamento[url];
    }

    function avisar(url, p) {
      (ouvintes[url] || []).forEach(function (fn) { fn(p); });
    }

    function obter(url, aoProgredir) {
      if (aoProgredir) {
        (ouvintes[url] = ouvintes[url] || []).push(aoProgredir);
      }
      return baixar(url).finally(function () {
        if (aoProgredir) ouvintes[url] = (ouvintes[url] || []).filter(function (f) { return f !== aoProgredir; });
      });
    }

    /** Baixa em segundo plano, um por vez, para não competir com o modelo que o usuário quer ver agora. */
    function preCarregar(urls) {
      urls.forEach(function (u) { if (fila.indexOf(u) < 0 && !prontos[u]) fila.push(u); });
      if (preCarregando) return;
      preCarregando = true;
      (function proximo() {
        var url = fila.shift();
        if (!url) { preCarregando = false; return; }
        baixar(url).catch(function () {}).then(function () { setTimeout(proximo, 150); });
      })();
    }

    return { obter: obter, preCarregar: preCarregar, pronto: function (u) { return !!prontos[u]; } };
  })();

  /* ------------------------------------------------------------------ */
  /* Sons dos animais e narração (síntese de voz em pt-BR)               */
  /* ------------------------------------------------------------------ */
  var Sons = (function () {
    var audios = {};
    var atual = null;
    var aoMudar = function () {};

    function tocar(animal) {
      if (!animal.som) return;
      Narracao.parar();
      var a = audios[animal.id] || (audios[animal.id] = new Audio(animal.som));
      if (atual && atual !== a) { atual.pause(); atual.currentTime = 0; }
      if (!a.paused) { a.pause(); a.currentTime = 0; atual = null; aoMudar(null); return; }
      atual = a;
      a.currentTime = 0;
      a.onended = function () { if (atual === a) { atual = null; aoMudar(null); } };
      a.play().then(function () { aoMudar(animal.id); }, function () { aoMudar(null); });
    }
    function parar() {
      if (atual) { atual.pause(); atual.currentTime = 0; atual = null; aoMudar(null); }
    }
    return {
      tocar: tocar,
      parar: parar,
      tocando: function (id) { return !!(atual && audios[id] === atual); },
      aoMudar: function (fn) { aoMudar = fn; },
    };
  })();

  /**
   * Audiodescrição: toca o MP3 gravado com voz neural (sons/narracao/<id>.mp3).
   * Se o arquivo não existir ou falhar, usa a síntese de voz do aparelho,
   * escolhendo a voz mais natural disponível em português do Brasil.
   */
  var Narracao = (function () {
    var sintese = "speechSynthesis" in window;
    var voz = null;
    var audios = {};
    var atual = null;
    var falandoId = null;
    var aoMudar = function () {};

    function pontuar(v) {
      var n = v.name;
      var p = 0;
      if (v.lang === "pt-BR" || v.lang === "pt_BR") p += 100;
      else if (/^pt/i.test(v.lang)) p += 50;
      else return -1;
      if (/Natural|Neural|Online/i.test(n)) p += 40;          // vozes neurais da Microsoft (Edge/Windows)
      if (/Francisca|Thalita|Antonio/i.test(n)) p += 20;
      if (/Google/i.test(n)) p += 15;
      return p;
    }
    function escolherVoz() {
      if (!sintese) return;
      var melhor = null;
      speechSynthesis.getVoices().forEach(function (v) {
        if (pontuar(v) >= 0 && (!melhor || pontuar(v) > pontuar(melhor))) melhor = v;
      });
      voz = melhor;
    }
    if (sintese) {
      escolherVoz();
      speechSynthesis.onvoiceschanged = escolherVoz;
    }

    function texto(animal) {
      return animal.nome + ". Audiodescrição: " + (animal.descricao || "") + " Você sabia? " + animal.curiosidade +
        " Onde vive: " + animal.habitat + ". Alimentação: " + animal.alimentacao + ".";
    }

    function terminar(id) {
      if (falandoId === id) { falandoId = null; atual = null; aoMudar(null); }
    }

    function falarSintese(animal) {
      if (!sintese) { terminar(animal.id); return; }
      speechSynthesis.cancel();
      var fala = new SpeechSynthesisUtterance(texto(animal));
      fala.lang = "pt-BR";
      fala.rate = 0.95;
      if (voz) fala.voice = voz;
      fala.onend = fala.onerror = function () { terminar(animal.id); };
      speechSynthesis.speak(fala);
    }

    function falar(animal) {
      if (falandoId === animal.id) { parar(); return; }
      parar();
      Sons.parar();
      falandoId = animal.id;
      aoMudar(animal.id);
      if (!animal.narracao) { falarSintese(animal); return; }
      var a = audios[animal.id];
      if (!a) {
        a = audios[animal.id] = new Audio(animal.narracao);
        a.preload = "auto";
      }
      atual = a;
      a.currentTime = 0;
      a.onended = function () { terminar(animal.id); };
      a.onerror = function () { if (falandoId === animal.id) falarSintese(animal); };
      a.play().catch(function (e) {
        // NotAllowedError = falta toque do usuário; nesse caso só cancela.
        if (e && e.name === "NotAllowedError") terminar(animal.id);
        else if (falandoId === animal.id) falarSintese(animal);
      });
    }

    function parar() {
      if (atual) { atual.pause(); atual.currentTime = 0; }
      if (sintese) speechSynthesis.cancel();
      if (falandoId) { falandoId = null; atual = null; aoMudar(null); }
    }

    return {
      suportada: true,
      falar: falar,
      parar: parar,
      falando: function (id) { return id ? falandoId === id : !!falandoId; },
      aoMudar: function (fn) { aoMudar = fn; },
      /** Baixa a narração antes, para tocar sem atraso. */
      preparar: function (animal) {
        if (animal.narracao && !audios[animal.id]) {
          audios[animal.id] = new Audio(animal.narracao);
          audios[animal.id].preload = "auto";
        }
      },
    };
  })();

  /** Preferências salvas no aparelho. */
  var Preferencias = {
    ler: function (chave, padrao) {
      try { var v = localStorage.getItem("ras-" + chave); return v === null ? padrao : JSON.parse(v); } catch (e) { return padrao; }
    },
    salvar: function (chave, valor) {
      try { localStorage.setItem("ras-" + chave, JSON.stringify(valor)); } catch (e) {}
    },
  };

  /** Emojis que sobem e somem (corações, comida, estrelas...). */
  function Reacao(emoji, x, y, quantidade) {
    quantidade = quantidade || 6;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) quantidade = 1;
    for (var i = 0; i < quantidade; i++) {
      var el = document.createElement("span");
      el.className = "particula";
      el.textContent = emoji;
      el.setAttribute("aria-hidden", "true");
      el.style.left = x + "px";
      el.style.top = y + "px";
      el.style.setProperty("--dx", Math.round((Math.random() - 0.5) * 160) + "px");
      el.style.setProperty("--dy", Math.round(-90 - Math.random() * 120) + "px");
      el.style.setProperty("--giro", Math.round((Math.random() - 0.5) * 60) + "deg");
      el.style.animationDelay = Math.round(i * 70) + "ms";
      el.style.fontSize = (22 + Math.random() * 16) + "px";
      document.body.appendChild(el);
      setTimeout(function (e) { return function () { e.remove(); }; }(el), 1700 + i * 70);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Álbum: animais já descobertos (salvo no aparelho)                   */
  /* ------------------------------------------------------------------ */
  var Album = (function () {
    var CHAVE = "ras-descobertos";
    function ler() {
      try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (e) { return []; }
    }
    return {
      lista: ler,
      tem: function (id) { return ler().indexOf(id) >= 0; },
      /** Retorna true se o animal foi descoberto agora pela primeira vez. */
      marcar: function (id) {
        var l = ler();
        if (l.indexOf(id) >= 0) return false;
        l.push(id);
        try { localStorage.setItem(CHAVE, JSON.stringify(l)); } catch (e) {}
        return true;
      },
    };
  })();

  /* ------------------------------------------------------------------ */
  /* Aviso rápido (toast)                                                */
  /* ------------------------------------------------------------------ */
  var Aviso = (function () {
    var el, timer;
    return function (html, ms) {
      if (!el) {
        el = document.createElement("div");
        el.className = "aviso";
        el.setAttribute("role", "status");
        el.setAttribute("aria-live", "polite");
        document.body.appendChild(el);
      }
      el.innerHTML = html;
      el.classList.add("aviso--visivel");
      clearTimeout(timer);
      timer = setTimeout(function () { el.classList.remove("aviso--visivel"); }, ms || 2600);
    };
  })();

  /* ------------------------------------------------------------------ */
  /* Ficha do animal (cartão inferior na RA e no visualizador)           */
  /* ------------------------------------------------------------------ */
  function Ficha(container, opcoes) {
    opcoes = opcoes || {};
    this.el = container;
    this.animal = null;
    this.aoTocarSom = opcoes.aoTocarSom || function () {};
    this.aoInteragir = opcoes.aoInteragir || function () {};
    container.classList.add("ficha");
    container.innerHTML =
      '<div class="ficha__cabecalho">' +
        '<span class="ficha__emoji" aria-hidden="true"></span>' +
        '<div class="ficha__titulos"><h2 class="ficha__nome"></h2><p class="ficha__cientifico"></p></div>' +
        '<button class="botao-icone ficha__expandir" type="button" aria-expanded="false" aria-label="Mostrar informações">' + icone("info") + "</button>" +
      "</div>" +
      '<div class="ficha__detalhes" hidden>' +
        '<p class="ficha__descricao" data-campo="descricao"></p>' +
        '<dl class="ficha__dados">' +
          '<div><dt>Onde vive</dt><dd data-campo="habitat"></dd></div>' +
          '<div><dt>Alimentação</dt><dd data-campo="alimentacao"></dd></div>' +
        "</dl>" +
        '<p class="ficha__curiosidade"><strong>Você sabia?</strong> <span data-campo="curiosidade"></span></p>' +
      "</div>" +
      '<div class="ficha__acoes">' +
        '<button class="btn btn-primario" type="button" data-acao="som">' + icone("som") + "<span>Ouvir som</span></button>" +
        '<button class="btn btn-secundario" type="button" data-acao="falar">' + icone("falar") + "<span>Audiodescrição</span></button>" +
      "</div>" +
      '<div class="interacoes" role="group" aria-label="Interagir com o animal">' +
        '<button type="button" data-interacao="comida"><span class="interacoes__icone" data-campo="comida" aria-hidden="true"></span><span>Comida</span></button>' +
        '<button type="button" data-interacao="carinho"><span class="interacoes__icone" aria-hidden="true">🤗</span><span>Carinho</span></button>' +
        '<button type="button" data-interacao="pular"><span class="interacoes__icone" aria-hidden="true">⭐</span><span>Pular</span></button>' +
        '<button type="button" data-interacao="girar"><span class="interacoes__icone" aria-hidden="true">🔄</span><span>Girar</span></button>' +
      "</div>" +
      '<div class="zoom" role="group" aria-label="Tamanho do animal">' +
        '<button type="button" data-interacao="menor" aria-label="Diminuir o animal">' + icone("menos") + "</button>" +
        '<span class="zoom__valor" data-zoom-valor aria-live="polite">Tamanho 100%</span>' +
        '<button type="button" data-interacao="maior" aria-label="Aumentar o animal">' + icone("mais") + "</button>" +
      "</div>";

    var self = this;
    this.btnSom = container.querySelector('[data-acao="som"]');
    this.btnFalar = container.querySelector('[data-acao="falar"]');
    this.btnExpandir = container.querySelector(".ficha__expandir");
    this.detalhes = container.querySelector(".ficha__detalhes");

    this.btnSom.addEventListener("click", function () {
      if (!self.animal) return;
      Sons.tocar(self.animal);
      self.aoTocarSom(self.animal);
    });
    this.btnFalar.addEventListener("click", function () {
      if (!self.animal) return;
      Narracao.falar(self.animal);
      self.expandir(true);
    });
    this.btnExpandir.addEventListener("click", function () {
      self.expandir(self.detalhes.hidden);
    });
    container.addEventListener("click", function (e) {
      var b = e.target.closest("[data-interacao]");
      if (!b || !self.animal) return;
      var r = b.getBoundingClientRect();
      self.aoInteragir(b.getAttribute("data-interacao"), self.animal, { x: r.left + r.width / 2, y: r.top });
    });
    Sons.aoMudar(function () { self.atualizarBotoes(); });
    Narracao.aoMudar(function () { self.atualizarBotoes(); });
    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        document.documentElement.style.setProperty("--altura-ficha", container.offsetHeight + "px");
      }).observe(container);
    }
  }

  Ficha.prototype.mostrar = function (animal) {
    if (this.animal && this.animal.id !== animal.id) {
      Sons.parar();
      Narracao.parar();
    }
    this.animal = animal;
    var el = this.el;
    el.style.setProperty("--cor-animal", animal.cor);
    el.querySelector(".ficha__emoji").textContent = animal.emoji;
    el.querySelector(".ficha__nome").textContent = animal.nome;
    el.querySelector(".ficha__cientifico").textContent = animal.cientifico;
    ["habitat", "alimentacao", "curiosidade", "descricao", "comida"].forEach(function (c) {
      el.querySelector('[data-campo="' + c + '"]').textContent = animal[c] || "";
    });
    this.btnSom.hidden = !animal.som;
    Narracao.preparar(animal);
    this.atualizarBotoes();
    el.classList.add("ficha--visivel");
  };

  Ficha.prototype.ocultar = function () {
    this.el.classList.remove("ficha--visivel");
    this.expandir(false);
  };

  Ficha.prototype.expandir = function (abrir) {
    this.detalhes.hidden = !abrir;
    this.btnExpandir.setAttribute("aria-expanded", String(!!abrir));
    this.btnExpandir.setAttribute("aria-label", abrir ? "Ocultar informações" : "Mostrar informações");
    this.btnExpandir.innerHTML = icone(abrir ? "fechar" : "info");
  };

  Ficha.prototype.atualizarBotoes = function () {
    if (!this.animal) return;
    var tocando = Sons.tocando(this.animal.id);
    var falando = Narracao.falando(this.animal.id);
    this.btnSom.innerHTML = icone(tocando ? "parar" : "som") + "<span>" + (tocando ? "Parar" : "Ouvir som") + "</span>";
    this.btnFalar.innerHTML = icone(falando ? "parar" : "falar") + "<span>" + (falando ? "Parar" : "Audiodescrição") + "</span>";
    this.btnSom.classList.toggle("btn--ativo", tocando);
    this.btnFalar.classList.toggle("btn--ativo", falando);
  };

  /* ------------------------------------------------------------------ */
  /* Gestos: arrastar para girar, pinça/roda do mouse para zoom          */
  /* ------------------------------------------------------------------ */
  function Gestos(superficie, opcoes) {
    opcoes = opcoes || {};
    var alvo = null;
    var min = opcoes.min || 0.4;
    var max = opcoes.max || 3;
    var ponteiros = {};
    var distInicial = 0;
    var escalaInicial = 1;
    var aoInteragir = opcoes.aoInteragir || function () {};
    var aoTocar = opcoes.aoTocar || function () {};
    var inicioToque = null; // para distinguir toque rápido de arrastar

    function lista() { return Object.keys(ponteiros).map(function (k) { return ponteiros[k]; }); }
    function distancia() {
      var p = lista();
      return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    }
    var escalaDestino = null; // zoom pelos botões: anima até este valor
    var animando = false;
    var fimPinca = 0;          // ao tirar um dedo da pinça, ignora o giro por um instante

    function limitar(s) { return Math.max(min, Math.min(max, s)); }
    function escalaAtual() { return alvo ? alvo.object3D.scale.x : 1; }
    function mostrarEscala(s) {
      document.querySelectorAll("[data-zoom-valor]").forEach(function (el) {
        el.textContent = "Tamanho " + Math.round(s * 100) + "%";
      });
      document.querySelectorAll('[data-interacao="menor"]').forEach(function (b) { b.disabled = s <= min + 0.001; });
      document.querySelectorAll('[data-interacao="maior"]').forEach(function (b) { b.disabled = s >= max - 0.001; });
    }
    function aplicarEscala(s) {
      if (!alvo) return;
      s = limitar(s);
      escalaDestino = null;
      alvo.object3D.scale.set(s, s, s);
      mostrarEscala(s);
    }
    function animarEscala() {
      if (!alvo || escalaDestino === null) { animando = false; return; }
      var atual = escalaAtual();
      var prox = atual + (escalaDestino - atual) * 0.25;
      if (Math.abs(escalaDestino - prox) < 0.003) prox = escalaDestino;
      alvo.object3D.scale.set(prox, prox, prox);
      if (prox === escalaDestino) { escalaDestino = null; animando = false; return; }
      requestAnimationFrame(animarEscala);
    }

    superficie.style.touchAction = "none";
    superficie.addEventListener("pointerdown", function (e) {
      ponteiros[e.pointerId] = { x: e.clientX, y: e.clientY };
      inicioToque = lista().length === 1 ? { x: e.clientX, y: e.clientY, t: Date.now(), moveu: false } : null;
      if (superficie.setPointerCapture) { try { superficie.setPointerCapture(e.pointerId); } catch (_) {} }
      if (lista().length === 2) { distInicial = distancia(); escalaInicial = escalaAtual(); escalaDestino = null; }
      aoInteragir();
    });
    superficie.addEventListener("pointermove", function (e) {
      var p = ponteiros[e.pointerId];
      if (!p || !alvo) return;
      var n = lista().length;
      if (n === 1 && Date.now() - fimPinca > 250) {
        alvo.object3D.rotation.y += (e.clientX - p.x) * 0.012;
        if (inicioToque && Math.hypot(e.clientX - inicioToque.x, e.clientY - inicioToque.y) > 10) inicioToque.moveu = true;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      if (n === 2 && distInicial > 0) aplicarEscala(escalaInicial * distancia() / distInicial);
    });
    function soltar(e) {
      if (!ponteiros[e.pointerId]) return;
      if (lista().length === 2) fimPinca = Date.now();
      delete ponteiros[e.pointerId];
      distInicial = 0;
      // Se ainda há dois dedos (três tocaram), recomeça a pinça a partir daqui.
      if (lista().length === 2) { distInicial = distancia(); escalaInicial = escalaAtual(); }
    }
    superficie.addEventListener("pointerup", function (e) {
      var toque = inicioToque;
      soltar(e);
      inicioToque = null;
      if (toque && !toque.moveu && Date.now() - toque.t < 350) aoTocar(e.clientX, e.clientY);
    });
    superficie.addEventListener("pointercancel", function (e) { soltar(e); inicioToque = null; });
    superficie.addEventListener("wheel", function (e) {
      if (!alvo) return;
      e.preventDefault();
      aplicarEscala(escalaAtual() * Math.exp(-e.deltaY * 0.0015));
      aoInteragir();
    }, { passive: false });

    return {
      definirAlvo: function (el) {
        alvo = el;
        escalaDestino = null;
        mostrarEscala(escalaAtual());
      },
      redefinir: function (giroInicial) {
        if (!alvo) return;
        alvo.object3D.rotation.y = giroInicial || 0;
        aplicarEscala(1);
      },
      ativo: function () { return lista().length > 0; },
      /** Aumenta (fator > 1) ou diminui (fator < 1) o animal com animação; devolve a escala final. */
      zoom: function (fator) {
        if (!alvo) return 1;
        // Toques seguidos somam a partir do destino, não do meio da animação.
        var base = escalaDestino !== null ? escalaDestino : escalaAtual();
        var destino = limitar(Math.round(base * fator * 20) / 20);
        escalaDestino = destino;
        mostrarEscala(destino);
        if (!animando) { animando = true; requestAnimationFrame(animarEscala); }
        return destino;
      },
    };
  }

  /**
   * Interações com o animal 3D (botões da ficha e toque no animal).
   * alvo = { efeito, modelo, gestos, carregado: boolean }
   */
  var FRASES = {
    comida: function (a) { return "Nhac! " + artigo(a) + " adorou a comida " + a.comida; },
    carinho: function (a) { return artigo(a) + " gostou do carinho! ❤️"; },
  };
  function artigo(a) {
    return (/a$/.test(a.nome) && a.nome !== "Golfinho" ? "A " : "O ") + a.nome.toLowerCase();
  }
  function interagir(acao, animal, alvo, origem) {
    if (!alvo) return;
    if (acao === "maior" || acao === "menor") {
      if (!alvo.gestos) return;
      alvo.gestos.zoom(acao === "maior" ? 1.25 : 0.8);
      if (navigator.vibrate) navigator.vibrate(10);
      return;
    }
    if (!alvo.carregado || !alvo.efeito) return;
    alvo.efeito.components.efeitos.reagir(acao);
    var pos = (window.RAS.Cena && window.RAS.Cena.posicaoNaTela(alvo.modelo)) || origem ||
      { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
    var emoji = { comida: animal.comida || "🍎", carinho: "❤️", pular: "⭐", girar: "✨" }[acao];
    Reacao(emoji, pos.x, pos.y, acao === "girar" ? 5 : 7);
    if ((acao === "pular" || acao === "carinho") && animal.som && !Sons.tocando(animal.id) && !Narracao.falando()) {
      Sons.tocar(animal);
    }
    if (FRASES[acao]) Aviso("<strong>" + FRASES[acao](animal) + "</strong>", 1800);
    if (navigator.vibrate) navigator.vibrate(acao === "carinho" ? [20, 40, 20] : 25);
  }

  function carregarScript(src) {
    return new Promise(function (ok, falha) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = ok;
      s.onerror = function () { falha(new Error("Falha ao carregar " + src)); };
      document.head.appendChild(s);
    });
  }

  window.RAS = {
    icone: icone,
    Carregador: Carregador,
    Sons: Sons,
    Narracao: Narracao,
    Album: Album,
    Aviso: Aviso,
    Ficha: Ficha,
    Gestos: Gestos,
    Preferencias: Preferencias,
    Reacao: Reacao,
    interagir: interagir,
    carregarScript: carregarScript,
    // Versões fixas: o A-Frame 1.3 ainda lê os materiais "specular-glossiness" dos modelos.
    LIBS: {
      aframe: "https://cdn.jsdelivr.net/npm/aframe@1.3.0/dist/aframe-v1.3.0.min.js",
      arjs: "https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.5/aframe/build/aframe-ar.min.js",
    },
  };
})();
