<script lang="ts">
	// Perfil al estilo juego de celular: avatar redondo (columna derecha del escenario) que abre un popup
	// de configuración: la cuenta (o el código de acceso), idioma, dificultad, sonidos y calibraciones.
	import { resolve } from '$app/paths';
	import type { PitchDetector } from '$lib/audio/pitch';
	import { age, ageStatus, changeAge } from '$lib/age.svelte';
	import { settings } from '$lib/settings.svelte';
	import { setStats, stats } from '$lib/stats.svelte';
	import { DIFFICULTIES } from '$lib/game/difficulty';
	import { t } from '$lib/i18n';
	import { markSeen } from '$lib/tips.svelte';
	import { install, isIos, promptInstall } from '$lib/install.svelte';
	import AccessCode from './AccessCode.svelte';
	import DifficultyBadge from './DifficultyBadge.svelte';
	import Icon from './Icon.svelte';
	import MicCalibration from './MicCalibration.svelte';
	import SyncCalibration from './SyncCalibration.svelte';

	/** `open`: el popup abierto (también lo abre el ticket de créditos). `highlight`: señala el menú (se detectó un
	 * desfase de voz); se apaga al abrirlo. */
	let {
		getDetector,
		open = $bindable(false),
		highlight = $bindable(false),
		onGuide,
		onLevelTest
	}: {
		getDetector: () => Promise<PitchDetector | null>;
		open?: boolean;
		highlight?: boolean;
		onGuide: () => void;
		/** Abre el test de nivel (o pregunta si se retoma el empezado). */
		onLevelTest: () => void;
	} = $props();

	let calibrating = $state(false);
	let syncing = $state(false);
	/** Pasos manuales cuando el navegador no ofrece el aviso de instalación. */
	let installHelp = $state(false);

	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) open = false;
	}

	ageStatus(); // lee la edad guardada para mostrarla en el selector
</script>

<svelte:window onkeydown={onKey} />

