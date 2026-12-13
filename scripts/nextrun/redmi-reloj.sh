#!/data/data/com.termux/files/usr/bin/bash
# NextRun · reloj del Redmi. GitHub no es puntual con sus horarios, así que el Redmi (siempre encendido) los lanza:
#   cada hora (6:05–23:05) → actualiza la web con Strava (y avisa por Telegram si hay actividad nueva)
#   7:25 → recordatorio de la mañana · 22:25 → balance del día · 4:10 → copia de seguridad de Hermes y del videoclub
REPO=josem-studio/rundash
TOKEN=$(cat ~/.nextrun_token 2>/dev/null)
LOG=~/nextrun-reloj.log
[ -z "$TOKEN" ] && { echo "Falta ~/.nextrun_token"; exit 1; }

lanzar() { # $1 = workflow, $2 = json de inputs (opcional)
  local cuerpo='{"ref":"main"}'
  [ -n "$2" ] && cuerpo="{\"ref\":\"main\",\"inputs\":$2}"
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
    -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" \
    "https://api.github.com/repos/$REPO/actions/workflows/$1/dispatches" -d "$cuerpo")
  echo "$(date '+%F %H:%M') $1 $2 → HTTP $code" >> "$LOG"
  tail -n 300 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
}

hecho=""
while true; do
  ahora=$(TZ=Europe/Madrid date +%H:%M); h=${ahora%:*}; m=${ahora#*:}; dia=$(TZ=Europe/Madrid date +%F)
  clave="$dia $ahora"
  if [ "$clave" != "$hecho" ]; then
    case "$ahora" in
      07:25) lanzar nextrun-telegram.yml '{"mode":"manana"}' ;;
      22:25) lanzar nextrun-telegram.yml '{"mode":"noche"}' ;;
      04:10) [ -f "$PREFIX/var/lib/proot-distro/installed-rootfs/debian/root/copias/hacer-copia.sh" ] && \
               echo "$(date '+%F %H:%M') $(proot-distro login debian --isolated -- bash /root/copias/hacer-copia.sh 2>&1 | tail -1)" >> "$LOG" ;;
    esac
    if [ "$m" = "05" ] && [ "$((10#$h))" -ge 6 ]; then lanzar nextrun-pages.yml; fi
    hecho="$clave"
  fi
  sleep 20
done
