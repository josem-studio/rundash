#!/data/data/com.termux/files/usr/bin/bash
# Instala el reloj de NextRun en Termux (se ejecuta en Termux, no en Debian).
B=https://raw.githubusercontent.com/josem-studio/rundash/main/scripts/nextrun
command -v tmux >/dev/null || pkg install -y tmux
curl -fsSL "$B/redmi-reloj.sh" -o ~/nextrun-reloj.sh && chmod +x ~/nextrun-reloj.sh || { echo "ERROR descargando"; exit 1; }

if [ ! -s ~/.nextrun_token ]; then
  read -rsp "Pega el token de GitHub y pulsa Enter: " T; echo
  printf "%s" "$T" > ~/.nextrun_token; chmod 600 ~/.nextrun_token; unset T
fi

# Prueba: lanza ahora una actualización de la web
code=$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "Authorization: Bearer $(cat ~/.nextrun_token)" \
  -H "Accept: application/vnd.github+json" \
  https://api.github.com/repos/josem-studio/rundash/actions/workflows/nextrun-pages.yml/dispatches -d '{"ref":"main"}')
if [ "$code" != "204" ]; then
  echo "GitHub ha rechazado el token (HTTP $code). Revisa que tenga permiso «Actions: Read and write» sobre rundash."
  rm -f ~/.nextrun_token; exit 1
fi

tmux kill-session -t reloj 2>/dev/null
tmux new-session -d -s reloj "bash ~/nextrun-reloj.sh"
mkdir -p ~/.termux/boot
cat > ~/.termux/boot/reloj.sh <<'BOOT'
#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock
sleep 15
tmux new-session -d -s reloj "bash ~/nextrun-reloj.sh"
BOOT
chmod +x ~/.termux/boot/reloj.sh
echo "OK · Reloj de NextRun en marcha (hora del móvil: $(TZ=Europe/Madrid date +%H:%M))"
