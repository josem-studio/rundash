#!/data/data/com.termux/files/usr/bin/bash
# Copia de seguridad + revisión de Hermes, sin mostrar claves. Se ejecuta en Termux.
B=https://raw.githubusercontent.com/josem-studio/rundash/main/hermes
proot-distro login debian --isolated -- bash -c '
set -u
F=$(date +%Y%m%d-%H%M)
mkdir -p /root/copias && chmod 700 /root/copias
echo "== 1. Copia de seguridad =="
# Solo lo que no se puede recuperar: memoria, config, habilidades, conversaciones, listas.
tar czf /root/copias/hermes-$F.tar.gz -C /root \
  .hermes/memories .hermes/SOUL.md .hermes/config.yaml .hermes/.env .hermes/auth.json .hermes/state.db .hermes/sessions \
  .hermes/skills/personal .hermes/cron Peliculas-y-series-por-ver.md \
  videoclub/pelis.json videoclub/importadas.json videoclub/.env rundash/site/movies.json 2>/dev/null
chmod 600 /root/copias/hermes-$F.tar.gz
ls -lh /root/copias/hermes-$F.tar.gz | awk "{print \"   \" \$5, \$9}"
ls -1t /root/copias/hermes-*.tar.gz | tail -n +4 | xargs -r rm -f   # guarda las 3 últimas
echo "   Lo que más ocupa en ~/.hermes:"; du -sh /root/.hermes/* /root/.hermes/.[a-z]* 2>/dev/null | sort -h | tail -6 | sed "s#/root/##; s#^#      #"

echo "== 2. Lo que tienes guardado =="
H=/root/.hermes
for f in $H/memories/MEMORY.md $H/memories/USER.md $H/SOUL.md /root/Peliculas-y-series-por-ver.md; do
  [ -f "$f" ] && printf "   %-45s %6s caracteres\n" "${f#/root/}" "$(wc -m < "$f")" || echo "   ${f#/root/}: no existe"
done
[ -f /root/Peliculas-y-series-por-ver.md ] && { echo "   Fichas en la lista: $(grep -oE "\b[MSAJ]-[0-9]{3,4}\b" /root/Peliculas-y-series-por-ver.md | sort -u | wc -l)"; echo "   Primeras líneas con ficha:"; grep -nE "\b[MSAJ]-[0-9]{3,4}\b" /root/Peliculas-y-series-por-ver.md | head -4 | cut -c1-100 | sed "s#^#      #"; }
[ -f /root/videoclub/pelis.json ] && echo "   Estantería videoclub: $(python3 -c "import json;print(len(json.load(open(\"/root/videoclub/pelis.json\"))))") títulos"
echo "   Sesiones de chat: $(ls -1 $H/sessions 2>/dev/null | wc -l) · base de datos: $(du -h $H/state.db 2>/dev/null | cut -f1)"
echo "   Habilidades propias (no vienen de serie):"
find $H/hermes-agent/skills $H/hermes-agent/optional-skills -name SKILL.md 2>/dev/null | xargs -r -n1 dirname | xargs -r -n1 basename | sort -u > /tmp/serie.txt
find $H/skills -name SKILL.md 2>/dev/null | while read f; do d=$(dirname "$f"); grep -qx "$(basename "$d")" /tmp/serie.txt || echo "      ${d#$H/skills/}"; done | sort | head -40
echo "   Total de habilidades: $(find $H/skills -name SKILL.md 2>/dev/null | wc -l)"
echo "   Otros archivos tuyos en /root:"; find /root -maxdepth 2 \( -name "*.md" -o -name "*.json" -o -name "*.py" -o -name "*.sh" \) -not -path "*/.hermes/*" -not -path "*/node_modules/*" -not -path "/root/rundash/*" -not -path "/root/videoclub/*" 2>/dev/null | sed "s#^#      #" | head -30

echo "== 3. Seguridad =="
grep -qE "^TELEGRAM_ALLOWED_USERS=944240342\s*$" $H/.env && echo "   ✓ Telegram solo acepta a Jose" || echo "   ✗ REVISAR: TELEGRAM_ALLOWED_USERS no es solo 944240342"
grep -qE "^(GATEWAY_ALLOW_ALL_USERS|TELEGRAM_ALLOW_ALL_USERS)=true" $H/.env && echo "   ✗ PELIGRO: hay un permiso para todos los usuarios" || echo "   ✓ No hay acceso abierto a todos"
chmod 600 $H/.env $H/auth.json 2>/dev/null; echo "   ✓ Permisos de .env y auth.json: solo root"
grep -A3 -E "^approvals:" $H/config.yaml 2>/dev/null | sed "s#^#   #" || echo "   approvals: valor por defecto"
grep -E "redact_secrets" $H/config.yaml 2>/dev/null | sed "s#^#   #"
if ! grep -q "NEXTRUN-SEGURIDAD" $H/SOUL.md 2>/dev/null; then
  cp -a $H/SOUL.md $H/SOUL.md.antes-seguridad 2>/dev/null
  curl -fsSL '"$B"'/seguridad.md >> $H/SOUL.md && echo "   ✓ Reglas de seguridad añadidas a SOUL.md (copia en SOUL.md.antes-seguridad)"
else echo "   ✓ Reglas de seguridad ya presentes"; fi

echo "== 4. Versión =="
cd $H/hermes-agent 2>/dev/null && echo "   Instalada: $(git describe --tags 2>/dev/null || git rev-parse --short HEAD)" 
'
echo "== Fin =="
