// POST /api/event — anota un evento de las estadísticas propias (ver src/lib/events.ts). Responde sin cuerpo.
import type { FunctionEnv } from '../../src/lib/server/quota';
import { saveEvent } from '../../src/lib/server/events';

const MAX_BODY = 2000;

const empty = (status: number): Response =>
	new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestPost({
	request,
	env
}: {
	request: Request;
	env: FunctionEnv;
}): Promise<Response> {
	// Solo desde el propio sitio: los navegadores siempre mandan Origin en un POST.
	if (request.headers.get('Origin') !== new URL(request.url).origin) return empty(403);
	if (!env.DB) return empty(204);
	try {
		const text = await request.text();
		if (text.length > MAX_BODY) return empty(413);
		const result = await saveEvent(env.DB, JSON.parse(text));
		return empty(result === 'saved' ? 204 : result === 'limit' ? 429 : 400);
	} catch (e) {
		return empty(e instanceof SyntaxError ? 400 : 500);
	}
}
