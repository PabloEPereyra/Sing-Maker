<script lang="ts">
	import '../app.css';
	import '$lib/install.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import AgeGate from '$lib/components/AgeGate.svelte';
	import OrientationGuard from '$lib/components/OrientationGuard.svelte';
	import Tooltip from '$lib/components/Tooltip.svelte';
	import { loadStats, track } from '$lib/stats.svelte';

	let { children } = $props();

	// Estadísticas propias. El onMount de la página corre antes que este: el idioma ya está cargado.
	loadStats();
	onMount(() => track('visit'));
	$effect(() => {
		if (page.url.pathname === '/pricing') track('pricing_view');
	});
	// Términos, privacidad y precios se leen también con el celular en vertical
	const legal = $derived(['/terms', '/privacy', '/pricing'].includes(page.url.pathname));
</script>

<svelte:head>
	<!-- Un solo sitio para los buscadores: la misma página en vocal.quest, venga de la dirección que venga -->
	<link rel="canonical" href={`https://vocal.quest${page.url.pathname}`} />
</svelte:head>

{@render children()}
{#if !legal}
	<OrientationGuard />
{/if}
<Tooltip />
<AgeGate />
