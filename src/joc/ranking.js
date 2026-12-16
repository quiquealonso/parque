// ranking.js — Fase 1 (plan.md, apartado 6 "Ranking")
// Capa de LÓGICA pura: de las filas de Supabase a las dos tablas del ranking.
// No modifica los arrays que recibe (copia con spread antes de ordenar).
// actualitzarJugador/actualitzarPartida aplican UN cambio que llega por el WebSocket (ranking en directo).
export { getRankingSolitari, getRanking1v1, actualitzarJugador, actualitzarPartida }

// [Ranking] getRankingSolitari(): filas de "jugadors" ordenadas por aciertos, con el % de aciertos.
//   → llama a:   nada
//   ← se usa en: la página #/ranking (fase 6)
function getRankingSolitari(jugadors) {
  return [...jugadors]
    .sort((a, b) => b.encerts - a.encerts)
    .map((j) => ({
      ...j,
      percentatge: j.jugades ? Math.round((100 * j.encerts) / j.jugades) : 0,
    }));
}

// [Ranking] resultatJugador(): "guanyades", "perdudes" o "empats" para un jugador en una partida.
//   guanyador null en una partida acabada = empate.
//   → llama a:   nada
//   ← se usa en: getRanking1v1() (este fichero)
function resultatJugador(partida, id) {
  if (partida.guanyador === null) return "empats";
  return partida.guanyador === id ? "guanyades" : "perdudes";
}

// [Ranking] sumarResultat(): suma 1 al resultado de un jugador en la tabla (objeto por id).
//   Devuelve una tabla NUEVA.
//   → llama a:   nada
//   ← se usa en: getRanking1v1() (este fichero)
function sumarResultat(taula, jugador, resultat) {
  const fila = taula[jugador.id] || { id: jugador.id, nom: jugador.nom, guanyades: 0, perdudes: 0, empats: 0 };
  return { ...taula, [jugador.id]: { ...fila, [resultat]: fila[resultat] + 1 } };
}

// [Ranking] getRanking1v1(): filas de "partides" → ranking ordenado por partidas ganadas.
//   Solo cuentan las acabadas. El nombre sale de estat.jugadors.
//   → llama a:   resultatJugador(), sumarResultat() (este fichero)
//   ← se usa en: la página #/ranking y el resumen de #/inici (fase 6)
function getRanking1v1(partides) {
  // 1. Por cada partida acabada, por cada jugador, sumar su resultado
  const taula = partides
    .filter((p) => p.acabada)
    .reduce((acumulat, partida) =>
      partida.estat.jugadors.reduce(
        (acc, jugador) => sumarResultat(acc, jugador, resultatJugador(partida, jugador.id)),
        acumulat
      ), {});
  // 2. Del objeto a un array ordenado
  return Object.values(taula).sort((a, b) => b.guanyades - a.guanyades);
}

// [Ranking en directo] actualitzarJugador(): aplica a la lista de jugadores una fila que ha cambiado
//   (UPDATE) o que es nueva (INSERT). Devuelve una lista NUEVA. Si la fila no trae id (DELETE), no cambia.
//   → llama a:   nada
//   ← se usa en: escoltarRanking() (services/realtime.js)
function actualitzarJugador(jugadors, fila) {
  if (!fila.id) return jugadors;
  return jugadors.some((j) => j.id === fila.id)
    ? jugadors.map((j) => (j.id === fila.id ? { ...j, ...fila } : j))
    : [...jugadors, fila];
}

// [Ranking en directo] actualitzarPartida(): añade una partida que acaba de terminar.
//   Si ya estaba (llega dos veces), la sustituye. Las no acabadas no cuentan.
//   → llama a:   nada
//   ← se usa en: escoltarRanking() (services/realtime.js)
function actualitzarPartida(partides, fila) {
  if (!fila.acabada) return partides;
  return [...partides.filter((p) => p.id !== fila.id), fila];
}
