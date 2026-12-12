"""Videoclub · lógica compartida por el servidor (server.py) y el comando de Hermes (peli.py).
Todo vive en esta carpeta del Redmi: pelis.json (tu lista), cache/ (fichas de TMDB) e img/ (portadas)."""
import json, os, re, time, unicodedata, urllib.parse, urllib.request, uuid

DIR = os.path.dirname(os.path.abspath(__file__))
LISTA = os.path.join(DIR, "pelis.json")
CACHE = os.path.join(DIR, "cache")
IMG = os.path.join(DIR, "img")
API = os.environ.get("TMDB_BASE", "https://api.themoviedb.org/3")
IMG_BASE = os.environ.get("TMDB_IMG", "https://image.tmdb.org/t/p")
PAIS = "ES"
FRESCO = 3 * 86400  # las plataformas cambian: se vuelven a consultar cada 3 días


def _clave():
    k = os.environ.get("TMDB_API_KEY")
    if not k:
        try:
            for line in open(os.path.join(DIR, ".env"), encoding="utf-8"):
                if line.startswith("TMDB_API_KEY="):
                    k = line.split("=", 1)[1].strip()
        except FileNotFoundError:
            pass
    if not k:
        raise RuntimeError("Falta la clave de TMDB en /root/videoclub/.env")
    return k


def tmdb(ruta, **params):
    params = {"api_key": _clave(), "language": "es-ES", **params}
    url = f"{API}{ruta}?{urllib.parse.urlencode(params)}"
    with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept": "application/json"}), timeout=15) as r:
        return json.load(r)


def _norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


