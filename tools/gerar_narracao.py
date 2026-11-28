"""
Gera a audiodescrição de cada animal em MP3 com as vozes neurais da Microsoft
(as mesmas do "Ler em voz alta" do Edge), usando o pacote edge-tts.

Os arquivos ficam em sons/narracao/<id>.mp3 e são tocados pelo site; assim a
voz é a mesma em qualquer celular. Sem o arquivo, o site usa a voz do aparelho.

Uso:
    pip install edge-tts
    python tools/gerar_narracao.py                 # todos os animais
    python tools/gerar_narracao.py gato elefante   # só alguns
    python tools/gerar_narracao.py --voz pt-BR-AntonioNeural

Vozes em português do Brasil: pt-BR-FranciscaNeural, pt-BR-ThalitaMultilingualNeural,
pt-BR-AntonioNeural.
"""
import argparse
import asyncio
import json
import re
from pathlib import Path

import edge_tts

RAIZ = Path(__file__).resolve().parent.parent
CAMPOS = ("id", "nome", "habitat", "alimentacao", "curiosidade", "descricao")


def ler_animais():
    js = (RAIZ / "js" / "animais.js").read_text(encoding="utf-8")
    blocos = re.split(r"\n  \{\n", js)[1:]
    animais = []
    for b in blocos:
        a = {}
        for c in CAMPOS:
            m = re.search(r"\b%s:\s*\n?\s*(\"(?:[^\"\\]|\\.)*\")" % c, b)
            if m:
                a[c] = json.loads(m.group(1))
        if "id" in a:
            animais.append(a)
    return animais


def texto(a):
    return (
        f"{a['nome']}. "
        f"Audiodescrição: {a['descricao']} "
        f"Você sabia? {a['curiosidade']} "
        f"Onde vive: {a['habitat']}. "
        f"Alimentação: {a['alimentacao']}."
    )


async def gerar(animais, voz, velocidade):
    pasta = RAIZ / "sons" / "narracao"
    pasta.mkdir(parents=True, exist_ok=True)
    for a in animais:
        destino = pasta / f"{a['id']}.mp3"
        await edge_tts.Communicate(texto(a), voz, rate=velocidade).save(str(destino))
        print(f"{destino.relative_to(RAIZ)}  ({destino.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("ids", nargs="*", help="ids dos animais (padrão: todos)")
    p.add_argument("--voz", default="pt-BR-FranciscaNeural")
    p.add_argument("--velocidade", default="-5%", help="ex.: -10%%, +0%%")
    a = p.parse_args()
    lista = [x for x in ler_animais() if not a.ids or x["id"] in a.ids]
    if not lista:
        raise SystemExit("Nenhum animal encontrado.")
    asyncio.run(gerar(lista, a.voz, a.velocidade))
