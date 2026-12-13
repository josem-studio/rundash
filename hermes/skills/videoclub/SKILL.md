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

**Para AÑADIR** una película, serie, anime o juego sigue la habilidad **personal-movie-catalog** (es la que creaste con Jose):
ficha completa en `/root/Peliculas-y-series-por-ver.md` con el formato de `references/catalog-format.md` y el índice de géneros al día.
Usa `M-` para películas, `S-` para series y anime, y `J-` para videojuegos, con el siguiente número libre (M-0011, S-0001…).
La estantería del videoclub recoge la ficha sola en cuanto se abre; no hace falta nada más.

**Para todo lo demás** usa este comando (actualiza a la vez el archivo y la estantería):

| Jose pide | Comando |
|---|---|
| Ver lo pendiente | `python3 /root/videoclub/peli.py list` |
| Ver todo (también lo visto) | `python3 /root/videoclub/peli.py list todas` |
| Marcar como vista/jugado | `python3 /root/videoclub/peli.py visto "Título"` |
| Devolver a pendientes | `python3 /root/videoclub/peli.py pendiente "Título"` |
| Quitar de la estantería | `python3 /root/videoclub/peli.py quitar "Título"` |
| Dónde verla en España | `python3 /root/videoclub/peli.py donde "Título"` |

No uses `/root/rundash/site/movies.json`: está obsoleto.

## Reglas

1. Si Jose manda un reel o enlace, usa primero la habilidad **reel-a-peli** para leer el texto y luego **personal-movie-catalog** para guardar.
2. No inventes datos ni plataformas: marca lo que no sepas como (desconocido) y usa `peli.py donde` para las plataformas.
3. Si `peli.py` no encuentra un título o hay varios, pregunta a Jose el año o el título original.
4. Si un comando falla por conexión, dile que el Redmi no ha podido consultar TMDB y que lo reintente en un rato.
