<script>
  export let form;
</script>

<svelte:head><title>Join the club</title></svelte:head>

<main style="max-width:420px;margin:10vh auto;padding:24px;font-family:system-ui,sans-serif">
  <h1>Join the club</h1>
  {#if form?.success}
    <p>Thanks! Your request was sent. You can sign in once an admin approves it.</p>
    <p><a href="/login">Back to sign in</a></p>
  {:else}
    {#if form?.message}<p role="alert" style="color:#b00020">{form.message}</p>{/if}
    <form method="POST" style="display:grid;gap:14px">
      <label>Name<input name="name" required maxlength="80" value={form?.name ?? ''} style="width:100%;padding:10px"/></label>
      <label>Email<input name="email" type="email" required value={form?.email ?? ''} style="width:100%;padding:10px"/></label>
      <label>Password (12+ characters)<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password" style="width:100%;padding:10px"/></label>
      <button style="padding:12px;cursor:pointer">Request to join</button>
    </form>
    <p><a href="/login">Already a member? Sign in</a></p>
  {/if}
</main>
