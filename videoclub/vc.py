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


STEAM = os.environ.get("STEAM_BASE", "https://store.steampowered.com")
STEAM_IMG = [
    "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{id}/library_600x900.jpg",
    "https://steamcdn-a.akamaihd.net/steam/apps/{id}/library_600x900.jpg",
    "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{id}/header.jpg",
]
if os.environ.get("STEAM_IMG"):
    STEAM_IMG = [os.environ["STEAM_IMG"]]


def steam(ruta, **params):
    url = f"{STEAM}{ruta}?{urllib.parse.urlencode({'l': 'spanish', 'cc': 'ES', **params})}"
    req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "Mozilla/5.0 Videoclub"})
    with urllib.request.urlopen(req, timeout=15) as r:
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


def _res(r, tipo):
    tv = tipo == "tv"
    fecha = (r.get("first_air_date") if tv else r.get("release_date")) or ""
    return {
        "id": r["id"], "tipo": tipo,
        "titulo": (r.get("name") if tv else r.get("title")) or r.get("original_name") or r.get("original_title"),
        "titulo_original": r.get("original_name") if tv else r.get("original_title"),
        "anio": fecha[:4],
        "poster": f"/img/w185{r['poster_path']}" if r.get("poster_path") else None,
        "popularidad": r.get("popularity", 0),
    }


def buscar(q, anio=None, tipo=None):
    """tipo: "movie", "tv", "game" (Steam) o None (películas y series)."""
    if tipo == "game":
        items = steam("/api/storesearch/", term=q).get("items", [])
        return [{"id": it["id"], "tipo": "game", "titulo": it["name"], "titulo_original": it["name"], "anio": "",
                 "poster": f"/img/steam/{it['id']}.jpg", "popularidad": 0} for it in items[:12]]
    if tipo in ("movie", "tv"):
        params = {"query": q, "include_adult": "false"}
        if anio:
            params["year" if tipo == "movie" else "first_air_date_year"] = anio
        res = [_res(r, tipo) for r in tmdb(f"/search/{tipo}", **params).get("results", [])]
        if not res and anio:
            res = [_res(r, tipo) for r in tmdb(f"/search/{tipo}", query=q, include_adult="false").get("results", [])]
    else:
        res = [_res(r, r["media_type"]) for r in tmdb("/search/multi", query=q, include_adult="false").get("results", [])
               if r.get("media_type") in ("movie", "tv")]
        if anio:
            res = [r for r in res if r["anio"] == str(anio)] or res
    return res[:12]


def encontrar(pelis, texto):
    t, anio = separar_anio(texto)
    n = _norm(t)
    cands = [p for p in pelis if n and (n == _norm(p.get("titulo")) or n == _norm(p.get("titulo_original")))]
    if not cands:
        cands = [p for p in pelis if n and (n in _norm(p.get("titulo")) or n in _norm(p.get("titulo_original")))]
    if anio:
        cands = [p for p in cands if str(p.get("anio")) == str(anio)] or cands
    return cands


def _clave_de(tmdb_id, tipo):
    return str(tmdb_id) if tipo == "movie" else f"{tipo}-{tmdb_id}"


