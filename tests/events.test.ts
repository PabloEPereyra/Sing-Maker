import { describe, expect, it } from 'vitest';
import { onRequestPost } from '../functions/api/event';
import { sqliteD1 } from '../scripts/d1-sqlite';
import { QUERIES } from '../scripts/stats-queries.mjs';
import { cleanTag, originOf } from '../src/lib/events';
import { ensureSchema } from '../src/lib/server/db';
import { KEEP_DAYS, saveEvent } from '../src/lib/server/events';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const DAY = 86400_000;
const count = (db: ReturnType<typeof sqliteD1>) =>
	(db.raw.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number }).n;

describe('origen y etiquetas', () => {
	it('toma los utm y el dominio de la página anterior, solo si es de otro sitio', () => {
		expect(
			originOf('https://vocal.quest/?utm_source=TikTok&utm_campaign=dic-1', 'https://t.co/x?y=1')
		).toEqual({ source: 'tiktok', campaign: 'dic-1', referrer: 't.co' });
		expect(originOf('https://vocal.quest/', 'https://vocal.quest/pricing')).toEqual({});
	});
	it('no guarda un email ni un texto largo', () => {
		expect(cleanTag('ana@example.com')).toBe('');
		expect(cleanTag('a'.repeat(61))).toBe('');
		expect(cleanTag(7)).toBe('');
	});
});

describe('guardar eventos', () => {
	it('guarda los válidos y rechaza nombres o identificadores raros', async () => {
		const db = sqliteD1();
		expect(await saveEvent(db, { visitor: A, name: 'visit', lang: 'es' })).toBe('saved');
		expect(await saveEvent(db, { visitor: A, name: 'otro' })).toBe('invalid');
		expect(await saveEvent(db, { visitor: 'x', name: 'visit' })).toBe('invalid');
		expect(count(db)).toBe(1);
	});
	it('respeta los topes por visitante y por día', async () => {
		const db = sqliteD1();
		const save = (visitor: string) =>
			saveEvent(db, { visitor, name: 'exercise_done' }, Date.now(), { visitor: 2, day: 3 });
		expect([await save(A), await save(A), await save(A)]).toEqual(['saved', 'saved', 'limit']);
		expect([await save(B), await save(B)]).toEqual(['saved', 'limit']);
		expect(count(db)).toBe(3);
	});
	it('borra lo vencido con el primer evento de un día nuevo', async () => {
		const db = sqliteD1();
		const now = Date.now();
		await saveEvent(db, { visitor: A, name: 'visit' }, now - (KEEP_DAYS + 2) * DAY);
		await saveEvent(db, { visitor: B, name: 'visit' }, now);
		expect(count(db)).toBe(1);
	});
});

describe('/api/event', () => {
	const post = (db: ReturnType<typeof sqliteD1> | undefined, body: string, origin?: string) =>
		onRequestPost({
			request: new Request('https://vocal.quest/api/event', {
				method: 'POST',
				headers: origin ? { Origin: origin } : {},
				body
			}),
			env: { DB: db } as never
		}).then((r) => r.status);

	it('solo acepta pedidos del propio sitio, chicos y bien formados', async () => {
		const db = sqliteD1();
		const ok = JSON.stringify({ visitor: A, name: 'visit' });
		const site = 'https://vocal.quest';
		expect(await post(db, ok, site)).toBe(204);
		expect(await post(db, ok, 'https://otro.test')).toBe(403);
		expect(await post(db, ok)).toBe(403);
		expect(await post(db, '{', site)).toBe(400);
		expect(await post(db, 'x'.repeat(3000), site)).toBe(413);
		expect(await post(undefined, ok, site)).toBe(204);
		expect(count(db)).toBe(1);
	});
});

describe('informe', () => {
	it('las consultas corren y cuentan bien quién vuelve', async () => {
		const db = sqliteD1();
		await ensureSchema(db);
		const now = Date.now();
		for (const [visitor, ago] of [
			[A, 20],
			[A, 12],
			[B, 20],
			[B, 19]
		] as const)
			await saveEvent(db, { visitor, name: 'visit' }, now - ago * DAY);
		const results = Object.fromEntries(
			Object.entries(QUERIES).map(([title, sql]) => [title, db.raw.prepare(sql).all()])
		);
		expect(results['Vuelven a la semana (días 7 a 13)'].map((r) => ({ ...r }))).toEqual([
			{ personas: 2, volvieron: 1, porcentaje: 50 }
		]);
	});
});
