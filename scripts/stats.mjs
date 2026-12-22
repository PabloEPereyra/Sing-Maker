// Informe de estadísticas desde la base de producción (solo lectura): npm run stats
// Usa la sesión de wrangler de esta máquina.
import { spawnSync } from 'node:child_process';
import { QUERIES } from './stats-queries.mjs';

const sql = Object.values(QUERIES)
	.map((q) => q.replace(/\s+/g, ' ').trim())
	.join('; ');
const wrangler = `npx wrangler d1 execute singmaker-usage --remote --json --command "${sql}"`;
const r = spawnSync(wrangler, { shell: true, encoding: 'utf8' });
if (r.status !== 0) {
	console.error(r.stderr || r.stdout);
	process.exit(1);
}
const out = JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));
Object.keys(QUERIES).forEach((title, i) => {
	console.log(`\n${title}`);
	const rows = out[i]?.results ?? [];
	if (rows.length) console.table(rows);
	else console.log('  (sin datos)');
});