def anadir(texto=None, tmdb_id=None, tipo=None, visto=False):
    """Añade por texto ('Alien 1979', 'serie: Dark') o por id de TMDB. Devuelve (peli, nueva:bool)."""
    pelis = leer()
    if tmdb_id is None:
        m = re.match(r"\s*(serie|series|tv|peli|pel[ií]cula|movie|juego|videojuego|game|anime)\s*[:\-]\s*(.+)", texto or "", re.I)
        if m:
            w = m.group(1).lower()
            tipo = ("game" if w in ("juego", "videojuego", "game") else None if w == "anime"
                    else "movie" if w.startswith(("peli", "pel", "movie")) else "tv")
            texto = m.group(2)
        titulo, anio = separar_anio(texto)
        res = buscar(titulo, anio, tipo)
        if res:
            exactos = [r for r in res if _norm(r["titulo"]) == _norm(titulo) or _norm(r["titulo_original"]) == _norm(titulo)]
            elegido = (exactos or res)[0] if anio or tipo == "game" else max(exactos or res[:3], key=lambda r: r["popularidad"])
            tmdb_id, tipo = elegido["id"], elegido["tipo"]
        else:
            p = {"key": uuid.uuid4().hex[:8], "id": None, "tipo": tipo or "movie", "titulo": titulo, "titulo_original": titulo,
                 "anio": anio or "", "visto": visto, "fecha": time.strftime("%Y-%m-%d")}
            pelis.append(p)
            guardar(pelis)
            return p, True
    tipo = tipo or "movie"
    key = _clave_de(int(tmdb_id), tipo)
    for p in pelis:
        if p["key"] == key:
            return p, False
    f = ficha(int(tmdb_id), tipo)
    p = {"key": key, "id": int(tmdb_id), "tipo": tipo, "titulo": f["titulo"], "titulo_original": f["titulo_original"],
         "anio": f["anio"], "visto": visto, "fecha": time.strftime("%Y-%m-%d")}
    pelis.append(p)
    guardar(pelis)
    return p, True


def cambiar(key, _md=True, **cambios):
    pelis = leer()
    md_id = None
    for p in pelis:
        if p["key"] == key:
            p.update(cambios)
            if cambios.get("visto"):
                p["visto_fecha"] = time.strftime("%Y-%m-%d")
            md_id = p.get("md_id")
    guardar(pelis)
    if _md and md_id and "visto" in cambios:
        try:
            marcar_md(md_id, bool(cambios["visto"]))
        except Exception as e:
            print("Aviso: no he podido actualizar la lista de Hermes:", e, flush=True)


def quitar(key):
    guardar([p for p in leer() if p["key"] != key])


# ---------- fichas de TMDB (con caché) ----------
def ficha(tmdb_id, tipo="movie", forzar=False):
    tv = tipo == "tv"
    os.makedirs(CACHE, exist_ok=True)
    ruta = os.path.join(CACHE, f"{tipo}-{tmdb_id}.json")
    try:
        with open(ruta, encoding="utf-8") as f:
            c = json.load(f)
        if not forzar and "categoria" in c and time.time() - c.get("_t", 0) < FRESCO:
            return c
    except (FileNotFoundError, json.JSONDecodeError):
        c = None
    try:
        if tipo == "game":
            c = _ficha_juego(tmdb_id)
            with open(ruta, "w", encoding="utf-8") as f:
                json.dump(c, f, ensure_ascii=False)
            return c
        d = tmdb(f"/{tipo}/{tmdb_id}", append_to_response="credits,watch/providers")
    except Exception:
        if c:
            return c  # sin conexión: usamos la ficha guardada
        raise
    wp = (d.get("watch/providers") or {}).get("results", {}).get(PAIS, {})
    plat = lambda k: [{"nombre": x["provider_name"], "logo": f"/img/w92{x['logo_path']}" if x.get("logo_path") else None}
                      for x in sorted(wp.get(k, []), key=lambda x: x.get("display_priority", 99))]
    crew = (d.get("credits") or {}).get("crew", [])
    if tv:
        quien = ", ".join(x["name"] for x in d.get("created_by", []))
        dur = (d.get("episode_run_time") or [None])[0]
        temporadas = d.get("number_of_seasons")
    else:
        quien = ", ".join(x["name"] for x in crew if x.get("job") == "Director")
        dur, temporadas = d.get("runtime"), None
    japones = d.get("original_language") == "ja" or "JP" in (d.get("origin_country") or []) or any(
        x.get("iso_3166_1") == "JP" for x in d.get("production_countries", []))
    anime = japones and any(g.get("id") == 16 for g in d.get("genres", []))
    c = {
        "_t": time.time(),
        "id": d["id"],
        "tipo": tipo,
        "categoria": "anime" if anime else "serie" if tv else "pelicula",
        "titulo": (d.get("name") if tv else d.get("title")) or d.get("original_name") or d.get("original_title"),
        "titulo_original": d.get("original_name") if tv else d.get("original_title"),
        "anio": ((d.get("first_air_date") if tv else d.get("release_date")) or "")[:4],
        "poster": f"/img/w342{d['poster_path']}" if d.get("poster_path") else None,
        "sinopsis": d.get("overview") or "",
        "duracion": dur or None,
        "temporadas": temporadas,
        "generos": [g["name"] for g in d.get("genres", [])][:3],
        "director": quien[:60],
        "nota": round(d.get("vote_average") or 0, 1),
        "lema": d.get("tagline") or "",
        "plataformas": {"suscripcion": plat("flatrate") + plat("free") + plat("ads"), "alquiler": plat("rent"), "compra": plat("buy")},
        "enlace": wp.get("link") or f"https://www.themoviedb.org/{tipo}/{d['id']}/watch?locale={PAIS}",
        "tmdb": f"https://www.themoviedb.org/{tipo}/{d['id']}",
    }
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(c, f, ensure_ascii=False)
    return c


