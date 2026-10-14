<script>
 import SportIcon from '$lib/SportIcon.svelte';
 export let data;export let form;
 let mode='login';$: if(form?.mode)mode=form.mode;
</script>
<svelte:head><title>Join the game | {data.club?.club_name||'Matchday Club'}</title></svelte:head>
<div class="auth-page">
 <section class="auth-story"><a class="brand" href="/login"><span class="brand-mark">m<span>●</span></span>{data.club?.club_name||'Matchday Club'}</a><div><span class="eyebrow light">YOUR PEOPLE. YOUR GAME.</span><h1>The best part<br/>of the week<br/>starts here<span>.</span></h1><p>Football under the lights. Cricket on Sunday.<br/>One place to bring your whole club together.</p><div class="sport-chips"><span><SportIcon kind="football"/> Football</span><span><SportIcon kind="cricket"/> Cricket</span><span>+ Your next sport</span></div></div><p class="auth-foot">Make plans. Show up. Make memories.</p><div class="pitch-lines" aria-hidden="true"><i></i></div></section>
 <section class="auth-form-wrap"><div class="auth-form"><span class="eyebrow">WELCOME TO THE CLUB</span><h2>{mode==='login'?'Back for another game?':'Find your place in the team.'}</h2><p class="muted">{mode==='login'?'Sign in to see what’s happening with your club.':'Create an account. Your admin will approve you before you can sign in.'}</p>
 <div class="segmented"><button class:chosen={mode==='login'} onclick={()=>mode='login'}>Sign in</button>{#if data.club?.registration_open!==false}<button class:chosen={mode==='register'} onclick={()=>mode='register'}>Join the club</button>{/if}</div>
 {#if form?.message}<div class:success={form.success} class="notice" role="status">{form.message}</div>{/if}
 <form method="POST" action={mode==='login'?'?/login':'?/register'}>
 {#if mode==='register'}<label>Your name<input name="name" required maxlength="80" autocomplete="name" placeholder="How should we call you?"/></label>{/if}
 <label>Email address<input name="email" type="email" required maxlength="180" autocomplete="username" placeholder="you@example.com"/></label>
 <label>Password<input name="password" type="password" required minlength={mode==='register'?12:1} maxlength="128" autocomplete={mode==='login'?'current-password':'new-password'} placeholder={mode==='register'?'At least 12 characters':'Enter your password'}/></label>
 <button class="primary full">{mode==='login'?'Sign in to your club':'Create my account'} <span>↗</span></button>
 </form><p class="fine">{mode==='login'?'Forgot your password? Ask your club admin to reset it.':'Your email is visible to the admin, not to other members.'}</p>
 </div></section>
</div>
