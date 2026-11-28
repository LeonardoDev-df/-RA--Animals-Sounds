/* Componentes A-Frame do RA Animals Sound. Carregue depois do A-Frame. */
(function () {
  "use strict";
  var THREE = AFRAME.THREE;

  /**
   * Caixa delimitadora em coordenadas de mundo. Para malhas com esqueleto
   * (SkinnedMesh) a caixa da geometria ignora a pose dos ossos, então
   * amostramos os vértices já deformados.
   */
  function caixaReal(raiz) {
    var caixa = new THREE.Box3();
    var v = new THREE.Vector3();
    raiz.traverse(function (o) {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      var pos = o.geometry.attributes.position;
      if (o.isSkinnedMesh && o.boneTransform) {
        o.skeleton.update();
        var passo = Math.max(1, Math.floor(pos.count / 4000));
        for (var i = 0; i < pos.count; i += passo) {
          v.fromBufferAttribute(pos, i);
          o.boneTransform(i, v);
          v.applyMatrix4(o.matrixWorld);
          caixa.expandByPoint(v);
        }
      } else {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        caixa.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      }
    });
    return caixa;
  }

  /**
   * Normaliza qualquer modelo: centraliza e ajusta a escala para que a maior
   * dimensão tenha `tamanho` unidades (1 unidade = largura do marcador).
   * Com `base: true`, apoia o modelo no chão (y = 0) em vez de centralizar.
   * Assim não é preciso calibrar escala/posição manualmente para cada animal.
   */
  AFRAME.registerComponent("ajustar-modelo", {
    schema: {
      tamanho: { default: 1.5 },
      base: { default: false },
    },
    init: function () {
      this.caixa = null;
      this.aoCarregar = this.aoCarregar.bind(this);
      this.el.addEventListener("model-loaded", this.aoCarregar);
    },
    update: function () {
      if (this.caixa) this.aplicar();
    },
    remove: function () {
      this.el.removeEventListener("model-loaded", this.aoCarregar);
    },
    aoCarregar: function () {
      var malha = this.el.getObject3D("mesh");
      if (!malha) return;
      malha.position.set(0, 0, 0);
      malha.scale.set(1, 1, 1);
      malha.updateMatrixWorld(true);
      var caixa = caixaReal(malha);
      // Converte para o espaço local da entidade (o marcador pode estar em qualquer pose).
      this.el.object3D.updateMatrixWorld(true);
      var inversa = new THREE.Matrix4().copy(this.el.object3D.matrixWorld).invert();
      caixa.applyMatrix4(inversa);
      this.caixa = caixa;
      malha.traverse(function (o) {
        if (o.isMesh) o.frustumCulled = false; // evita sumir em ângulos extremos da câmera de RA
      });
      this.aplicar();
      this.el.emit("modelo-ajustado");
    },
    aplicar: function () {
      var malha = this.el.getObject3D("mesh");
      if (!malha) return;
      var tam = this.caixa.getSize(new THREE.Vector3());
      var centro = this.caixa.getCenter(new THREE.Vector3());
      var s = this.data.tamanho / Math.max(tam.x, tam.y, tam.z, 1e-6);
      malha.scale.setScalar(s);
      malha.position.set(-centro.x * s, this.data.base ? -this.caixa.min.y * s : -centro.y * s, -centro.z * s);
    },
  });

  /** Toca a animação embutida no modelo (quando existir). */
  AFRAME.registerComponent("animacao-modelo", {
    init: function () {
      this.mixer = null;
      var self = this;
      this.el.addEventListener("model-loaded", function (e) {
        var modelo = e.detail.model;
        var clipes = modelo && modelo.animations;
        if (!clipes || !clipes.length) return;
        self.mixer = new THREE.AnimationMixer(modelo);
        self.mixer.clipAction(clipes[0]).play();
      });
    },
    tick: function (t, dt) {
      if (this.mixer && dt) this.mixer.update(Math.min(dt, 100) / 1000);
    },
  });

  /**
   * Efeitos de vida: entrada com "pop", respiração suave e reações.
   * Use el.components.efeitos.aparecer() ou .reagir("pular" | "girar" | "comida" | "carinho").
   */
  var DURACAO = { pular: 700, girar: 1000, comida: 1300, carinho: 1100 };

  AFRAME.registerComponent("efeitos", {
    init: function () {
      this.inicioPop = -1;
      this.acao = null;
      this.inicioAcao = -1;
      this.agora = 0;
    },
    aparecer: function () { this.inicioPop = this.agora; },
    pular: function () { this.reagir("pular"); },
    reagir: function (tipo) {
      if (!DURACAO[tipo]) return;
      this.acao = tipo;
      this.inicioAcao = this.agora;
    },
    tick: function (t) {
      this.agora = t;
      var sx = 1, sy = 1, y = 0, rz = 0, ry = 0;
      if (this.inicioPop >= 0) {
        var k = Math.min(1, (t - this.inicioPop) / 550);
        // easeOutBack: cresce passando um pouco do tamanho final e volta.
        var c = 1.70158;
        var pop = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
        sx = sy = pop;
        if (k >= 1) this.inicioPop = -1;
      }
      if (this.acao) {
        var p = (t - this.inicioAcao) / DURACAO[this.acao];
        if (p >= 1) {
          this.acao = null;
        } else if (this.acao === "pular") {
          y = Math.sin(p * Math.PI) * 0.3;
          rz = Math.sin(p * Math.PI * 2) * 0.15;
          sy *= 1 + Math.sin(p * Math.PI) * 0.06;
        } else if (this.acao === "girar") {
          // giro completo com aceleração suave
          ry = (1 - Math.cos(p * Math.PI)) * Math.PI;
          y = Math.sin(p * Math.PI) * 0.08;
        } else if (this.acao === "comida") {
          // três "mordidas": achata e estica
          var m = Math.sin(p * Math.PI * 6);
          sy *= 1 - Math.max(0, m) * 0.1;
          sx *= 1 + Math.max(0, m) * 0.05;
        } else if (this.acao === "carinho") {
          // balança de alegria e cresce um pouquinho
          rz = Math.sin(p * Math.PI * 5) * 0.12 * (1 - p);
          var cresce = 1 + Math.sin(p * Math.PI) * 0.08;
          sx *= cresce;
          sy *= cresce;
        }
      }
      var respiracao = 1 + Math.sin(t / 650) * 0.012;
      var o = this.el.object3D;
      o.scale.set(sx, sy * respiracao, sx);
      o.position.y = y;
      o.rotation.z = rz;
      o.rotation.y = ry;
    },
  });

  /* ---------- Utilitários de cena expostos para a interface ---------- */
  var raycaster = new THREE.Raycaster();
  var ndc = new THREE.Vector2();

  function cameraDa(cena) {
    var cam = cena.camera;
    // O AR.js define a projeção diretamente; mantém a inversa coerente para o raio.
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    return cam;
  }

  window.RAS = window.RAS || {};
  window.RAS.Cena = {
    /** O toque (x, y em px da tela) acertou o modelo? */
    tocou: function (modeloEl, x, y) {
      var malha = modeloEl.getObject3D("mesh");
      var cena = modeloEl.sceneEl;
      if (!malha || !cena || !cena.camera) return false;
      var r = cena.canvas.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, cameraDa(cena));
      var caixa = caixaReal(malha);
      caixa.expandByScalar(caixa.getSize(new THREE.Vector3()).length() * 0.08);
      return raycaster.ray.intersectsBox(caixa);
    },
    /** Posição na tela (px) do centro-alto do modelo, para soltar as partículas. */
    posicaoNaTela: function (modeloEl) {
      var malha = modeloEl.getObject3D("mesh");
      var cena = modeloEl.sceneEl;
      if (!malha || !cena || !cena.camera) return null;
      var caixa = caixaReal(malha);
      var centro = caixa.getCenter(new THREE.Vector3());
      centro.y = caixa.min.y + (caixa.max.y - caixa.min.y) * 0.75;
      centro.project(cameraDa(cena));
      if (centro.z > 1 || Math.abs(centro.x) > 1.2 || Math.abs(centro.y) > 1.2) return null;
      var r = cena.canvas.getBoundingClientRect();
      return { x: r.left + (centro.x + 1) / 2 * r.width, y: r.top + (1 - centro.y) / 2 * r.height };
    },
  };
})();
