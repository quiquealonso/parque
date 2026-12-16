# Pruebas — Parqué

## 2026-12-16 19:20 — Fase 2 (solitario jugable sin login)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Lógica (incluye aplicarRecarrega nueva) | `npm run coverage` | ✅ 68 tests, 100 % |
| Arranque | `npm run dev` + navegador, `localStorage.clear()` | ✅ navbar + #/solitari por defecto, consola sin errores |
| Apostar | cantidad 50, Long en el gráfico 1 | ✅ saldo baja a 50 al abrir, animación ~2 s, "Fallada: -50", aciertos 0/1, gráfico nuevo |
| Cuenta atrás | mirar el texto cada pocos segundos | ✅ "Pròxim +10 en 9:58" → 9:44 |
| Cambiar de ruta y volver | `#/noexiste` → `#/solitari` | ✅ 404, y al volver se conserva saldo y mensaje |

### Problemas detectados
- Ninguno.

### Sin probar en el navegador
- El +10 real (hay que esperar 10 min). La lógica está cubierta por los tests de calcularRecarrega / aplicarRecarrega.

### Lo que tienes que hacer tú
- Nada todavía. Supabase entra en la fase 3.

## 2026-12-16 18:52 — Fase 1 (funciones puras de src/joc)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| grafic.js, regles.js, solitari.js, ranking.js | `npm run coverage` (Vitest + v8) | ✅ 66 tests, 4 ficheros |
| Cobertura de src/joc | umbral 100 % en vitest.config.js | ✅ 100 % statements, branches, functions, lines |
| Seguir la tendencia visible | 5000 gráficos simulados | ✅ ~70 % de aciertos |

### Problemas detectados
- Ninguno.

### Lo que tienes que hacer tú
- Nada todavía. Supabase entra en la fase 3.
