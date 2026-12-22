// Estadísticas de uso propias: qué eventos existen y qué se acepta de cada uno. Lo comparten el navegador
// (stats.svelte.ts) y el servidor (server/events.ts). Los eventos nunca llevan email, texto escrito ni audio.

export const EVENTS = [
	/** Abrió el sitio (una vez por día y navegador): con esto se mide cuántos vuelven. */
	'visit',
	/** El micrófono funcionó (una vez por día). */
	'mic_ok',
	/** Terminó un ejercicio cantando de verdad (ni demostración ni prueba de nivel). */
	'exercise_done',
	/** Creó algo con IA; el detalle dice qué (exercise, drums, scene, character, item…). */
	'ai_created',
	/** Creó la cuenta (recibió los créditos de regalo). */
	'signup',
	/** Abrió la página de precios (una vez por día). */
	'pricing_view',
	/** Fue a la página de pago. */
	'checkout_start',
	/** Volvió del pago aprobado. La compra confirmada es la de credit_ledger. */
	'purchase_return'
] as const;
export type EventName = (typeof EVENTS)[number];

/** Los que se mandan como mucho una vez por día y navegador. */
export const DAILY: ReadonlySet<EventName> = new Set(['visit', 'mic_ok', 'pricing_view']);

/** Lo que se manda de un evento. */
export interface EventBody {
	/** Identificador al azar, solo para estadísticas (no es el del cupo ni el de la cuenta). */
	visitor: string;
	name: EventName;
	detail?: string;
	lang?: 'es' | 'en';
	device?: 'touch' | 'desktop';
	/** De dónde vino: utm_source, utm_medium, utm_campaign y el dominio de la página anterior. */
	source?: string;
	medium?: string;
	campaign?: string;
	referrer?: string;
}

/** Etiqueta corta en minúsculas; vacía si trae otra cosa (un email en un utm, por ejemplo, no se guarda). */
export function cleanTag(raw: unknown): string {
	const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
	return /^[a-z0-9áéíóúñ._ -]{1,60}$/.test(s) ? s : '';
}

/** Origen de la visita según la dirección y la página anterior (solo su dominio, y solo si es de otro sitio). */
export function originOf(
	href: string,
	referrer: string
): Pick<EventBody, 'source' | 'medium' | 'campaign' | 'referrer'> {
	const url = new URL(href);
	let host = '';
	try {
		host = new URL(referrer).hostname;
	} catch {
		// sin página anterior
	}
	const out = {
		source: cleanTag(url.searchParams.get('utm_source')),
		medium: cleanTag(url.searchParams.get('utm_medium')),
		campaign: cleanTag(url.searchParams.get('utm_campaign')),
		referrer: host === url.hostname ? '' : cleanTag(host)
	};
	return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}
