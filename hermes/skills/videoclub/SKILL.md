---
name: videoclub
description: Lista de películas, series, anime y videojuegos que Jose quiere ver o jugar. Úsala SIEMPRE que pida guardar, apuntar, quitar, marcar como vista o consultar una peli, serie, anime o juego, o pregunte dónde verla.
version: 1.0.0
metadata:
  hermes:
    tags: [peliculas, series, anime, juegos, videoclub, lista]
    category: personal
---

# Videoclub de Jose

Jose tiene una estantería de videoclub en el Redmi: http://192.168.0.61:8090 (en el propio móvil: http://127.0.0.1:8090).
La lista principal es el archivo `/root/Peliculas-y-series-por-ver.md` (fichas M-0001 películas, S-0001 series, J-0001 juegos).
La estantería y ese archivo se sincronizan solos.

## Cómo gestionar la lista

Usa SIEMPRE este comando en la terminal (no edites el .md a mano y no uses `/root/rundash/site/movies.json`, que está obsoleto):

| Jose pide | Comando |
|---|---|
| Guardar una película | `python3 /root/videoclub/peli.py add "Título año"` (el año es opcional pero ayuda) |
| Guardar una serie o anime | `python3 /root/videoclub/peli.py add "serie: Título"` |
| Guardar un videojuego | `python3 /root/videoclub/peli.py add "juego: Título"` |
| Ver lo pendiente | `python3 /root/videoclub/peli.py list` |
| Ver todo (también lo visto) | `python3 /root/videoclub/peli.py list todas` |
| Marcar como vista/jugado | `python3 /root/videoclub/peli.py visto "Título"` |
| Devolver a pendientes | `python3 /root/videoclub/peli.py pendiente "Título"` |
| Quitar de la lista | `python3 /root/videoclub/peli.py quitar "Título"` |
| Dónde verla | `python3 /root/videoclub/peli.py donde "Título"` |

## Reglas

1. Responde a Jose con lo que diga el comando (título encontrado, año y dónde verla en España). No inventes plataformas.
2. Si el comando dice que no la encuentra o que hay varias, pregúntale el año o el título original y vuelve a intentarlo.
3. Si pide varias de golpe, ejecuta `add` una vez por título.
4. Si el comando falla con un error de conexión, dile que el Redmi no ha podido consultar TMDB y que lo reintente en un rato.