def _ficha_juego(app_id):
    d = steam("/api/appdetails", appids=app_id).get(str(app_id), {})
    if not d.get("success"):
        raise RuntimeError("Steam no tiene ese juego")
    d = d["data"]
    precio = "Gratis" if d.get("is_free") else (d.get("price_overview") or {}).get("final_formatted", "")
    so = [n for k, n in (("windows", "PC"), ("mac", "Mac"), ("linux", "Linux")) if (d.get("platforms") or {}).get(k)]
    anio = re.search(r"(19|20)\d\d", (d.get("release_date") or {}).get("date", ""))
    sinopsis = re.sub(r"<[^>]+>", "", d.get("short_description") or "")
    return {
        "_t": time.time(), "id": app_id, "tipo": "game", "categoria": "juego",
        "titulo": d.get("name"), "titulo_original": d.get("name"), "anio": anio.group(0) if anio else "",
        "poster": f"/img/steam/{app_id}.jpg",
        "sinopsis": sinopsis.replace("&quot;", '"').replace("&amp;", "&"),
        "duracion": None, "temporadas": None,
        "generos": [g["description"] for g in d.get("genres", [])][:3],
        "director": ", ".join(d.get("developers", []))[:60],
        "nota": round(((d.get("metacritic") or {}).get("score") or 0) / 10, 1),
        "lema": "", "sistemas": so,
        "plataformas": {"suscripcion": [], "alquiler": [],
                        "compra": [{"nombre": "Steam" + (f" · {precio}" if precio else ""), "logo": None}]},
        "precio": precio,
        "enlace": f"https://store.steampowered.com/app/{app_id}/",
        "tmdb": None,
    }


def estanteria():
    try:
        sincronizar_md()
    except Exception as e:
        print("Aviso: no he podido leer la lista de Hermes:", e, flush=True)
    out = []
    for p in leer():
        item = dict(p)
        if p.get("id"):
            try:
                item.update({k: v for k, v in ficha(p["id"], p.get("tipo", "movie")).items() if k not in ("_t", "titulo", "titulo_original", "anio")})
            except Exception:
                pass
        item.setdefault("categoria", {"tv": "serie", "game": "juego"}.get(p.get("tipo"), "pelicula"))
        out.append(item)
    return out


def imagen(tam, nombre):
    """Descarga una vez cada portada o logo y luego la sirve desde el Redmi."""
    if tam == "steam":
        m = re.fullmatch(r"(\d+)\.jpg", nombre)
        if not m:
            return None
        os.makedirs(os.path.join(IMG, "steam"), exist_ok=True)
        ruta = os.path.join(IMG, "steam", nombre)
        if not os.path.exists(ruta):
            for plantilla in STEAM_IMG:
                try:
                    req = urllib.request.Request(plantilla.format(id=m.group(1)), headers={"User-Agent": "Mozilla/5.0"})
                    with urllib.request.urlopen(req, timeout=20) as r:
                        datos = r.read()
                    break
                except Exception:
                    datos = None
            if not datos:
                return None
            with open(ruta + ".tmp", "wb") as f:
                f.write(datos)
            os.replace(ruta + ".tmp", ruta)
        return ruta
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