<div class="relative">
	<button
		class="skew-btn grid h-16 w-16 place-items-center overflow-hidden rounded-[8px] bg-accent text-white shadow hover:brightness-110 short:h-11 short:w-11"
		aria-label={t('profile.title')}
		title={t('profile.title')}
		data-tip="profile"
		aria-expanded={open}
		onclick={() => {
			markSeen('profile');
			open = !open;
			highlight = false;
		}}
	>
		<!-- El avatar se endereza como los iconos del menú; algo más grande que el botón para llenar las esquinas inclinadas y bajado para que se vea el pájaro entero -->
		<span class="skew-icon h-full w-full">
			<img src="/avatar.png" alt="" class="h-full w-full translate-y-1.5 scale-105 object-cover" />
		</span>
	</button>

	{#if highlight && !open}
		<!-- Flecha que señala el menú, para el aviso de desfase del final del ejercicio -->
		<span
			class="pointer-events-none absolute inset-0 animate-ping rounded-full ring-4 ring-accent"
			aria-hidden="true"
		></span>
		<span
			class="pointer-events-none absolute top-full right-1 z-50 mt-1 animate-bounce text-3xl leading-none font-black text-accent drop-shadow"
			aria-hidden="true">↑</span
		>
	{/if}

	{#if open}
		<div
			class="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm"
			role="presentation"
			onclick={(e) => e.target === e.currentTarget && (open = false)}
		>
			<div
				class="max-h-[92vh] w-full max-w-sm overflow-y-auto bg-surface text-fg"
				role="dialog"
				aria-modal="true"
				aria-labelledby="profile-title"
			>
				<div class="ribbon flex items-center justify-between px-4 py-2.5">
					<h3 id="profile-title" class="text-xl leading-tight">{t('profile.title')}</h3>
					<button
						class="grid h-8 w-8 place-items-center rounded-lg text-lg hover:bg-white/20"
						aria-label={t('range.close')}
						onclick={() => (open = false)}>✕</button
					>
				</div>
				<div class="p-2">
					<!-- La cuenta va primero, en su propio recuadro -->
					<AccessCode />

					<!-- Ajustes con varias opciones: el mismo encabezado (icono y nombre) y un selector debajo -->
					<div class="menu-row-static">
						{@render head('globe', t('header.language'))}
						<div class="pill-group !h-9 w-full" role="group" aria-label={t('header.language')}>
							{#each ['es', 'en'] as const as lang (lang)}
								<button
									class="flex-1 px-1 text-xs font-semibold uppercase transition {settings.lang ===
									lang
										? 'bg-accent text-white'
										: 'hover:bg-surface-2'}"
									aria-pressed={settings.lang === lang}
									onclick={() => (settings.lang = lang)}
								>
									{lang}
								</button>
							{/each}
						</div>
					</div>
					<div class="menu-row-static">
						{@render head('ruler', t('diff.title'))}
						<div class="pill-group !h-14 w-full" role="group" aria-label={t('diff.title')}>
							{#each DIFFICULTIES as d (d.id)}
								<button
									class="flex flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold transition {settings.difficulty ===
									d.id
										? 'bg-accent text-white'
										: 'hover:bg-surface-2'}"
									aria-pressed={settings.difficulty === d.id}
									onclick={() => (settings.difficulty = d.id)}
								>
									<DifficultyBadge level={d.id} class="h-5 w-5" />
									{t(`diff.${d.id}`)}
								</button>
							{/each}
						</div>
					</div>

					<!-- Interruptor -->
					<button
						class="menu-row"
						role="switch"
						aria-checked={settings.sfx}
						onclick={() => (settings.sfx = !settings.sfx)}
					>
						<Icon
							name={settings.sfx ? 'volume' : 'volume-off'}
							class="h-5 w-5 shrink-0 text-accent"
						/>
						<span class="flex-1">{t('sfx.label')}</span>
						<span class="menu-switch" data-on={settings.sfx}><span></span></span>
					</button>

					<!-- Estadísticas de uso anónimas (ver stats.svelte.ts) -->
					<button
						class="menu-row"
						role="switch"
						aria-checked={stats.on}
						onclick={() => setStats(!stats.on)}
					>
						<Icon name="gauge" class="h-5 w-5 shrink-0 text-accent" />
						<span class="flex-1">{t('stats.label')}</span>
						<span class="menu-switch" data-on={stats.on}><span></span></span>
					</button>

					<!-- Edad para la IA (términos de Meta): se cambia acá; pasar a «18 o más» muestra el aviso con los términos -->
					<div class="menu-row-static">
						{@render head('sparkles', t('age.profile'))}
						<div class="pill-group !h-9 w-full" role="group" aria-label={t('age.profile')}>
							{#each [['adult', t('age.optAdult')], ['minor', t('age.optMinor')]] as const as [value, label] (value)}
								<button
									class="flex-1 px-1 text-xs font-semibold transition {age.status === value
										? 'bg-accent text-white'
										: 'hover:bg-surface-2'}"
									aria-pressed={age.status === value}
									onclick={() => changeAge(value)}
								>
									{label}
								</button>
							{/each}
						</div>
						{#if age.status === 'minor'}<p class="text-xs text-muted">{t('age.minorNote')}</p>{/if}
					</div>

					<div class="my-1.5 h-px bg-border"></div>

					<!-- Acciones: todas con icono de contorno y el mismo alto -->
					<button
						class="menu-row"
						onclick={() => {
							open = false;
							calibrating = true;
						}}
					>
						<Icon name="mic-line" class="h-5 w-5 shrink-0 text-accent" />
						{t('mic.calibrateItem')}
					</button>
					<button
						class="menu-row"
						onclick={() => {
							open = false;
							syncing = true;
						}}
					>
						<Icon name="clock" class="h-5 w-5 shrink-0 text-accent" />
						{t('sync.item')}
					</button>
					<button
						class="menu-row"
						onclick={() => {
							open = false;
							onGuide();
						}}
					>
						<Icon name="help" class="h-5 w-5 shrink-0 text-accent" />
						{t('onb.reopen')}
					</button>
					<button
						class="menu-row"
						onclick={() => {
							open = false;
							onLevelTest();
						}}
					>
						<Icon name="gauge" class="h-5 w-5 shrink-0 text-accent" />
						{t('place.menu')}
					</button>
					{#if !install.installed}
						<button
							class="menu-row"
							onclick={async () => {
								if (!(await promptInstall())) installHelp = !installHelp;
							}}
						>
							<Icon name="download" class="h-5 w-5 shrink-0 text-accent" />
							{t('install.item')}
						</button>
						{#if installHelp}
							<p class="px-3 pb-2 text-xs text-muted">
								{t(isIos() ? 'install.helpIos' : 'install.helpOther')}
							</p>
						{/if}
					{/if}

					<div class="my-1.5 h-px bg-border"></div>
					<p class="flex gap-3 px-3 pb-1 text-xs text-muted">
						<a class="underline hover:text-fg" href={resolve('/pricing')}>{t('legal.pricing')}</a>
						<a class="underline hover:text-fg" href={resolve('/terms')}>{t('legal.terms')}</a>
						<a class="underline hover:text-fg" href={resolve('/privacy')}>{t('legal.privacy')}</a>
					</p>
				</div>
			</div>
		</div>
	{/if}
</div>

{#snippet head(icon: 'globe' | 'ruler' | 'sparkles', label: string)}
	<div class="flex items-center gap-2.5 text-sm">
		<Icon name={icon} class="h-5 w-5 shrink-0 text-accent" />
		{label}
	</div>
{/snippet}

{#if syncing}
	<SyncCalibration {getDetector} onClose={() => (syncing = false)} />
{/if}

{#if calibrating}
	<MicCalibration {getDetector} onClose={() => (calibrating = false)} />
{/if}
