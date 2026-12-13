#!/usr/bin/env python3
"""Saca el texto (descripción, título, autor) de un reel o post de Instagram, TikTok o YouTube.
Uso: python3 reel.py URL   → imprime JSON con lo que haya encontrado. No descarga el vídeo."""
import html, json, re, shutil, subprocess, sys, urllib.request

UA = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "es-ES,es;q=0.9"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8", "ignore")


def limpiar(t):
    t = re.sub(r"<br\s*/?>", "\n", t)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"[ \t]+", " ", html.unescape(t)).strip()


def instagram_embed(url):
    m = re.search(r"instagram\.com/(?:[^/]+/)?(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)", url)
    if not m:
        return None
    page = get(f"https://www.instagram.com/p/{m.group(1)}/embed/captioned/")
    cap = re.search(r'class="Caption"[^>]*>(.*?)</div>', page, re.S)
    autor = re.search(r'class="UsernameText"[^>]*>(.*?)<', page, re.S)
    if not cap:
        return None
    texto = limpiar(cap.group(1))
    if autor:
        texto = re.sub(r"^\s*" + re.escape(limpiar(autor.group(1))) + r"\s*", "", texto)
    return {"fuente": "instagram-embed", "autor": limpiar(autor.group(1)) if autor else None, "texto": texto}


def ytdlp(url):
    exe = shutil.which("yt-dlp")
    if not exe:
        return None
    p = subprocess.run([exe, "--skip-download", "--no-warnings", "-J", url], capture_output=True, text=True, timeout=60)
    if p.returncode != 0:
        return None
    d = json.loads(p.stdout)
    return {"fuente": "yt-dlp", "autor": d.get("uploader") or d.get("channel"), "titulo": d.get("title"),
            "texto": (d.get("description") or "").strip(), "musica": d.get("track") or d.get("artist")}


def meta_og(url):
    page = get(url)
    og = dict(re.findall(r'<meta[^>]+property="og:(title|description)"[^>]+content="([^"]*)"', page))
    if not og:
        return None
    return {"fuente": "metadatos", "titulo": html.unescape(og.get("title", "")), "texto": html.unescape(og.get("description", ""))}


def main():
    if len(sys.argv) < 2:
        sys.exit("Uso: reel.py URL")
    url = sys.argv[1].strip()
    errores = []
    for f in (instagram_embed, ytdlp, meta_og):
        try:
            r = f(url)
            if r and (r.get("texto") or r.get("titulo")):
                r["url"] = url
                print(json.dumps(r, ensure_ascii=False, indent=1))
                return
        except Exception as e:
            errores.append(f"{f.__name__}: {e}")
    print(json.dumps({"url": url, "texto": None, "aviso": "No he podido leer el texto del reel", "errores": errores}, ensure_ascii=False))


if __name__ == "__main__":
    main()
