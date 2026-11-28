"""
Otimiza modelos .glb para uso na web/RA reduzindo as texturas embutidas.

A geometria dos modelos é leve; o peso vem de texturas PNG de 2048-4096 px.
Este script redimensiona cada textura (padrão: máx. 1024 px) e converte para
JPEG quando a imagem não usa transparência. O restante do arquivo fica igual.

Uso:
    python tools/otimizar_modelos.py "arquivos 3d/dog.glb" modelos/cachorro.glb
    python tools/otimizar_modelos.py entrada.glb saida.glb --max 2048 --qualidade 85

Requer apenas Pillow (pip install pillow).
"""
import argparse
import io
import json
import struct

from PIL import Image

GLB_MAGIC = 0x46546C67
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942


def ler_glb(caminho):
    dados = open(caminho, "rb").read()
    magic, _versao, _total = struct.unpack("<III", dados[:12])
    if magic != GLB_MAGIC:
        raise ValueError(f"{caminho} não é um arquivo GLB")
    pos, gltf, binario = 12, None, b""
    while pos < len(dados):
        tam, tipo = struct.unpack("<II", dados[pos:pos + 8])
        bloco = dados[pos + 8:pos + 8 + tam]
        if tipo == CHUNK_JSON:
            gltf = json.loads(bloco)
        elif tipo == CHUNK_BIN:
            binario = bloco
        pos += 8 + tam
    return gltf, binario


def escrever_glb(caminho, gltf, binario):
    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js += b" " * ((4 - len(js) % 4) % 4)
    binario += b"\0" * ((4 - len(binario) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binario)
    with open(caminho, "wb") as f:
        f.write(struct.pack("<III", GLB_MAGIC, 2, total))
        f.write(struct.pack("<II", len(js), CHUNK_JSON) + js)
        f.write(struct.pack("<II", len(binario), CHUNK_BIN) + binario)


def tem_transparencia(img):
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        alfa = img.convert("RGBA").getchannel("A")
        return alfa.getextrema()[0] < 250
    return False


def otimizar_imagem(bruto, tam_max, qualidade):
    img = Image.open(io.BytesIO(bruto))
    img.load()
    if max(img.size) > tam_max:
        escala = tam_max / max(img.size)
        img = img.resize((max(1, round(img.width * escala)), max(1, round(img.height * escala))), Image.LANCZOS)
    saida = io.BytesIO()
    if tem_transparencia(img):
        # Paleta de 256 cores com alfa: perda visual mínima, arquivo bem menor.
        img.convert("RGBA").quantize(256, method=Image.Quantize.FASTOCTREE).save(saida, "PNG", optimize=True)
        return saida.getvalue(), "image/png"
    img.convert("RGB").save(saida, "JPEG", quality=qualidade, optimize=True, progressive=True)
    return saida.getvalue(), "image/jpeg"


def imagens_de_cor(gltf):
    """Índices das imagens usadas como cor (as demais são mapas de dados)."""
    texturas = set()
    for m in gltf.get("materials", []):
        pbr = m.get("pbrMetallicRoughness", {})
        sg = m.get("extensions", {}).get("KHR_materials_pbrSpecularGlossiness", {})
        for t in (pbr.get("baseColorTexture"), sg.get("diffuseTexture"), m.get("emissiveTexture")):
            if t:
                texturas.add(t["index"])
    return {gltf["textures"][t].get("source") for t in texturas}


def otimizar(entrada, saida, tam_max=1024, qualidade=82):
    gltf, binario = ler_glb(entrada)
    cor = imagens_de_cor(gltf)
    novos = {}  # índice do bufferView -> bytes novos
    for i_img, img in enumerate(gltf.get("images", [])):
        if "bufferView" not in img:
            continue
        bv = gltf["bufferViews"][img["bufferView"]]
        ini = bv.get("byteOffset", 0)
        bruto = binario[ini:ini + bv["byteLength"]]
        novo, mime = otimizar_imagem(bruto, tam_max if i_img in cor else tam_max // 2, qualidade)
        if len(novo) < len(bruto):
            novos[img["bufferView"]] = novo
            img["mimeType"] = mime

    # Reconstrói o buffer binário mantendo a ordem e o alinhamento de 4 bytes.
    partes, pos = [], 0
    for i, bv in enumerate(gltf["bufferViews"]):
        ini = bv.get("byteOffset", 0)
        trecho = novos.get(i, binario[ini:ini + bv["byteLength"]])
        pad = (4 - pos % 4) % 4
        partes.append(b"\0" * pad)
        pos += pad
        bv["byteOffset"] = pos
        bv["byteLength"] = len(trecho)
        partes.append(trecho)
        pos += len(trecho)
    novo_bin = b"".join(partes)
    gltf["buffers"] = [{"byteLength": len(novo_bin) + (4 - len(novo_bin) % 4) % 4}]
    escrever_glb(saida, gltf, novo_bin)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("entrada")
    p.add_argument("saida")
    p.add_argument("--max", type=int, default=1024, help="lado máximo das texturas em px (padrão 1024)")
    p.add_argument("--qualidade", type=int, default=82, help="qualidade JPEG (padrão 82)")
    a = p.parse_args()
    otimizar(a.entrada, a.saida, a.max, a.qualidade)
    import os
    print(f"{a.entrada}: {os.path.getsize(a.entrada) // 1024} KB -> {os.path.getsize(a.saida) // 1024} KB")
