#!/usr/bin/env python3
"""Videoclub · servidor del Redmi. Abre http://192.168.0.61:8090 desde cualquier aparato de casa."""
import json, os, sys, urllib.parse
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import vc

PUERTO = int(os.environ.get("PUERTO", "8090"))


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=os.path.join(vc.DIR, "web"), **k)

    def log_message(self, *a):
        pass

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        try:
            if u.path == "/api/pelis":
                return self._json(vc.estanteria())
            if u.path == "/api/buscar":
                q = urllib.parse.parse_qs(u.query).get("q", [""])[0].strip()
                t, anio = vc.separar_anio(q)
                tipo = urllib.parse.parse_qs(u.query).get("tipo", [""])[0] or None
                return self._json(vc.buscar(t, anio, tipo if tipo in ("movie", "tv", "game") else None) if t else [])
            if u.path.startswith("/img/"):
                _, _, tam, nombre = u.path.split("/", 3)
                ruta = vc.imagen(tam, nombre)
                if not ruta:
                    return self.send_error(404)
                datos = open(ruta, "rb").read()
                self.send_response(200)
                self.send_header("Content-Type", "image/png" if nombre.endswith(".png") else "image/jpeg")
                self.send_header("Cache-Control", "public, max-age=31536000, immutable")
                self.send_header("Content-Length", str(len(datos)))
                self.end_headers()
                return self.wfile.write(datos)
        except Exception as e:
            return self._json({"error": str(e)}, 502)
        if u.path == "/":
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        try:
            b = self._body()
            if u.path == "/api/anadir":
                p, nueva = vc.anadir(texto=b.get("texto"), tmdb_id=b.get("id"), tipo=b.get("tipo"))
                if nueva:
                    try:
                        vc.anadir_md(p)
                    except Exception as e:
                        print("Aviso: no he podido apuntarla en la lista de Hermes:", e, flush=True)
                return self._json({"peli": p, "nueva": nueva})
            if u.path == "/api/visto":
                vc.cambiar(b["key"], visto=bool(b.get("visto")))
                return self._json({"ok": True})
            if u.path == "/api/quitar":
                vc.quitar(b["key"])
                return self._json({"ok": True})
        except Exception as e:
            return self._json({"error": str(e)}, 502)
        self.send_error(404)


if __name__ == "__main__":
    print(f"Videoclub abierto en el puerto {PUERTO}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PUERTO), H).serve_forever()
