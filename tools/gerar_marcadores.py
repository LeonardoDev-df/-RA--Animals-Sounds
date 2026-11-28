"""
Gera marcadores AR.js (.patt + .png para impressão) a partir de uma imagem.

Reproduz o algoritmo do "AR.js Marker Training" (pattRatio 0.5):
  - a imagem interna ocupa 50% do marcador, cercada por uma borda preta;
  - o .patt guarda a imagem interna em 16x16 px, canais B/G/R, nas 4 rotações.

Uso:
    python tools/gerar_marcadores.py emoji 🐘 marcadores/elefante
    python tools/gerar_marcadores.py emoji 🐘 marcadores/elefante --espelhar --marca barra-topo
    python tools/gerar_marcadores.py imagem foto.png marcadores/onca
    python tools/gerar_marcadores.py verificar marcadores/*.patt

O modo "emoji" usa a fonte de emojis do Windows e converte o desenho em
silhueta preta, que é o que melhor funciona para o rastreamento.
"""
import itertools
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

TAM_PNG = 512          # tamanho do PNG final (marcador + margem branca)
PATT = 16              # resolução do .patt
FONTE_EMOJI = r"C:\Windows\Fonts\seguiemj.ttf"


MARCAS = ("nenhuma", "barra-topo", "barra-base", "barra-esq", "barra-dir",
          "circulo-se", "circulo-sd", "circulo-ie", "circulo-id",
          "triangulo-se", "triangulo-sd", "triangulo-ie", "triangulo-id")


def desenhar_marca(img, marca):
    """Selo geométrico que diferencia marcadores de silhuetas parecidas.
    Aceita vários selos separados por "+", ex.: "barra-topo+circulo-id"."""
    if "+" in marca:
        for m in marca.split("+"):
            desenhar_marca(img, m)
        return
    d, t = ImageDraw.Draw(img), img.width
    b = t // 7
    caixas = {
        "barra-topo": (0, 0, t, b), "barra-base": (0, t - b, t, t),
        "barra-esq": (0, 0, b, t), "barra-dir": (t - b, 0, t, t),
    }
    if marca in caixas:
        d.rectangle(caixas[marca], fill="black")
    elif marca.startswith("circulo"):
        r = t // 5
        cx = r if marca[-1] == "e" else t - r
        cy = r if marca[-2] == "s" else t - r
        d.ellipse((cx - r + 6, cy - r + 6, cx + r - 6, cy + r - 6), fill="black")
    elif marca.startswith("triangulo"):
        k = round(t * 0.42)
        x = 0 if marca[-1] == "e" else t
        y = 0 if marca[-2] == "s" else t
        dx = k if x == 0 else -k
        dy = k if y == 0 else -k
        d.polygon([(x, y), (x + dx, y), (x, y + dy)], fill="black")


def silhueta_emoji(emoji, tam=400, espelhar=False, marca="nenhuma"):
    fonte = ImageFont.truetype(FONTE_EMOJI, 109)
    tela = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
    ImageDraw.Draw(tela).text((80, 80), emoji, font=fonte, embedded_color=True, anchor="mm")
    caixa = tela.getbbox()
    alfa = tela.getchannel("A").crop(caixa)
    # Encaixa a silhueta (85% da área) num quadrado branco.
    if espelhar:
        alfa = alfa.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    util = 0.85 if marca == "nenhuma" else 0.62
    escala = util * tam / max(alfa.size)
    alfa = alfa.resize((round(alfa.width * escala), round(alfa.height * escala)), Image.LANCZOS)
    interna = Image.new("RGB", (tam, tam), "white")
    preto = Image.new("RGB", alfa.size, "black")
    interna.paste(preto, ((tam - alfa.width) // 2, (tam - alfa.height) // 2), alfa.point(lambda v: 255 if v > 100 else 0))
    desenhar_marca(interna, marca)
    return interna


def montar_png(interna):
    """Marcador: margem branca + borda preta + imagem interna (50%)."""
    lado = round(TAM_PNG * 0.8)            # quadrado preto
    interno = lado // 2
    png = Image.new("RGB", (TAM_PNG, TAM_PNG), "white")
    m = (TAM_PNG - lado) // 2
    png.paste(Image.new("RGB", (lado, lado), "black"), (m, m))
    png.paste(interna.convert("RGB").resize((interno, interno), Image.LANCZOS), (m + lado // 4, m + lado // 4))
    return png


def gerar_patt(interna):
    base = interna.convert("RGB").resize((PATT, PATT), Image.BILINEAR)
    blocos = []
    # Mesma ordem do treinador do AR.js: 0°, depois giros de 90° anti-horário.
    for rot in (None, Image.Transpose.ROTATE_90, Image.Transpose.ROTATE_180, Image.Transpose.ROTATE_270):
        img = base if rot is None else base.transpose(rot)
        px = img.load()
        linhas = []
        for canal in (2, 1, 0):  # B, G, R
            for y in range(PATT):
                linhas.append(" ".join(f"{px[x, y][canal]:3d}" for x in range(PATT)))
        blocos.append("\n".join(linhas))
    return "\n\n".join(blocos) + "\n"


def ler_patt(caminho):
    nums = [int(v) for v in Path(caminho).read_text().split()]
    tam = PATT * PATT * 3
    return [nums[i * tam:(i + 1) * tam] for i in range(4)]


def correlacao(a, b):
    ma, mb = sum(a) / len(a), sum(b) / len(b)
    da = [x - ma for x in a]
    db = [x - mb for x in b]
    num = sum(x * y for x, y in zip(da, db))
    den = (sum(x * x for x in da) * sum(y * y for y in db)) ** 0.5 or 1
    return num / den


def semelhanca(pa, pb):
    """Maior correlação entre a rotação 0 de A e qualquer rotação de B."""
    return max(correlacao(pa[0], r) for r in pb)


def verificar(caminhos):
    """Mostra a semelhança máxima entre pares de marcadores (quanto menor, melhor)."""
    patts = {Path(c).stem: ler_patt(c) for c in caminhos}
    pares = []
    for (na, pa), (nb, pb) in itertools.combinations(patts.items(), 2):
        pares.append((max(semelhanca(pa, pb), semelhanca(pb, pa)), na, nb))
    for s, na, nb in sorted(pares, reverse=True)[:10]:
        alerta = "  <-- risco de confusão" if s > 0.75 else ""
        print(f"{s:.2f}  {na} x {nb}{alerta}")


def salvar(interna, destino):
    destino = Path(destino)
    destino.parent.mkdir(parents=True, exist_ok=True)
    montar_png(interna).save(destino.with_suffix(".png"))
    destino.with_suffix(".patt").write_text(gerar_patt(interna))
    print("gerado:", destino.with_suffix(".png"), destino.with_suffix(".patt"))


if __name__ == "__main__":
    modo, *args = sys.argv[1:] or ["?"]
    if modo == "emoji":
        marca = args[args.index("--marca") + 1] if "--marca" in args else "nenhuma"
        salvar(silhueta_emoji(args[0], espelhar="--espelhar" in args, marca=marca), args[1])
    elif modo == "imagem":
        salvar(Image.open(args[0]), args[1])
    elif modo == "verificar":
        verificar(args)
    else:
        print(__doc__)
