/**
 * CHRONUS — Application Main Bootstrap
 * Inicialização dos serviços, roteador, listeners globais e modais.
 */
document.addEventListener('DOMContentLoaded', async () => {
  console.log('CHRONUS: Inicializando portal...');
  try {

  // 0. Extensões incrementais da v1.1.
  // Falha de carregamento não derruba a v1.0: o portal continua em modo estável.
  await loadV11Extensions();

  // 1. Inicializar Supabase & Auth
  window.ChronusSupabase.init();
  await window.ChronusAuth.init();

  // 2. Inicializar Roteador Hash
  window.ChronusRouter.init();

  // 3. Inicializar Módulos de Página
  window.ChronusHome.init();
  let editorialV132Ready = false;
  try {
    await loadScriptOnce('js/modules/home_v132.js?v=195');
    editorialV132Ready = window.ChronusHomeV132?.init?.() === true;
  } catch (error) {
    console.error('CHRONUS v1.3.2: wireframe editorial indisponível; mantendo Home v1.3.1.', error);
  }

  // 3.2.5. Hero cinematográfica em vídeo. A camada é progressiva: conexões
  // econômicas, telas menores e preferência por movimento reduzido usam o poster.
  if (editorialV132Ready) {
    try {
      await loadScriptOnce('js/modules/hero_video_v135.js');
      window.ChronusHeroVideoV135?.init?.();
    } catch (error) {
      console.error('CHRONUS v1.3.5: vídeo da hero indisponível; mantendo o poster estático.', error);
    }
  }

  if (!editorialV132Ready) {
    try {
      await loadScriptOnce('js/modules/home_motion.js');
    } catch (error) {
      console.error('CHRONUS v1.3: camada de movimento indisponível; mantendo Home estática.', error);
    }
  }
  window.ChronusChronicle?.init?.();
  window.ChronusSessions?.init?.();
  window.ChronusNpcs?.init?.();
  window.ChronusLocations?.init?.();
  window.ChronusAtlas?.init?.();
  window.ChronusMagicTraditions?.init?.();
  window.ChronusDocuments?.init?.();
  window.ChronusSoundtrack?.init?.();
  window.ChronusLibrary?.init?.();

  // 3.3. Polimento editorial das páginas internas e da Biblioteca da Home.
  // Se esta camada falhar, todas as páginas v1.3/v1.3.2 continuam funcionais.
  try {
    await loadScriptOnce('js/modules/portal_v133.js');
    window.ChronusPortalV133?.init?.();
  } catch (error) {
    console.error('CHRONUS v1.3.3: polimento editorial indisponível; mantendo apresentação anterior.', error);
  }

  // 3.4. Trilha ambiente global com controle persistente.
  // O navegador pode exigir a primeira interação do visitante para liberar áudio com som.
  try {
    await loadScriptOnce('js/modules/ambient_audio_v134.js?v=136');
    window.ChronusAmbientAudio?.init?.();
  } catch (error) {
    console.error('CHRONUS v1.3.4: trilha ambiente indisponível; mantendo o portal silencioso.', error);
  }

  // 3.5. Carrega as regras narrativas e a ponte segura de sincronização da mesa.
  try {
    await loadScriptOnce('js/rules/narrative_resolution.js');
    await loadScriptOnce('js/services/narrative_live.js');
  } catch (error) {
    console.error('CHRONUS: regras narrativas ou sincronização ao vivo indisponíveis.', error);
  }

  // 3.6. Rolador global; a classificação narrativa é fornecida pelo motor canônico.
  try {
    await loadScriptOnce('js/modules/dice_roller_v135.js');
    window.ChronusDiceRollerV135?.init?.();
  } catch (error) {
    console.error('CHRONUS v1.3.5: rolador de dados indisponível; mantendo o restante do portal funcional.', error);
  }

  // 3.7. Camada visual 3D: recebe resultados oficiais prontos, sem participar do sorteio.
  // Se WebGL ou as bibliotecas externas falharem, a animação SVG existente permanece ativa.
  try {
    const arcaneDice = await import('./modules/dice_arcane_v1.mjs');
    arcaneDice.init();
  } catch (error) {
    console.warn('CHRONUS Arcane Dice: visual 3D indisponível; mantendo a animação SVG.', error);
  }

  // 4.0. Sala CHRONUS LIVE. O módulo mantém presença no Supabase e solicita
  // tokens JaaS individuais à Edge Function; a chave privada nunca chega ao navegador.
  try {
    await loadScriptOnce('js/modules/chronus_shared_music_v141.js?v=142');
    await loadScriptOnce('js/modules/chronus_live_v140.js?v=155');
    window.ChronusLiveV140?.init?.();
  } catch (error) {
    console.error('CHRONUS v1.4.0: sala ao vivo indisponível; mantendo o restante do portal funcional.', error);
  }

  // 5. Configurar Formulários de Autenticação
  setupAuthForms();

  console.log('CHRONUS: Portal pronto.');
  } catch (error) {
    console.error('CHRONUS: Falha crítica durante a inicialização.', error);
    showBootFailure();
  } finally {
    document.documentElement.classList.remove('chronus-booting');
    const bootScreen = document.getElementById('chronus-boot-screen');
    if (!document.getElementById('chronus-boot-error')) bootScreen?.remove();
  }
});