# ---------- unión con la lista en Markdown que lleva Hermes ----------
MD_NOMBRE = re.compile(r"^pel[ií]culas.*series.*\.md$", re.I)
ESTADO_MD = os.path.join(DIR, "importadas.json")
_SALTAR = {"cache", "img", "node_modules", ".git", "__pycache__", "venv", ".venv", ".cache", ".npm", "proc", "sys"}


def ruta_md():
    """Busca el archivo de Hermes (Peliculas-y-series-por-ver.md o parecido). Se puede fijar con LISTA_MD= en .env."""
    fijada = os.environ.get("LISTA_MD")
    try:
        for line in open(os.path.join(DIR, ".env"), encoding="utf-8"):
            if line.startswith("LISTA_MD="):
                fijada = line.split("=", 1)[1].strip()
    except FileNotFoundError:
        pass
    if fijada:
        return fijada if os.path.exists(fijada) else None
    estado = _estado()
    if estado.get("ruta") and os.path.exists(estado["ruta"]):
        return estado["ruta"]
    directa = os.path.join(os.path.dirname(DIR), "Peliculas-y-series-por-ver.md")
    if os.path.exists(directa):
        estado["ruta"] = directa
        _guardar_estado(estado)
        return directa
    raiz = os.path.dirname(DIR)  # /root
    hallados = []
    for base, dirs, files in os.walk(raiz):
        dirs[:] = [d for d in dirs if d not in _SALTAR and base.count(os.sep) - raiz.count(os.sep) < 6]
        hallados += [os.path.join(base, f) for f in files if MD_NOMBRE.search(f)]
    if not hallados:
        return None
    ruta = max(hallados, key=os.path.getmtime)
    estado["ruta"] = ruta
    _guardar_estado(estado)
    return ruta


