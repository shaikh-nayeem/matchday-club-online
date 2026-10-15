<script>
  import { onMount, tick } from 'svelte';
  export let user;
  export let admin = false;

  let messages = [], text = '', file = null, sending = false, error = '', showEmoji = false, loaded = false;
  let box, fileInput, textarea, stick = true;
  const emojis = ['😀','😂','🤣','😊','😍','😎','🤩','🥳','😅','😭','😡','🤔','👍','👎','👏','🙌','🙏','💪','🔥','⚽','🏆','🥅','🏏','🎉','❤️','💚','💯','👀','😴','🤝','😬','🤯','🍀','⭐','✅','❌','⏰','📸'];

  const time = s => new Date(s).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const day = s => new Date(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const initials = s => (s || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const toBottom = () => { if (box) box.scrollTop = box.scrollHeight; };

  async function load() {
    try {
      const r = await fetch('/api/chat');
      if (r.status === 401) { window.location.assign('/login'); return; }
      const v = await r.json();
      if (!r.ok || !Array.isArray(v)) throw Error(v.message || 'Could not load chat.');
      const changed = JSON.stringify(v.map(m => m.id)) !== JSON.stringify(messages.map(m => m.id));
      if (changed) { messages = v; if (stick) { await tick(); toBottom(); } }
      loaded = true;
    } catch (e) {
      if (!loaded) error = 'The system is updating. Please wait a minute…';
    }
  }

  async function send() {
    if (sending) return;
    const body = text.trim();
    if (!body && !file) return;
    sending = true; error = '';
    try {
      const fd = new FormData();
      fd.set('body', body);
      if (file) fd.set('file', file);
      const r = await fetch('/api/chat', { method: 'POST', body: fd });
      if (r.status === 401) { window.location.assign('/login'); return; }
      const v = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(Array.isArray(v.message) ? v.message.join('. ') : v.message || 'Message could not be sent.');
      text = ''; file = null; showEmoji = false; stick = true;
      if (fileInput) fileInput.value = '';
      await load(); await tick(); toBottom();
    } catch (e) { error = e.message; }
    finally { sending = false; }
  }

  function pick(e) {
    const f = e.currentTarget.files[0];
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { error = 'File must be 20 MB or smaller.'; e.currentTarget.value = ''; return; }
    error = ''; file = f;
  }
  function clearFile() { file = null; if (fileInput) fileInput.value = ''; }
  function addEmoji(e) { text += e; if (textarea) textarea.focus(); }
  function keydown(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }
  async function remove(m) {
    if (!confirm('Delete this message?')) return;
    try {
      const r = await fetch('/api/chat/' + m.id, { method: 'DELETE' });
      if (!r.ok) { const v = await r.json().catch(() => ({})); throw Error(v.message || 'Could not delete.'); }
      await load();
    } catch (e) { error = e.message; }
  }

  onMount(() => {
    load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible' && !sending) load(); }, 4000);
    return () => clearInterval(timer);
  });
</script>

<section class="chat card">
  <div class="messages" bind:this={box} onscroll={() => { stick = box.scrollHeight - box.scrollTop - box.clientHeight < 80; }}>
    {#if !loaded && !error}<p class="none">Loading chat…</p>
    {:else if !messages.length}<p class="none">No messages yet. Say hello! 👋</p>{/if}
    {#each messages as m, i (m.id)}
      {#if i === 0 || !sameDay(messages[i - 1].created_at, m.created_at)}<div class="day"><span>{day(m.created_at)}</span></div>{/if}
      <div class="row" class:mine={m.user_id === user.id}>
        {#if m.user_id !== user.id}{#if m.has_avatar}<img class="avatar" style="margin:0;object-fit:cover" src={'/api/avatars/' + m.user_id} alt="" />{:else}<span class="avatar">{initials(m.name)}</span>{/if}{/if}
        <div class="bubble">
          <div class="meta"><strong>{m.user_id === user.id ? 'You' : m.name}</strong><span>{time(m.created_at)}</span></div>
          {#if m.attachment_mime}
            {#if m.attachment_mime.startsWith('image/')}
              <a href={'/api/chat/' + m.id + '/file'} target="_blank" rel="noopener"><img src={'/api/chat/' + m.id + '/file'} alt={m.attachment_original || 'Photo'} loading="lazy" /></a>
            {:else if m.attachment_mime.startsWith('video/')}
              <video src={'/api/chat/' + m.id + '/file'} controls preload="metadata" playsinline><track kind="captions" /></video>
            {:else}
              <a class="file" href={'/api/chat/' + m.id + '/file'} download={m.attachment_original}>📎 <span>{m.attachment_original}</span> <small>{size(m.attachment_size)}</small></a>
            {/if}
          {/if}
          {#if m.body}<p>{m.body}</p>{/if}
          {#if admin || m.user_id === user.id}<button class="del" onclick={() => remove(m)} aria-label="Delete message">Delete</button>{/if}
        </div>
      </div>
    {/each}
  </div>

  {#if error}<div class="err" role="alert">{error}</div>{/if}
  {#if file}<div class="attached">📎 {file.name} <small>({size(file.size)})</small> <button type="button" onclick={clearFile} aria-label="Remove attachment">×</button></div>{/if}
  {#if showEmoji}<div class="emojis">{#each emojis as e}<button type="button" onclick={() => addEmoji(e)}>{e}</button>{/each}</div>{/if}

  <div class="composer">
    <button type="button" class="tool" aria-label="Emoji" onclick={() => showEmoji = !showEmoji}>😊</button>
    <button type="button" class="tool" aria-label="Attach file" onclick={() => fileInput.click()}>📎</button>
    <input type="file" hidden bind:this={fileInput} accept="image/jpeg,image/png,image/webp,video/mp4,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt" onchange={pick} />
    <textarea rows="1" maxlength="2000" placeholder="Type a message…" bind:value={text} bind:this={textarea} onkeydown={keydown}></textarea>
    <button type="button" class="send" disabled={sending || (!text.trim() && !file)} onclick={send}>{sending ? 'Sending…' : 'Send'}</button>
  </div>
</section>

<style>
  .chat { display: flex; flex-direction: column; height: calc(100dvh - 240px); min-height: 420px; padding: 0; overflow: hidden; }
  .messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; overscroll-behavior: contain; }
  .none { text-align: center; opacity: .6; margin: auto; }
  .day { text-align: center; margin: 6px 0; font-size: 12px; opacity: .6; }
  .row { display: flex; gap: 8px; align-items: flex-end; max-width: 100%; }
  .row.mine { justify-content: flex-end; }
  .avatar { width: 32px; height: 32px; border-radius: 50%; background: #6f4e37; color: #fff; display: grid; place-items: center; font-size: 12px; font-weight: 700; flex: none; }
  .bubble { max-width: min(80%, 460px); background: rgba(127,127,127,.15); padding: 8px 12px; border-radius: 16px; overflow-wrap: anywhere; }
  .row.mine .bubble { background: #1a5c47; color: #fff; }
  .row.mine .bubble a { color: #fff; }
  .meta { display: flex; gap: 8px; align-items: baseline; font-size: 12px; opacity: .8; }
  .bubble p { margin: 4px 0 0; white-space: pre-wrap; }
  img { max-width: min(100%, 280px); border-radius: 12px; display: block; margin-top: 6px; }
  video { max-width: min(100%, 320px); border-radius: 12px; display: block; margin-top: 6px; }
  .file { display: inline-flex; gap: 6px; align-items: center; margin-top: 6px; text-decoration: underline; }
  .del { background: none; border: 0; color: inherit; opacity: .6; font-size: 12px; cursor: pointer; padding: 4px 0 0; }
  .err { background: #fdecea; color: #b00020; padding: 8px 16px; font-size: 14px; }
  .attached { padding: 6px 16px; font-size: 14px; border-top: 1px solid rgba(127,127,127,.25); }
  .attached button { border: 0; background: none; font-size: 18px; cursor: pointer; color: inherit; }
  .emojis { display: flex; flex-wrap: wrap; gap: 2px; padding: 8px 12px; border-top: 1px solid rgba(127,127,127,.25); max-height: 120px; overflow-y: auto; }
  .emojis button { border: 0; background: none; font-size: 22px; cursor: pointer; padding: 4px; }
  .composer { display: flex; gap: 8px; align-items: flex-end; padding: 10px 12px; border-top: 1px solid rgba(127,127,127,.25); }
  .tool { border: 0; background: none; font-size: 22px; cursor: pointer; padding: 6px; }
  textarea { flex: 1; resize: none; max-height: 120px; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(127,127,127,.4); font: inherit; font-size: 16px; background: transparent; color: inherit; }
  .send { background: #1a5c47; color: #fff; border: 0; border-radius: 12px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
  .send:disabled { opacity: .5; cursor: default; }
</style>
