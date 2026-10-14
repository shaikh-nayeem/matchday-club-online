<script>
  export let form;
</script>

<svelte:head><title>Sign in</title></svelte:head>

<main style="max-width:420px;margin:10vh auto;padding:24px;font-family:system-ui,sans-serif">
  <h1>Sign in</h1>
  {#if form?.message}<p role="alert" style="color:#b00020">{form.message}</p>{/if}
  <form method="POST" style="display:grid;gap:14px">
    <label>Email<input name="email" type="email" required value={form?.email ?? ''} autocomplete="username" style="width:100%;padding:10px"/></label>
    <label>Password<input name="password" type="password" required autocomplete="current-password" style="width:100%;padding:10px"/></label>
    <button style="padding:12px;cursor:pointer">Sign in</button>
  </form>
  <p><a href="/register">New here? Request to join</a></p>
</main>
