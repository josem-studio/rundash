#!/data/data/com.termux/files/usr/bin/bash
# Instala en Hermes las habilidades elegidas para Jose. Se ejecuta en Termux.
B=https://raw.githubusercontent.com/josem-studio/rundash/main/hermes/skills
proot-distro login debian --isolated -- bash -lc "
set -u
echo '== Habilidades propias =='
for s in videoclub nextrun reel-a-peli; do
  mkdir -p /root/.hermes/skills/personal/\$s
  curl -fsSL $B/\$s/SKILL.md -o /root/.hermes/skills/personal/\$s/SKILL.md && echo \"   ✓ \$s\" || echo \"   ✗ \$s\"
done
mkdir -p /root/.hermes/skills/personal/reel-a-peli/scripts
curl -fsSL $B/reel-a-peli/scripts/reel.py -o /root/.hermes/skills/personal/reel-a-peli/scripts/reel.py

echo '== Copia de seguridad diaria (4:10) =='
mkdir -p /root/copias && chmod 700 /root/copias
curl -fsSL https://raw.githubusercontent.com/josem-studio/rundash/main/hermes/hacer-copia.sh -o /root/copias/hacer-copia.sh && chmod 700 /root/copias/hacer-copia.sh && echo '   ✓ preparada' 

echo '== Herramienta para leer reels (yt-dlp) =='
if ! command -v yt-dlp >/dev/null; then
  command -v pip3 >/dev/null || apt-get install -y python3-pip >/dev/null 2>&1
  pip3 install -q --break-system-packages -U yt-dlp >/dev/null 2>&1
fi
command -v yt-dlp >/dev/null && echo \"   ✓ yt-dlp \$(yt-dlp --version)\" || echo '   ✗ yt-dlp no se pudo instalar (reel.py funciona igual sin él)'

echo '== Habilidades oficiales opcionales =='
for s in research/rss-feeds devops/watchers social-media/reddit-reading health/fitness-nutrition software-development/hermes-agent-skill-authoring; do
  hermes skills install official/\$s --yes >/tmp/skill.log 2>&1 && echo \"   ✓ \$s\" || { echo \"   ✗ \$s:\"; tail -3 /tmp/skill.log | sed 's/^/      /'; }
done

echo '== Habilidades oficiales que ya trae (comprobación) =='
for s in product-price-monitor youtube-content blocked-page-recovery maps weekly-review-planning grounded-citations pdf; do
  find /root/.hermes/skills -path \"*/\$s/SKILL.md\" | grep -q . && echo \"   ✓ \$s\" || echo \"   ✗ \$s (falta: se recupera al actualizar Hermes)\"
done
" && echo "OK · Habilidades listas"
