/* Página inicial: cartões dos animais, prévia dos marcadores e menu. */
(function () {
  "use strict";
  var RAS = window.RAS;
  var ANIMAIS = window.ANIMAIS;
  var $ = function (id) { return document.getElementById(id); };

  $("total-animais").textContent = ANIMAIS.length;
  $("ano").textContent = new Date().getFullYear();

  /* ---------- Cartões dos animais ---------- */
  var descobertos = RAS.Album.lista();
  $("grade-animais").innerHTML = ANIMAIS.map(function (a) {
    var achou = descobertos.indexOf(a.id) >= 0;
    return '<li class="cartao-animal" style="--cor-animal:' + a.cor + '">' +
      '<div class="cartao-animal__capa">' +
        '<span class="cartao-animal__emoji" aria-hidden="true">' + a.emoji + "</span>" +
        (achou ? '<span class="cartao-animal__selo" title="Você já encontrou este animal na RA">✓ No álbum</span>' : "") +
      "</div>" +
      '<div class="cartao-animal__corpo">' +
        "<h3>" + a.nome + "</h3>" +
        '<p class="cartao-animal__cientifico">' + a.cientifico + "</p>" +
        '<p class="cartao-animal__habitat">' + a.habitat + "</p>" +
        '<div class="cartao-animal__acoes">' +
          (a.som ? '<button class="btn btn-secundario btn-pequeno" type="button" data-som="' + a.id + '">' + RAS.icone("som") + "<span>Ouvir</span></button>" : "") +
          '<a class="btn btn-secundario btn-pequeno" href="visualizador.html?animal=' + a.id + '">' + RAS.icone("cubo") + "<span>Ver em 3D</span></a>" +
        "</div>" +
      "</div>" +
    "</li>";
  }).join("");

  $("grade-animais").addEventListener("click", function (e) {
    var b = e.target.closest("[data-som]");
    if (b) RAS.Sons.tocar(window.animalPorId(b.getAttribute("data-som")));
  });
  RAS.Sons.aoMudar(function (idTocando) {
    document.querySelectorAll("[data-som]").forEach(function (b) {
      var ativo = b.getAttribute("data-som") === idTocando;
      b.classList.toggle("btn--ativo", ativo);
      b.innerHTML = RAS.icone(ativo ? "parar" : "som") + "<span>" + (ativo ? "Parar" : "Ouvir") + "</span>";
    });
  });

  /* ---------- Prévia dos marcadores ---------- */
  $("mosaico-marcadores").innerHTML = ANIMAIS.map(function (a) {
    return '<li><img src="' + a.marcador + '.png" alt="Marcador: ' + a.nome + '" loading="lazy" width="512" height="512" /><span>' + a.nome + "</span></li>";
  }).join("");

  /* ---------- Menu no celular ---------- */
  var botaoMenu = document.querySelector(".topo__menu");
  var menu = $("menu");
  botaoMenu.addEventListener("click", function () {
    var aberto = menu.classList.toggle("menu--aberto");
    botaoMenu.setAttribute("aria-expanded", String(aberto));
    botaoMenu.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
  });
  menu.addEventListener("click", function (e) {
    if (e.target.closest("a")) {
      menu.classList.remove("menu--aberto");
      botaoMenu.setAttribute("aria-expanded", "false");
    }
  });

  /* ---------- Cabeçalho compacto ao rolar ---------- */
  var topo = $("topo");
  function aoRolar() { topo.classList.toggle("topo--rolado", window.scrollY > 10); }
  window.addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();
})();