# ---------- lista ----------
def leer():
    try:
        with open(LISTA, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def guardar(pelis):
    tmp = LISTA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(pelis, f, ensure_ascii=False, indent=1)
    os.replace(tmp, LISTA)


def separar_anio(texto):
    m = re.search(r"\(?\b(19\d\d|20\d\d)\b\)?\s*$", texto.strip())
    if m:
        return texto[: m.start()].strip(" -·,"), int(m.group(1))
    return texto.strip(), None


def buscar(q, anio=None):
    params = {"query": q, "include_adult": "false"}
    if anio:
        params["year"] = anio
    res = tmdb("/search/movie", **params).get("results", [])
    if not res and anio:
        res = tmdb("/search/movie", query=q, include_adult="false").get("results", [])
    return [
        {
            "id": r["id"],
            "titulo": r.get("title") or r.get("original_title"),
            "titulo_original": r.get("original_title"),
            "anio": (r.get("release_date") or "")[:4],
            "poster": f"/img/w185{r['poster_path']}" if r.get("poster_path") else None,
            "popularidad": r.get("popularity", 0),
        }
        for r in res[:10]
    ]


def encontrar(pelis, texto):
    t, anio = separar_anio(texto)
    n = _norm(t)
    cands = [p for p in pelis if n and (n == _norm(p.get("titulo")) or n == _norm(p.get("titulo_original")))]
    if not cands:
        cands = [p for p in pelis if n and (n in _norm(p.get("titulo")) or n in _norm(p.get("titulo_original")))]
    if anio:
        cands = [p for p in cands if str(p.get("anio")) == str(anio)] or cands
    return cands


def anadir(texto=None, tmdb_id=None):
    """Añade por texto ('Alien 1979') o por id de TMDB. Devuelve (peli, nueva:bool)."""
    pelis = leer()
    if tmdb_id is None:
        titulo, anio = separar_anio(texto)
        res = buscar(titulo, anio)
        if res:
            exactos = [r for r in res if _norm(r["titulo"]) == _norm(titulo) or _norm(r["titulo_original"]) == _norm(titulo)]
            elegido = (exactos or res)[0] if anio else max(exactos or res[:3], key=lambda r: r["popularidad"])
            tmdb_id = elegido["id"]
        else:
            p = {"key": uuid.uuid4().hex[:8], "id": None, "titulo": titulo, "titulo_original": titulo,
                 "anio": anio or "", "visto": False, "fecha": time.strftime("%Y-%m-%d")}
            pelis.append(p)
            guardar(pelis)
            return p, True
    for p in pelis:
        if p.get("id") == int(tmdb_id):
            return p, False
    f = ficha(int(tmdb_id))
    p = {"key": str(tmdb_id), "id": int(tmdb_id), "titulo": f["titulo"], "titulo_original": f["titulo_original"],
         "anio": f["anio"], "visto": False, "fecha": time.strftime("%Y-%m-%d")}
    pelis.append(p)
    guardar(pelis)
    return p, True


def cambiar(key, **cambios):
    pelis = leer()
    for p in pelis:
        if p["key"] == key:
            p.update(cambios)
            if cambios.get("visto"):
                p["visto_fecha"] = time.strftime("%Y-%m-%d")
    guardar(pelis)


def quitar(key):
    guardar([p for p in leer() if p["key"] != key])


# ---------- fichas de TMDB (con caché) ----------
def ficha(tmdb_id, forzar=False):
    os.makedirs(CACHE, exist_ok=True)
    ruta = os.path.join(CACHE, f"{tmdb_id}.json")
    try:
        with open(ruta, encoding="utf-8") as f:
            c = json.load(f)
        if not forzar and time.time() - c.get("_t", 0) < FRESCO:
            return c
    except (FileNotFoundError, json.JSONDecodeError):
        c = None
    try:
        d = tmdb(f"/movie/{tmdb_id}", append_to_response="credits,watch/providers")
    except Exception:
        if c:
            return c  # sin conexión: usamos la ficha guardada
        raise
    wp = (d.get("watch/providers") or {}).get("results", {}).get(PAIS, {})
    plat = lambda k: [{"nombre": x["provider_name"], "logo": f"/img/w92{x['logo_path']}" if x.get("logo_path") else None}
                      for x in sorted(wp.get(k, []), key=lambda x: x.get("display_priority", 99))]
    crew = (d.get("credits") or {}).get("crew", [])
    c = {
        "_t": time.time(),
        "id": d["id"],
        "titulo": d.get("title") or d.get("original_title"),
        "titulo_original": d.get("original_title"),
        "anio": (d.get("release_date") or "")[:4],
        "poster": f"/img/w342{d['poster_path']}" if d.get("poster_path") else None,
        "sinopsis": d.get("overview") or "",
        "duracion": d.get("runtime") or None,
        "generos": [g["name"] for g in d.get("genres", [])][:3],
        "director": ", ".join(x["name"] for x in crew if x.get("job") == "Director")[:60],
        "nota": round(d.get("vote_average") or 0, 1),
        "lema": d.get("tagline") or "",
        "plataformas": {"suscripcion": plat("flatrate") + plat("free") + plat("ads"), "alquiler": plat("rent"), "compra": plat("buy")},
        "enlace": wp.get("link") or f"https://www.themoviedb.org/movie/{d['id']}/watch?locale={PAIS}",
        "tmdb": f"https://www.themoviedb.org/movie/{d['id']}",
    }
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(c, f, ensure_ascii=False)
    return c


def estanteria():
    out = []
    for p in leer():
        item = dict(p)
        if p.get("id"):
            try:
                item.update({k: v for k, v in ficha(p["id"]).items() if k not in ("_t", "titulo", "titulo_original", "anio")})
            except Exception:
                pass
        out.append(item)
    return out


def imagen(tam, nombre):
    """Descarga una vez cada portada o logo y luego la sirve desde el Redmi."""
    if tam not in ("w92", "w185", "w342", "w500") or not re.fullmatch(r"[A-Za-z0-9_\-]+\.(jpg|png|svg|webp)", nombre):
        return None
    os.makedirs(os.path.join(IMG, tam), exist_ok=True)
    ruta = os.path.join(IMG, tam, nombre)
    if not os.path.exists(ruta):
        with urllib.request.urlopen(f"{IMG_BASE}/{tam}/{nombre}", timeout=20) as r:
            datos = r.read()
        with open(ruta + ".tmp", "wb") as f:
            f.write(datos)
        os.replace(ruta + ".tmp", ruta)
    return ruta