def _estado():
    try:
        with open(ESTADO_MD, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def _guardar_estado(e):
    with open(ESTADO_MD + ".tmp", "w", encoding="utf-8") as f:
        json.dump(e, f, ensure_ascii=False, indent=1)
    os.replace(ESTADO_MD + ".tmp", ESTADO_MD)


BLOQUE = re.compile(r"^\s*(?:[#>*\-]+\s*)?\**\s*([MSAJ])-(\d+)\s*\**\s*[—–-]+\s*(.+?)\s*\**\s*$")


def _visto_de(estado):
    e = _norm(estado)
    return bool(re.search(r"\bvist[ao]s?\b|\bya la vi\b|\bterminad|\bacabad", e)) and "por ver" not in e and "no vist" not in e


def leer_md(texto):
    """Lee el archivo de Hermes. Formato de fichas:
         M-0006 — El profesional (Léon) / Léon: The Professional
         Tipo: Película · Año: 1994 · ...
         Estado: Por ver
       Si no hay fichas, entiende también listas sencillas (-, *, 1., [ ] / [x])."""
    lineas = texto.splitlines()
    if any(BLOQUE.match(l) for l in lineas):
        out, cur = [], None
        for l in lineas:
            m = BLOQUE.match(l)
            if m:
                letra, num, resto = m.groups()
                limpio = re.sub(r"\[\d+\]", "", re.sub(r"[*_`]+", "", resto)).strip()
                alt = []
                m2 = re.match(r"(.+?)\s*\(([^()]+)\)\s*$", limpio)       # «Título (Original / Otro)»
                if m2:
                    es, alt = m2.group(1), [x.strip() for x in m2.group(2).split("/")]
                else:
                    es, _, o = limpio.partition(" / ")                 # «Título / Original»
                    alt = [x.strip() for x in o.split("/")] if o else []
                latinos = [x for x in alt if x and re.search(r"[A-Za-zÀ-ÿ]", x) and not re.search(r"[\u3040-\u30ff\u4e00-\u9fff]", x)]
                cur = {"md_id": f"{letra}-{num}", "tipo": {"S": "tv", "J": "game", "A": None}.get(letra, "movie"),
                       "titulo": es.strip(), "original": latinos[0] if latinos else "", "otros": latinos[1:],
                       "anio": None, "visto": False}
                out.append(cur)
                continue
            if not cur:
                continue
            limpia = re.sub(r"[*_`]+", "", l).strip(" -")
            for parte in re.split(r"\s+·\s+", limpia):
                k, _, v = parte.partition(":")
                k, v = _norm(k), v.strip()
                if k == "tipo" and v:
                    nv = _norm(v)
                    cur["tipo"] = ("game" if "juego" in nv or "game" in nv else "tv" if "serie" in nv
                                   else None if "anime" in nv else "movie")
                elif k in ("ano", "anio", "year") and re.search(r"(19|20)\d\d", v):
                    cur["anio"] = int(re.search(r"(19|20)\d\d", v).group(0))
                elif k == "estado":
                    cur["visto"] = _visto_de(v)
        for e in out:
            y = f" {e['anio']}" if e["anio"] else ""
            nombres = [e["original"], *e.get("otros", []), e["titulo"], re.sub(r"\s*\([^)]*\)", "", e["titulo"])]
            vistos_n, cands = set(), []
            for n in nombres:
                if n and _norm(n) not in vistos_n:
                    vistos_n.add(_norm(n)); cands.append(n + y)
            e["candidatos"] = cands
            e["texto"], e["alternativo"] = cands[0], (cands[1] if len(cands) > 1 else None)
        return out
    # --- listas sencillas ---
    tipo, out = None, []
    for raw in lineas:
        line = raw.strip()
        h = re.match(r"#{1,6}\s*(.+)", line)
        if h:
            t = _norm(h.group(1))
            tipo = "tv" if "serie" in t else "movie" if re.search(r"\bpel|film|cine|movie", t) else tipo
            continue
        m = re.match(r"(?:[-*+]|\d+[.)])\s+(.*)", line)
        if not m:
            continue
        item, visto = m.group(1), False
        c = re.match(r"\[([ xX✓✔])\]\s*(.*)", item)
        if c:
            visto, item = c.group(1).strip() != "", c.group(2)
        if re.search(r"~~.+~~|✅|✔|\(vist[ao]\)", item, re.I):
            visto = True
        item = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", item)
        item = re.sub(r"[*_~`]+", "", item)
        item = re.split(r"\s+[—–-]\s+|\s*→", item)[0]
        anio = re.search(r"\((19|20)\d\d\)", item)
        item = re.sub(r"\s*\([^)]*\)", "", item).strip(" .,:;-")
        if anio:
            item += " " + anio.group(0)[1:-1]
        if 1 < len(item) < 120:
            out.append({"md_id": "L:" + _norm(item), "texto": item, "alternativo": None, "tipo": tipo, "visto": visto})
    return out


def sincronizar_md():
    """La lista de Hermes manda: lo nuevo aparece en la estantería y los cambios de «Estado» se copian."""
    ruta = ruta_md()
    if not ruta:
        return 0
    estado = _estado()
    LECTOR = 2
    if estado.get("lector") != LECTOR:
        # El lector del archivo ha mejorado: se vuelven a emparejar todas las fichas (las portadas siguen en caché)
        guardar([p for p in leer() if not p.get("md_id")])
        estado = {"ruta": estado.get("ruta"), "lector": LECTOR}
        _guardar_estado(estado)
    mtime = os.path.getmtime(ruta)
    if estado.get("mtime") == mtime and estado.get("ruta") == ruta:
        return 0
    ids = estado.get("ids", {})        # md_id -> key de la estantería
    vistos = estado.get("vistos", {})  # md_id -> último estado leído del archivo
    nuevas, completo = 0, True
    for e in leer_md(open(ruta, encoding="utf-8", errors="ignore").read()):
        mid = e["md_id"]
        if mid in ids:
            if vistos.get(mid) != e["visto"]:
                cambiar(ids[mid], _md=False, visto=e["visto"])
                vistos[mid] = e["visto"]
            continue
        try:
            for i, c in enumerate(e.get("candidatos") or [e["texto"]]):
                p, nueva = anadir(c, tipo=e["tipo"], visto=e["visto"])
                if p.get("id") or i == len(e.get("candidatos") or [1]) - 1:
                    break
                quitar(p["key"])
        except Exception:
            completo = False
            break  # sin conexión: se reintenta la próxima vez
        if not p.get("id"):
            cambiar(p["key"], _md=False, titulo=e.get("titulo") or p["titulo"])
        cambiar(p["key"], _md=False, md_id=mid)
        ids[mid], vistos[mid] = p["key"], e["visto"]
        nuevas += int(nueva)
    if completo:
        estado["mtime"] = mtime
    estado.update({"ruta": ruta, "ids": ids, "vistos": vistos})
    _guardar_estado(estado)
    return nuevas


def _escribir_md(nuevo_texto, ruta):
    with open(ruta + ".tmp", "w", encoding="utf-8") as f:
        f.write(nuevo_texto)
    os.replace(ruta + ".tmp", ruta)
    e = _estado()
    e["mtime"] = os.path.getmtime(ruta)
    _guardar_estado(e)


def marcar_md(md_id, visto):
    """Al marcar vista/pendiente en la app, también cambia «Estado:» en el archivo de Hermes."""
    ruta = ruta_md()
    if not ruta or not md_id or md_id.startswith("L:"):
        return
    lineas = open(ruta, encoding="utf-8", errors="ignore").read().split("\n")
    dentro = False
    for i, l in enumerate(lineas):
        m = BLOQUE.match(l)
        if m:
            dentro = f"{m.group(1)}-{m.group(2)}" == md_id
            continue
        if dentro and re.match(r"\s*[-*]*\s*\**estado\**\s*:", l, re.I):
            pref = re.match(r"(\s*[-*]*\s*\**estado\**\s*:\s*)", l, re.I).group(1)
            lineas[i] = pref + ("Visto" if visto else "Por ver")
            _escribir_md("\n".join(lineas), ruta)
            e = _estado()
            e.setdefault("vistos", {})[md_id] = visto
            _guardar_estado(e)
            return


def anadir_md(p):
    """Lo que añades desde la app también se apunta en el archivo de Hermes, con su mismo formato."""
    ruta = ruta_md()
    if not ruta:
        return
    texto = open(ruta, encoding="utf-8", errors="ignore").read()
    if not any(BLOQUE.match(l) for l in texto.splitlines()):
        return
    letra = {"tv": "S", "game": "J"}.get(p.get("tipo"), "M")
    nums = [int(m.group(2)) for l in texto.splitlines() for m in [BLOQUE.match(l)] if m and m.group(1) == letra]
    mid = f"{letra}-{(max(nums) + 1 if nums else 1):04d}"
    f = ficha(p["id"], p.get("tipo", "movie")) if p.get("id") else {}
    cab = p["titulo"] + (f" / {p['titulo_original']}" if p.get("titulo_original") and p["titulo_original"] != p["titulo"] else "")
    bloque = [f"{mid} — {cab}",
              f"Tipo: {({'S': 'Serie', 'J': 'Juego'}).get(letra, 'Película')}" + (" · Anime" if f.get("categoria") == "anime" else "") + (f" · Año: {p['anio']}" if p.get("anio") else ""),
              *([f"Géneros: {', '.join(f['generos'])}"] if f.get("generos") else []),
              *([f"{({'S': 'Creación', 'J': 'Estudio'}).get(letra, 'Dirección')}: {f['director']}"] if f.get("director") else []),
              "Estado: " + ("Visto" if p.get("visto") else "Por ver"),
              "Añadida desde: Videoclub"]
    _escribir_md(texto.rstrip("\n") + "\n\n" + "\n".join(bloque) + "\n", ruta)
    e = _estado()
    e.setdefault("ids", {})[mid] = p["key"]
    e.setdefault("vistos", {})[mid] = bool(p.get("visto"))
    _guardar_estado(e)
    cambiar(p["key"], _md=False, md_id=mid)