function showBootFailure() {
  const screen = document.getElementById('chronus-boot-screen');
  if (!screen) return;
  screen.innerHTML = `
    <section id="chronus-boot-error" class="chronus-boot-card" role="alert" aria-live="assertive">
      <span class="chronus-boot-sigil" aria-hidden="true">✦</span>
      <h1>CHRONUS</h1>
      <p>Não foi possível preparar o portal.</p>
      <p class="chronus-boot-detail">Verifique sua conexão e tente novamente.</p>
      <button type="button" id="chronus-boot-retry">Tentar novamente</button>
    </section>`;
  document.getElementById('chronus-boot-retry')?.addEventListener('click', () => window.location.reload());
}

async function loadV11Extensions() {
  const scripts = [
    'js/services/editorial_v11.js',
    'js/services/secrets_v11.js',
    'js/services/relations_v11.js',
    'js/services/schedule_v11.js',
    'js/modules/narrator_v11.js',
    'js/modules/library_v11.js',
    'js/modules/secrets_v11.js',
    'js/modules/relations_v11.js',
    'js/modules/schedule_v11.js',
    'js/modules/responsive_v11.js'
  ];

  for (const src of scripts) {
    try {
      await loadScriptOnce(src);
    } catch (error) {
      console.error(`CHRONUS v1.1: não foi possível carregar ${src}.`, error);
      break;
    }
  }
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-chronus-extension="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Falha ao carregar ${src}`)), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.defer = true;
    script.dataset.chronusExtension = src;
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      resolve();
    }, { once: true });
    script.addEventListener('error', () => reject(new Error(`Falha ao carregar ${src}`)), { once: true });
    document.head.appendChild(script);
  });
}

