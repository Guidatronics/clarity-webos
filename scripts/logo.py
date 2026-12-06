#!/usr/bin/env python3
"""Dibuja el logo de Clarity (anillo menta con un corte arriba a la derecha y un
punto claro al centro, diseño hecho con ChatGPT) a cualquier tamaño, sin librerías.

  python3 scripts/logo.py   →  app/clarity-80.png, app/clarity-130.png, marca/clarity-1024.png
"""
import math
import os
import struct
import zlib

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONDO = (0x0f, 0x26, 0x26)
ANILLO = (0x4f, 0xe3, 0xc1)
PUNTO = (0xe8, 0xff, 0xf9)
# Medidas tomadas del diseño original (lienzo de 1254 px)
BASE, CX, CY = 1254.0, 626.0, 626.0
R_EXT, R_INT, R_PUNTO = 402.0, 314.0, 84.0
CORTE = (-55.3, -38.0)          # grados; y hacia abajo, así que es arriba a la derecha


def color_en(x, y):
    """Color del punto (x, y) en coordenadas del lienzo original, o None si es fondo."""
    dx, dy = x - CX, y - CY
    d = math.hypot(dx, dy)
    if d <= R_PUNTO:
        return PUNTO
    if R_INT <= d <= R_EXT:
        a = math.degrees(math.atan2(dy, dx))
        if not (CORTE[0] < a < CORTE[1]):
            return ANILLO
    return None


def dibujar(n, muestras=4):
    esc = BASE / n
    filas = []
    paso = 1.0 / muestras
    for py in range(n):
        fila = bytearray([0])            # filtro PNG "ninguno"
        for px in range(n):
            r = g = b = 0
            for sy in range(muestras):
                for sx in range(muestras):
                    c = color_en((px + (sx + .5) * paso) * esc, (py + (sy + .5) * paso) * esc) or FONDO
                    r += c[0]; g += c[1]; b += c[2]
            t = muestras * muestras
            fila += bytes((round(r / t), round(g / t), round(b / t)))
        filas.append(bytes(fila))
    return filas


def png(ruta, n, muestras=4):
    def trozo(tipo, datos):
        return struct.pack(">I", len(datos)) + tipo + datos + struct.pack(">I", zlib.crc32(tipo + datos) & 0xffffffff)
    crudo = b"".join(dibujar(n, muestras))
    with open(ruta, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + trozo(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0))
                + trozo(b"IDAT", zlib.compress(crudo, 9)) + trozo(b"IEND", b""))
    print(f"{ruta} ({n} px)")


if __name__ == "__main__":
    os.makedirs(os.path.join(RAIZ, "marca"), exist_ok=True)
    png(os.path.join(RAIZ, "app", "clarity-80.png"), 80)
    png(os.path.join(RAIZ, "app", "clarity-130.png"), 130)
    png(os.path.join(RAIZ, "marca", "clarity-1024.png"), 1024, 2)
