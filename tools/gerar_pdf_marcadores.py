"""
Gera Marcadores.pdf (A4, 2 marcadores por folha) a partir de js/animais.js.

Uso:  python tools/gerar_pdf_marcadores.py
"""
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
DPI = 200
MM = DPI / 25.4
A4 = (round(210 * MM), round(297 * MM))
LADO_MARCADOR = round(115 * MM)  # o PNG tem margem branca; a borda preta fica com ~92 mm


def animais():
    js = (RAIZ / "js" / "animais.js").read_text(encoding="utf-8")
    nomes = re.findall(r'nome:\s*"([^"]+)"', js)
    marcadores = re.findall(r'marcador:\s*"([^"]+)"', js)
    return list(zip(nomes, marcadores))


def fonte(tam, negrito=True):
    for nome in (("segoeuib.ttf", "arialbd.ttf") if negrito else ("segoeui.ttf", "arial.ttf")):
        try:
            return ImageFont.truetype(nome, tam)
        except OSError:
            continue
    return ImageFont.load_default()


def pagina(itens):
    folha = Image.new("RGB", A4, "white")
    d = ImageDraw.Draw(folha)
    metade = A4[1] // 2
    for i, (nome, marcador) in enumerate(itens):
        topo = i * metade
        img = Image.open(RAIZ / f"{marcador}.png").convert("RGB").resize((LADO_MARCADOR, LADO_MARCADOR), Image.LANCZOS)
        x = (A4[0] - LADO_MARCADOR) // 2
        y = topo + round(12 * MM)
        folha.paste(img, (x, y))
        d.text((A4[0] // 2, y + LADO_MARCADOR + round(4 * MM)), nome, fill="#14211c", font=fonte(round(9 * MM)), anchor="mt")
        d.text((A4[0] // 2, y + LADO_MARCADOR + round(15 * MM)), "RA Animals Sound · ra-animals-sounds.vercel.app",
               fill="#5b6b64", font=fonte(round(3.6 * MM), False), anchor="mt")
    # linha de corte
    for xx in range(round(10 * MM), A4[0] - round(10 * MM), round(4 * MM)):
        d.line((xx, metade, xx + round(2 * MM), metade), fill="#c8d3ce", width=2)
    return folha


if __name__ == "__main__":
    lista = animais()
    paginas = [pagina(lista[i:i + 2]) for i in range(0, len(lista), 2)]
    destino = RAIZ / "Marcadores.pdf"
    paginas[0].save(destino, save_all=True, append_images=paginas[1:], resolution=DPI)
    print(f"{destino} — {len(lista)} marcadores em {len(paginas)} páginas")