function setupAuthForms() {
  let authMode = 'login';
  const signupName = document.getElementById('authDisplayName');
  const modeToggle = document.getElementById('authModeToggle');
  const authTitle = document.querySelector('#authForm h2');
  const authSubtitle = document.querySelector('#authForm .auth-subtitle');
  const forgotBtn = document.getElementById('authForgotButton');
  const loginButton = document.getElementById('authLoginButton');

  function setAuthMode(mode) {
    authMode = mode;
    const isSignup = mode === 'signup';
    if (signupName) signupName.hidden = !isSignup;
    const signupNameLabel = document.getElementById('authDisplayNameLabel');
    if (signupNameLabel) signupNameLabel.hidden = !isSignup;
    if (signupName) signupName.required = isSignup;
    if (forgotBtn) forgotBtn.hidden = isSignup;
    if (authTitle) authTitle.textContent = isSignup ? 'Criar conta' : 'CHRONUS';
    if (authSubtitle) authSubtitle.textContent = isSignup
      ? 'Crie sua conta de jogador para acessar sua ficha.'
      : 'Acesso exclusivo aos jogadores cadastrados e ao Narrador.';
    if (loginButton) loginButton.textContent = isSignup ? 'Criar minha conta' : 'Entrar';
    if (loginPassword) loginPassword.autocomplete = isSignup ? 'new-password' : 'current-password';
    if (modeToggle) modeToggle.textContent = isSignup ? 'Já tenho uma conta — Entrar' : 'Ainda não tenho conta — Criar conta';
    const msg = document.getElementById('authMessage');
    if (msg) { msg.textContent = ''; msg.classList.remove('is-error'); }
  }

  modeToggle?.addEventListener('click', () => setAuthMode(authMode === 'login' ? 'signup' : 'login'));

  const loginForm = document.getElementById('authForm');
  const loginEmail = document.getElementById('authEmail');
  const loginPassword = document.getElementById('authPassword');
  const btnCloseAuth = document.getElementById('btn-close-auth-modal');

  const passwordForm = document.getElementById('passwordForm');
  const newPassword = document.getElementById('newPassword');
  const confirmPassword = document.getElementById('confirmPassword');
  const btnClosePassword = document.getElementById('passwordCancelButton');

  // Fechar Modais
  btnCloseAuth?.addEventListener('click', () => window.ChronusAuth.hideAuthModal());
  btnClosePassword?.addEventListener('click', () => window.ChronusAuth.hidePasswordModal());

  // Fechar ao clicar no backdrop escuro
  document.getElementById('authGate')?.addEventListener('click', (e) => {
    if (e.target.id === 'authGate') window.ChronusAuth.hideAuthModal();
  });
  document.getElementById('passwordGate')?.addEventListener('click', (e) => {
    if (e.target.id === 'passwordGate') window.ChronusAuth.hidePasswordModal();
  });

  // Login Submit
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = loginEmail?.value.trim();
    const pass = loginPassword?.value;
    const msg = document.getElementById('authMessage');
    const loginBtn = document.getElementById('authLoginButton');

    if (!email || !pass) {
      if (msg) { msg.textContent = 'Informe e-mail e senha.'; msg.classList.add('is-error'); }
      return;
    }

    if (msg) { msg.textContent = 'Autenticando…'; msg.classList.remove('is-error'); }
    if (loginBtn) loginBtn.disabled = true;

    try {
      if (authMode === 'signup') {
        const displayName = signupName?.value.trim();
        if (!displayName) {
          if (msg) { msg.textContent = 'Informe seu nome para criar a conta.'; msg.classList.add('is-error'); }
          return;
        }
        const res = await window.ChronusAuth.handleSignup(displayName, email, pass);
        if (res.confirmationRequired) {
          if (msg) {
            msg.textContent = 'Conta criada, mas o Supabase ainda exige confirmação por e-mail. O Narrador precisa desativar essa exigência nas configurações de Auth antes que você possa entrar.';
          }
          return;
        }
        window.ChronusRouter.navigateTo('#/player');
      } else {
        const res = await window.ChronusAuth.handleLogin(email, pass);
        if (res.profile?.role === 'narrator') {
          window.ChronusRouter.navigateTo('#/narrator');
        } else {
          window.ChronusRouter.navigateTo('#/player');
        }
      }
    } catch (err) {
      if (msg) { msg.textContent = 'Falha no acesso: ' + (err.message || err); msg.classList.add('is-error'); }
    } finally {
      if (loginBtn) loginBtn.disabled = false;
    }
  });

  // Recuperação de Senha
  forgotBtn?.addEventListener('click', async () => {
    const email = loginEmail?.value.trim();
    const msg = document.getElementById('authMessage');

    if (!email) {
      if (msg) { msg.textContent = 'Digite seu e-mail acima para receber o link de recuperação.'; msg.classList.add('is-error'); }
      loginEmail?.focus();
      return;
    }

    if (msg) { msg.textContent = 'Enviando link de recuperação…'; msg.classList.remove('is-error'); }

    try {
      await window.ChronusAuth.handleResetPassword(email);
      if (msg) msg.textContent = 'Link enviado! Verifique seu e-mail e siga as instruções para criar uma nova senha.';
    } catch (err) {
      if (msg) { msg.textContent = 'Erro ao enviar link: ' + (err.message || err); msg.classList.add('is-error'); }
    }
  });

  // Alteração de Senha Submit
  passwordForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = newPassword?.value || '';
    const p2 = confirmPassword?.value || '';
    const msg = document.getElementById('passwordMessage');

    if (p1.length < 8) {
      if (msg) { msg.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; msg.classList.add('is-error'); }
      return;
    }

    if (p1 !== p2) {
      if (msg) { msg.textContent = 'As senhas digitadas não são idênticas.'; msg.classList.add('is-error'); }
      return;
    }

    if (msg) { msg.textContent = 'Salvando nova senha…'; msg.classList.remove('is-error'); }

    try {
      await window.ChronusAuth.handleUpdatePassword(p1);
      if (msg) msg.textContent = 'Senha atualizada com sucesso ✓';
      setTimeout(() => window.ChronusAuth.hidePasswordModal(), 1200);
    } catch (err) {
      if (msg) { msg.textContent = 'Erro ao atualizar senha: ' + (err.message || err); msg.classList.add('is-error'); }
    }
  });
}
