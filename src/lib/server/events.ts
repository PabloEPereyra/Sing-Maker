// Guarda los eventos de las estadísticas propias (src/lib/events.ts) en D1. No se guarda la IP ni nada que lleve a
// la cuenta. Como el endpoint es público y la base es la misma de las cuentas, hay dos topes por día: por visitante
// y en total (la base gratis tiene un máximo de escrituras diarias).
import { z } from 'zod';
import { cleanTag, EVENTS } from '../events';
import { ensureSchema, type D1Like } from './db';

export const MAX_PER_VISITOR = 200;
export const MAX_PER_DAY = 10_000;
/** Cuánto se guardan (lo dice la política de privacidad). */
export const KEEP_DAYS = 395;

/** Sin `optional`, zod rechaza el evento si falta el campo. */
const Tag = z.unknown().optional().transform(cleanTag);
const EventSchema = z.object({
	visitor: z.uuid(),
	name: z.enum(EVENTS),
	detail: Tag,
	lang: z.enum(['es', 'en']).optional(),
	device: z.enum(['touch', 'desktop']).optional(),
	source: Tag,
	medium: Tag,
	campaign: Tag,
	referrer: Tag
});

export type SaveResult = 'saved' | 'invalid' | 'limit';

export async function saveEvent(
	db: D1Like,
	raw: unknown,
	now = Date.now(),
	limits = { visitor: MAX_PER_VISITOR, day: MAX_PER_DAY }
): Promise<SaveResult> {
	const parsed = EventSchema.safeParse(raw);
	if (!parsed.success) return 'invalid';
	const e = parsed.data;
	await ensureSchema(db);
	const day = new Date(now).toISOString().slice(0, 10);
	const mine = await db
		.prepare('SELECT COUNT(*) AS n FROM events WHERE visitor = ?1 AND day = ?2')
		.bind(e.visitor, day)
		.first<{ n: number }>();
	if ((mine?.n ?? 0) >= limits.visitor) return 'limit';
	const total = await db
		.prepare(
			'INSERT INTO event_days (day, n) VALUES (?1, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1 WHERE n < ?2 RETURNING n'
		)
		.bind(day, limits.day)
		.first<{ n: number }>();
	if (!total) return 'limit';
	await db
		.prepare(
			'INSERT INTO events (at, day, visitor, name, detail, lang, device, source, medium, campaign, referrer) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)'
		)
		.bind(
			now,
			day,
			e.visitor,
			e.name,
			e.detail,
			e.lang ?? '',
			e.device ?? '',
			e.source,
			e.medium,
			e.campaign,
			e.referrer
		)
		.run();
	// El primer evento de cada día borra lo vencido.
	if (total.n === 1)
		await db
			.prepare('DELETE FROM events WHERE day < ?1')
			.bind(new Date(now - KEEP_DAYS * 86400_000).toISOString().slice(0, 10))
			.run();
	return 'saved';
}
