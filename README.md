# RA Animals Sound

Projeto educativo de realidade aumentada: aponte a câmera do celular para um marcador e veja animais em 3D, com sons reais e curiosidades narradas.

**Site:** https://ra-animals-sounds.vercel.app/

## Páginas

| Página | O que faz |
| --- | --- |
| `index.html` | Página inicial: como funciona, animais, marcadores e sobre |
| `ar.html` | Realidade aumentada com a câmera (AR.js + A-Frame) |
| `visualizador.html` | Animais em 3D sem câmera nem marcador (gira, aproxima, ouve) |
| `marcadores.html` | Marcadores para imprimir ou mostrar em outra tela |

O site só funciona no Google Chrome: nos outros navegadores aparece uma tela pedindo para abrir no Chrome (`js/navegador.js`).

## Estrutura

```
js/animais.js        catálogo dos animais (fonte única: nome, modelo, som, marcador, curiosidades)
js/navegador.js      bloqueio para navegadores que não são o Chrome
js/nucleo.js         carregamento com progresso, sons, audiodescrição, ficha, interações, álbum, gestos
js/instalar.js       registro do service worker e botão "Instalar app"
js/componentes.js    componentes A-Frame (ajuste automático de escala, animações, efeitos)
js/ar.js             lógica da realidade aumentada
js/visualizador.js   lógica do visualizador 3D
js/inicio.js         página inicial
css/                 base.css (comum), inicio.css, experiencia.css (RA + 3D)
modelos/             modelos .glb otimizados (usados pelo site)
marcadores/          marcadores .patt (AR.js) + .png (impressão)
sons/                sons dos animais (sons/narracao/ = audiodescrições em MP3)
arquivos 3d/         modelos originais (não vão para o site — ver .vercelignore)
tools/               scripts Python para otimizar modelos e gerar marcadores/PDF
```

## Como adicionar um animal

1. Otimize o modelo (reduz as texturas; requer `pip install pillow`):
   ```
   python tools/otimizar_modelos.py "arquivos 3d/girafa.glb" modelos/girafa.glb
   ```
2. Gere o marcador e confira se ele não se parece com os outros (valores abaixo de 0,75 são seguros):
   ```
   python tools/gerar_marcadores.py emoji 🦒 marcadores/girafa --marca barra-topo+circulo-id
   python tools/gerar_marcadores.py verificar marcadores/*.patt
   ```
3. Coloque o som em `sons/` e adicione uma entrada em `js/animais.js` (com `descricao`, a audiodescrição).
4. Gere a narração com voz neural da Microsoft (requer `pip install edge-tts`):
   ```
   python tools/gerar_narracao.py girafa
   python tools/gerar_narracao.py --voz pt-BR-AntonioNeural   # trocar a voz de todos
   ```
5. Gere o PDF atualizado: `python tools/gerar_pdf_marcadores.py`
6. Aumente `VERSAO` em `sw.js` para os celulares com o app instalado baixarem os arquivos novos.

## App instalável (PWA)

`manifest.webmanifest` + `sw.js` permitem instalar o site como app no celular (Chrome → ⋮ → Instalar app,
ou pelo botão "Instalar app" do site). O service worker guarda modelos, marcadores e bibliotecas em cache,
então as próximas visitas abrem bem mais rápido.

## Rodar localmente

```
python -m http.server 8000
```
Abra http://localhost:8000 no Chrome. A câmera só funciona em `localhost` ou `https`.
