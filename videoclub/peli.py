#!/usr/bin/env python3
"""Comando para Hermes (o para ti) que gestiona la estantería del videoclub.

  python3 /root/videoclub/peli.py add "Alien 1979"     añade una peli o serie (el año es opcional)
  python3 /root/videoclub/peli.py add "juego: Hades"   añade un videojuego (Steam)
  python3 /root/videoclub/peli.py list                 pendientes de ver
  python3 /root/videoclub/peli.py list todas           todas, también las vistas
  python3 /root/videoclub/peli.py visto "Alien"        la marca como vista
  python3 /root/videoclub/peli.py pendiente "Alien"    la devuelve a pendientes
  python3 /root/videoclub/peli.py quitar "Alien"       la saca de la estantería
  python3 /root/videoclub/peli.py donde "Alien"        en qué plataformas está en España
"""
import sys
import vc


def plataformas(p):
    try:
        f = vc.ficha(p["id"], p.get("tipo", "movie")) if p.get("id") else None
    except Exception:
        return "no he podido consultar TMDB ahora mismo"
    if not f:
        return "sin datos de plataformas"
    if f.get("categoria") == "juego":
        return "en Steam" + (f" ({f['precio']})" if f.get("precio") else "")
    pl = f["plataformas"]
    partes = []
    if pl["suscripcion"]:
        partes.append("incluida en " + ", ".join(x["nombre"] for x in pl["suscripcion"][:4]))
    if pl["alquiler"]:
        partes.append("alquiler en " + ", ".join(x["nombre"] for x in pl["alquiler"][:3]))
    if not partes and pl["compra"]:
        partes.append("solo compra en " + ", ".join(x["nombre"] for x in pl["compra"][:3]))
    return "; ".join(partes) or "ahora mismo no está en ninguna plataforma en España"


def una(texto):
    c = vc.encontrar(vc.leer(), texto)
    if not c:
        sys.exit(f"No encuentro «{texto}» en la estantería.")
    if len(c) > 1:
        sys.exit("Hay varias: " + "; ".join(f"{p['titulo']} ({p['anio']})" for p in c) + ". Dime el año.")
    return c[0]


def main(a):
    if not a or a[0] in ("-h", "--help", "ayuda"):
        print(__doc__)
        return
    cmd, resto = a[0], " ".join(a[1:]).strip()
    if cmd in ("add", "añadir", "anadir"):
        if not resto:
            sys.exit("Dime el título.")
        vc.sincronizar_md()
        p, nueva = vc.anadir(resto)
        if nueva:
            vc.anadir_md(p)
        if not nueva:
            print(f"«{p['titulo']}» ({p['anio']}) ya estaba en la estantería.")
        elif p.get("id"):
            print(f"Guardada: {p['titulo']} ({p['anio']}). Dónde verla: {plataformas(p)}.")
        else:
            print(f"Guardada «{p['titulo']}», pero no la encuentro en TMDB: revisa el título o añade el año.")
    elif cmd in ("list", "lista"):
        vc.sincronizar_md()
        pelis = vc.leer()
        if resto != "todas":
            pelis = [p for p in pelis if not p.get("visto")]
        if not pelis:
            print("La estantería está vacía." if resto == "todas" else "No tienes pelis pendientes.")
        for p in pelis:
            print(f"- {p['titulo']} ({p['anio']})" + (" ✓ vista" if p.get("visto") else ""))
    elif cmd == "visto":
        p = una(resto); vc.cambiar(p["key"], visto=True); print(f"Marcada como vista: {p['titulo']}.")
    elif cmd == "pendiente":
        p = una(resto); vc.cambiar(p["key"], visto=False); print(f"De vuelta a pendientes: {p['titulo']}.")
    elif cmd in ("quitar", "borrar"):
        p = una(resto); vc.quitar(p["key"]); print(f"Quitada de la estantería: {p['titulo']}.")
    elif cmd == "donde":
        p = una(resto); print(f"{p['titulo']} ({p['anio']}): {plataformas(p)}.")
    else:
        sys.exit("No conozco ese comando. Usa: add, list, visto, pendiente, quitar, donde.")


if __name__ == "__main__":
    main(sys.argv[1:])
