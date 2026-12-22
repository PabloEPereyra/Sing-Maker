// Consultas del informe de estadísticas (npm run stats). Aparte para poder probarlas en los tests.
// Los días son UTC. «Volvió» = otra visita entre 7 y 13 días después de la primera, solo entre quienes ya
// tuvieron esos 13 días completos.
export const QUERIES = {
	'Embudo, últimos 30 días (personas = navegadores distintos)': `
		SELECT name AS evento, COUNT(DISTINCT visitor) AS personas, COUNT(*) AS veces
		FROM events WHERE day >= date('now', '-30 days') GROUP BY name ORDER BY personas DESC`,
	'Terminaron 3 ejercicios o más, últimos 30 días': `
		SELECT COUNT(*) AS personas FROM (
			SELECT visitor FROM events WHERE name = 'exercise_done' AND day >= date('now', '-30 days')
			GROUP BY visitor HAVING COUNT(*) >= 3)`,
	'Vuelven a la semana (días 7 a 13)': `
		WITH primera AS (SELECT visitor, MIN(day) AS d FROM events WHERE name = 'visit' GROUP BY visitor)
		SELECT COUNT(*) AS personas, COALESCE(SUM(volvio), 0) AS volvieron,
			ROUND(100.0 * SUM(volvio) / COUNT(*), 1) AS porcentaje
		FROM (SELECT EXISTS (SELECT 1 FROM events e WHERE e.visitor = p.visitor AND e.name = 'visit'
				AND e.day BETWEEN date(p.d, '+7 days') AND date(p.d, '+13 days')) AS volvio
			FROM primera p WHERE p.d < date('now', '-13 days'))`,
	'De dónde vienen, últimos 30 días': `
		SELECT COALESCE(NULLIF(source, ''), NULLIF(referrer, ''), 'directo') AS origen, campaign AS campania,
			COUNT(DISTINCT visitor) AS personas
		FROM events WHERE name = 'visit' AND day >= date('now', '-30 days')
		GROUP BY origen, campania ORDER BY personas DESC LIMIT 20`,
	'Qué crean con IA, últimos 30 días': `
		SELECT detail AS tipo, COUNT(DISTINCT visitor) AS personas, COUNT(*) AS veces
		FROM events WHERE name = 'ai_created' AND day >= date('now', '-30 days') GROUP BY detail ORDER BY veces DESC`,
	'Compras confirmadas, desde siempre': `
		SELECT reason AS movimiento, COUNT(*) AS veces, COUNT(DISTINCT user_id) AS cuentas
		FROM credit_ledger WHERE reason IN ('purchase', 'refund') GROUP BY reason`
};
