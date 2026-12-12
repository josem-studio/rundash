#!/data/data/com.termux/files/usr/bin/bash
# Videoclub · instala o actualiza la app en Debian y la deja funcionando (también al reiniciar el móvil).
B=https://raw.githubusercontent.com/josem-studio/rundash/main/videoclub
echo "Descargando el videoclub..."
proot-distro login debian --isolated -- bash -c "set -e; mkdir -p /root/videoclub/web; for f in vc.py peli.py server.py web/index.html web/manifest.json web/icono-192.png web/icono-512.png; do curl -fsSL $B/\$f -o /root/videoclub/\$f; done; chmod +x /root/videoclub/peli.py; test -f /root/videoclub/.env || echo 'AVISO: falta la clave de TMDB en /root/videoclub/.env'" || { echo "ERROR descargando"; exit 1; }

ARRANQUE="proot-distro login debian --isolated -- bash -c 'cd /root/videoclub && exec python3 server.py'"
tmux kill-session -t videoclub 2>/dev/null
# por si quedó un servidor viejo ocupando el puerto 8090
proot-distro login debian --isolated -- bash -c "command -v pkill >/dev/null || apt-get install -y procps >/dev/null 2>&1; pkill -f 'python3 server.py' || true"
sleep 1
tmux new-session -d -s videoclub "$ARRANQUE"

mkdir -p ~/.termux/boot
cat > ~/.termux/boot/videoclub.sh <<BOOT
#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock
sleep 20
tmux new-session -d -s videoclub "$ARRANQUE"
BOOT
chmod +x ~/.termux/boot/videoclub.sh

for i in 1 2 3 4 5 6 7 8 9 10; do
  sleep 2
  if curl -fs http://127.0.0.1:8090/ >/dev/null; then
    echo "OK · Videoclub abierto en http://192.168.0.61:8090"; exit 0
  fi
done
echo "No arranca. Mira el error con: tmux attach -t videoclub"
