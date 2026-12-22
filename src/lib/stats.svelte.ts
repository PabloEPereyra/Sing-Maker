// Estadísticas de uso del lado del navegador: manda los eventos de events.ts a /api/event, sin cookies ni
// servicios de terceros. No se manda nada si la persona lo apagó en el perfil, si el navegador pide no ser
// seguido (Global Privacy Control), si declaró ser menor o fuera de vocal.quest (los deploys de prueba usan la
// misma base). Nunca interrumpe ni avisa: si falla, se pierde el evento.
import { ageStatus } from './age.svelte';
import { DAILY, originOf, type EventBody, type EventName } from './events';
import { settings } from './settings.svelte';

const OFF_KEY = 'singmaker-stats-off';
const VISITOR_KEY = 'singmaker-visitor';
const DAILY_KEY = 'singmaker-stats-day';
const HOSTS = ['vocal.quest', 'www.vocal.quest', 'localhost', '127.0.0.1'];

/** `on`: la persona no las apagó. */
export const stats = $state({ on: true });

export function loadStats(): void {
	try {
		stats.on = localStorage.getItem(OFF_KEY) !== '1';
	} catch {
		// sin almacenamiento: no se podría recordar que las apagó ni reconocer la visita
		stats.on = false;
	}
}

/** Prende o apaga las estadísticas; al apagarlas se borra el identificador. */
export function setStats(on: boolean): void {
	stats.on = on;
	try {
		if (on) localStorage.removeItem(OFF_KEY);
		else {
			localStorage.setItem(OFF_KEY, '1');
			localStorage.removeItem(VISITOR_KEY);
			localStorage.removeItem(DAILY_KEY);
		}
	} catch {
		// sin almacenamiento: solo dura esta sesión
	}
}

const allowed = (): boolean =>
	stats.on &&
	HOSTS.includes(location.hostname) &&
	!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl &&
	ageStatus() !== 'minor';

function visitorId(): string {
	let id = localStorage.getItem(VISITOR_KEY);
	if (!id) {
		id = crypto.randomUUID();
		localStorage.setItem(VISITOR_KEY, id);
	}
	return id;
}

/** ¿Ya se mandó hoy (día UTC, como en el servidor)? Si no, lo deja anotado. */
function sentToday(name: EventName): boolean {
	const day = new Date().toISOString().slice(0, 10);
	const saved = (localStorage.getItem(DAILY_KEY) ?? '').split(',');
	const names = saved[0] === day ? saved.slice(1) : [];
	if (names.includes(name)) return true;
	localStorage.setItem(DAILY_KEY, [day, ...names, name].join(','));
	return false;
}

/** Anota un evento. */
export function track(name: EventName, detail?: string): void {
	try {
		if (!allowed() || (DAILY.has(name) && sentToday(name))) return;
		const body: EventBody = {
			visitor: visitorId(),
			name,
			detail,
			lang: settings.lang,
			device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'desktop',
			...(name === 'visit' ? originOf(location.href, document.referrer) : {})
		};
		// `keepalive`: llega aunque se esté yendo a la página de pago. `omit`: sin la cookie de la sesión.
		void fetch('/api/event', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body),
			keepalive: true,
			credentials: 'omit'
		}).catch(() => null);
	} catch {
		// sin almacenamiento o sin fetch: se pierde el evento
	}
}
