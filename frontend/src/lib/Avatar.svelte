<script>
  export let id;
  export let name = '';
  export let has = false;
  export let cls = 'avatar';
  export let v = 0;
  let failed = false;
  $: if (v !== undefined) failed = false;
  const initials = s => (s || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
</script>

{#if has && !failed}
  <img class={cls} src={'/api/avatars/' + id + '?v=' + v} alt={name} style="object-fit:cover" onerror={() => failed = true} />
{:else}
  <span class={cls}>{initials(name)}</span>
{/if}
