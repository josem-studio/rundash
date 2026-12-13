#!/bin/bash
# Copia de seguridad diaria de lo que no se puede recuperar (se ejecuta dentro de Debian). Guarda 7 días.
set -u
F=$(date +%Y%m%d-%H%M)
mkdir -p /root/copias && chmod 700 /root/copias
cd /root && tar czf /root/copias/hermes-$F.tar.gz \
  .hermes/memories .hermes/SOUL.md .hermes/config.yaml .hermes/.env .hermes/auth.json .hermes/state.db .hermes/sessions \
  .hermes/skills .hermes/cron Peliculas-y-series-por-ver.md \
  videoclub/pelis.json videoclub/importadas.json videoclub/.env rundash/site/movies.json \
  --exclude=".hermes/skills/.hub" 2>/dev/null
chmod 600 /root/copias/hermes-$F.tar.gz
ls -1t /root/copias/hermes-*.tar.gz | tail -n +8 | xargs -r rm -f
echo "copia $(du -h /root/copias/hermes-$F.tar.gz | cut -f1)"
