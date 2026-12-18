
// ======================================================
// Ẹgbẹ́ Àṣẹ Ọmọ Ìmọ́lẹ̀ Méjì
// APLICATIVO OFICIAL — SUPABASE
// AUTENTICAÇÃO, INTEGRANTES, CASAS, PERFIS E CONVITES
// ======================================================

const SUPABASE_URL = "https://nysgxgieuzpzjjrnstkx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_XEor2rSiTFqvyrQwJSSTHQ_ioI0mpac";

const BUCKET_FOTOS = "fotos-perfis";

const supabaseClient = window.supabase?.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);

// ======================================================
// ESTADO DA APLICAÇÃO
// ======================================================

let currentUser = null;
let currentProfile = null;
let currentPage = "overview";

let integrantesCache = [];
let casasCache = [];

let photoToUpload = null;

// ======================================================
// ELEMENTOS
// ======================================================

const loginView = document.getElementById("loginView");
const inviteView = document.getElementById("inviteView");
const workspaceView = document.getElementById("workspaceView");

const loginForm = document.getElementById("loginForm");
const inviteForm = document.getElementById("inviteForm");

const inviteFeedback = document.getElementById("inviteFeedback");

const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const pageContent = document.getElementById("pageContent");

const navMenu = document.getElementById("navMenu");
const toast = document.getElementById("toast");

// ======================================================
// NAVEGAÇÃO
// ======================================================

const adminItems = [
  ["overview", "Visão geral", "⌂"],
  ["members", "Integrantes", "♙"],
  ["events", "Eventos", "▦"],
  ["notices", "Comunicados", "▤"],
  ["requests", "Solicitações", "✉"],
  ["library", "Documentos da comunidade", "▣"],
  ["settings", "Configurações", "⚙"]
];

const memberItems = [
  ["overview", "Minha área", "⌂"],
  ["profile", "Meu perfil", "♙"],
  ["events", "Calendário de eventos", "▦"],
  ["notices", "Comunicados", "▤"],
  ["requests", "Solicitações à administração", "✉"],
  ["library", "Biblioteca da comunidade", "▣"]
];

const titles = {
  overview: "Painel administrativo",
  members: "Integrantes",
  events: "Gestão de eventos",
  notices: "Comunicados",
  requests: "Solicitações recebidas",
  library: "Documentos da comunidade",
  settings: "Configurações",
  profile: "Meu perfil"
};

const descriptions = {
  overview: "Organização e cuidado com a nossa comunidade.",
  members: "Gerencie os integrantes e seus vínculos com as casas.",
  events: "Eventos compartilhados pelas duas casas.",
  notices: "Comunicados oficiais da comunidade.",
  requests: "Receba e acompanhe solicitações dos integrantes.",
  library: "Materiais de estudo e documentos da comunidade.",
  settings: "Preferências, segurança e permissões do sistema.",
  profile: "Consulte e atualize suas informações pessoais."
};

// ======================================================
// FUNÇÕES AUXILIARES
// ======================================================

function notify(message) {
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 4000);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(date) {
  if (!date) return "Não informado";

  return new Date(date + "T00:00:00")
    .toLocaleDateString("pt-BR");
}

function card(icon, title, body, destination) {
  return `
    <article
      class="quick-card ${destination ? "quick-card-clickable" : ""}"
      ${destination ? `data-dashboard-page="${destination}" tabindex="0" role="button"` : ""}
    >
      <div class="quick-icon">${icon}</div>
      <div>
        <h3>${escapeHTML(title)}</h3>
        <p>${escapeHTML(body)}</p>
      </div>
      ${destination ? '<span class="quick-card-arrow">→</span>' : ""}
    </article>
  `;
}

function isAdministrator() {
  return currentProfile?.funcao === "administrador";
}

function canManageMembers() {
  return ["administrador", "dirigente"]
    .includes(currentProfile?.funcao);
}

function requireSupabase() {
  if (!supabaseClient) {
    notify("Não foi possível carregar o Supabase.");
    return false;
  }

  return true;
}

// ======================================================
// AUTENTICAÇÃO
// ======================================================

async function login(email, password) {
  if (!requireSupabase()) return;

  const button = loginForm.querySelector('[type="submit"]');

  button.disabled = true;
  button.textContent = "Entrando...";

  try {
    const { data, error } = await supabaseClient.auth
      .signInWithPassword({
        email: email.trim(),
        password
      });

    if (error) throw error;

    await carregarSessao(data.user);

  } catch (error) {
    console.error("Erro de autenticação:", error);

    notify(
      error.message === "Invalid login credentials"
        ? "E-mail ou senha incorretos."
        : "Não foi possível entrar: " + error.message
    );

  } finally {
    button.disabled = false;
    button.textContent = "Entrar";
  }
}

async function carregarSessao(user) {
  if (!user) {
    mostrarLogin();
    return;
  }

  try {
    const { data: perfil, error } = await supabaseClient
      .from("perfis")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!perfil) {
      await supabaseClient.auth.signOut();

      mostrarLogin();

      notify(
        "Sua conta ainda não possui um perfil cadastrado. Procure a administração."
      );

      return;
    }

    if (perfil.situacao !== "ativo") {
      await supabaseClient.auth.signOut();

      mostrarLogin();

      notify("Seu acesso está inativo. Procure a administração.");

      return;
    }

    currentUser = user;
    currentProfile = perfil;

    entrarNoWorkspace();

  } catch (error) {
    console.error("Erro ao carregar perfil:", error);

    notify("Não foi possível carregar seu perfil.");

    await supabaseClient.auth.signOut();

    mostrarLogin();
  }
}

function mostrarLogin() {
  currentUser = null;
  currentProfile = null;

  workspaceView.classList.add("hidden");
  inviteView.classList.add("hidden");
  loginView.classList.remove("hidden");
}

async function logout() {
  if (!requireSupabase()) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    notify("Não foi possível encerrar a sessão.");
    return;
  }

  integrantesCache = [];
  casasCache = [];

  mostrarLogin();
  loginForm.reset();

  notify("Você saiu do sistema.");
}

// ======================================================
// RECUPERAÇÃO DE SENHA
// ======================================================

async function recuperarSenha() {
  if (!requireSupabase()) return;

  const email = document.getElementById("username").value.trim();

  if (!email || !email.includes("@")) {
    notify("Digite seu e-mail no campo de acesso primeiro.");
    return;
  }

  try {
    const { error } = await supabaseClient.auth
      .resetPasswordForEmail(email, {
        redirectTo: window.location.origin +
          window.location.pathname
      });

    if (error) throw error;

    notify(
      "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação."
    );

  } catch (error) {
    console.error(error);
    notify("Erro ao solicitar recuperação: " + error.message);
  }
}

// ======================================================
// WORKSPACE
// ======================================================

function entrarNoWorkspace() {
  loginView.classList.add("hidden");
  inviteView.classList.add("hidden");
  workspaceView.classList.remove("hidden");

  const role = currentProfile.funcao;

  workspaceView.classList.toggle(
    "member-theme",
    role === "integrante"
  );

  const nome = currentProfile.nome_completo || "Integrante";

  document.getElementById("roleLabel").textContent =
    nome + " · " + role;

  document.getElementById("rolePill").textContent =
    role === "administrador"
      ? "Administração"
      : role === "dirigente"
        ? "Dirigência"
        : "Integrante";

  const items = canManageMembers()
    ? adminItems
    : memberItems;

  navMenu.innerHTML = items.map(([key, label, icon]) => `
    <button
      class="nav-button"
      data-page="${key}"
      type="button">
      <span aria-hidden="true">${icon}</span>
      &nbsp;${label}
    </button>
  `).join("");

  navMenu.querySelectorAll(".nav-button").forEach(button => {
    button.addEventListener("click", () => {
      renderPage(button.dataset.page);
    });
  });

  renderPage("overview");
}

// ======================================================
// CASAS
// ======================================================

async function carregarCasas() {
  const { data, error } = await supabaseClient
    .from("casas")
    .select("*")
    .eq("ativa", true)
    .order("nome");

  if (error) throw error;

  casasCache = data || [];

  return casasCache;
}

// ======================================================
// INTEGRANTES
// ======================================================

async function carregarIntegrantes() {
  if (!requireSupabase()) return;

  const container = document.getElementById("membersList");

  if (container) {
    container.innerHTML = "<p>Carregando integrantes...</p>";
  }

  try {
    const [perfisResponse, vinculosResponse] = await Promise.all([
      supabaseClient
        .from("perfis")
        .select("*")
        .order("nome_completo"),

      supabaseClient
        .from("vinculos")
        .select("*")
    ]);

    if (perfisResponse.error) throw perfisResponse.error;
    if (vinculosResponse.error) throw vinculosResponse.error;

    await carregarCasas();

    const vinculos = vinculosResponse.data || [];

    integrantesCache = (perfisResponse.data || []).map(perfil => {
      const vinculosPessoa = vinculos.filter(v =>
        v.perfil_id === perfil.id
      );

      const casasPessoa = vinculosPessoa
        .filter(v => v.ativa)
        .map(v => casasCache.find(c => c.id === v.casa_id))
        .filter(Boolean);

      return {
        ...perfil,
        vinculos: vinculosPessoa,
        casas: casasPessoa
      };
    });

    await renderizarIntegrantes();

  } catch (error) {
    console.error("Erro ao carregar integrantes:", error);

    if (container) {
      container.innerHTML = `
        <section class="panel">
          <h3>Não foi possível carregar os integrantes.</h3>
          <p>${escapeHTML(error.message)}</p>
          <p>Verifique as permissões RLS das tabelas perfis, vinculos e casas.</p>
        </section>
      `;
    }
  }
}

// ======================================================
// FOTOS — SUPABASE STORAGE
// ======================================================

async function obterUrlFoto(caminho) {
  if (!caminho) return null;

  const { data, error } = await supabaseClient.storage
    .from(BUCKET_FOTOS)
    .createSignedUrl(caminho, 3600);

  if (error) {
    console.error("Erro ao gerar URL da foto:", error);
    return null;
  }

  return data.signedUrl;
}

async function enviarFoto(userId) {
  if (!photoToUpload) return null;

  const arquivo = photoToUpload;

  const extensao = arquivo.name.split(".").pop().toLowerCase();

  const extensoesPermitidas = ["jpg", "jpeg", "png", "webp"];

  if (!extensoesPermitidas.includes(extensao)) {
    throw new Error("Formato de foto não permitido.");
  }

  if (!arquivo.type.startsWith("image/")) {
    throw new Error("O arquivo selecionado não é uma imagem.");
  }

  if (arquivo.size > 5 * 1024 * 1024) {
    throw new Error("A foto deve ter no máximo 5 MB.");
  }

  const caminho = `${userId}/${crypto.randomUUID()}.${extensao}`;

  const { error } = await supabaseClient.storage
    .from(BUCKET_FOTOS)
    .upload(caminho, arquivo, {
      cacheControl: "3600",
      upsert: false,
      contentType: arquivo.type
    });

  if (error) throw error;

  return caminho;
}

// ======================================================
// RENDERIZAR INTEGRANTES
// ======================================================

async function renderizarIntegrantes(filtro = "") {
  const container = document.getElementById("membersList");

  if (!container) return;

  const termo = filtro.trim().toLocaleLowerCase("pt-BR");

  const resultados = integrantesCache.filter(p => {
    const nome = (p.nome_completo || "").toLocaleLowerCase("pt-BR");
    const religioso = (p.nome_religioso || "").toLocaleLowerCase("pt-BR");

    return nome.includes(termo) || religioso.includes(termo);
  });

  if (!resultados.length) {
    container.innerHTML = `
      <section class="panel">
        <h3>Nenhum integrante encontrado.</h3>
        <p>Experimente outra pesquisa.</p>
      </section>
    `;
    return;
  }

  const cards = await Promise.all(resultados.map(async p => {
    const fotoUrl = await obterUrlFoto(p.foto_url);

    const foto = fotoUrl
      ? `<img src="${escapeHTML(fotoUrl)}"
          alt="Foto de ${escapeHTML(p.nome_completo)}"
          style="width:64px;height:64px;border-radius:50%;object-fit:cover;">`
      : `<div style="width:64px;height:64px;border-radius:50%;background:var(--surface-secondary,#eee);display:grid;place-items:center;font-size:25px;">♙</div>`;

    const casas = p.casas.length
      ? p.casas.map(c => escapeHTML(c.nome)).join(" · ")
      : "Sem vínculo ativo";

    return `
      <article class="panel" style="margin-bottom:12px;">
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">

          ${foto}

          <div style="flex:1;min-width:140px;">
            <h3>${escapeHTML(p.nome_completo)}</h3>

            <p>${escapeHTML(p.nome_religioso || "Nome religioso não informado")}</p>

            <small>${casas}</small>

            <p>
              <span class="soft-tag">${escapeHTML(p.funcao)}</span>
              <span class="soft-tag">${escapeHTML(p.situacao)}</span>
            </p>
          </div>

          <button
            type="button"
            class="member-edit"
            data-id="${escapeHTML(p.id)}">
            Ver / Editar
          </button>

        </div>
      </article>
    `;
  }));

  container.innerHTML = cards.join("");

  container.querySelectorAll(".member-edit").forEach(button => {
    button.addEventListener("click", () => {
      abrirFormularioIntegrante(button.dataset.id);
    });
  });
}

// ======================================================
// PÁGINA DE INTEGRANTES
// ======================================================

async function abrirIntegrantes() {
  pageContent.innerHTML = `
    <section class="panel">

      <div class="panel-head">
        <h3>Gestão de integrantes</h3>
        <span class="soft-tag">Banco de dados</span>
      </div>

      <p>Consulte os integrantes e seus vínculos com as duas casas.</p>

      <div style="display:flex;gap:10px;flex-wrap:wrap;margin:18px 0;">

        <input
          type="search"
          id="memberSearch"
          placeholder="Pesquisar por nome..."
          style="flex:1;min-width:180px;padding:12px;border-radius:8px;"
        >

        <button type="button" id="inviteMemberButton">
          + Novo convite
        </button>

      </div>

      <div id="membersList">
        <p>Carregando integrantes...</p>
      </div>

    </section>
  `;

  document.getElementById("memberSearch")
    .addEventListener("input", event => {
      renderizarIntegrantes(event.target.value);
    });

  document.getElementById("inviteMemberButton")
    .addEventListener("click", abrirFormularioConvite);

  await carregarIntegrantes();
}

// ======================================================
// CONVITES — ABERTURA DO FORMULÁRIO DE CRIAÇÃO
// ======================================================

async function abrirFormularioConvite() {
  if (!canManageMembers()) {
    notify("Você não tem permissão para criar convites.");
    return;
  }

  const container = document.getElementById("membersList");

  if (!container) return;

  try {
    await carregarCasas();

    if (!casasCache.length) {
      notify("Nenhuma casa ativa foi encontrada.");
      return;
    }

    container.innerHTML = `
      <section class="panel">

        <div class="panel-head">
          <h3>Novo convite</h3>
          <span class="soft-tag">Cadastro de integrante</span>
        </div>

        <p>Preencha os dados da pessoa que receberá o convite.</p>

        <form id="createInviteForm">

          <label>Nome completo *</label>
          <input
            type="text"
            name="nome_convidado"
            required
            maxlength="200"
            placeholder="Nome do convidado"
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >

          <label>Telefone com DDD *</label>
          <input
            type="tel"
            name="telefone"
            required
            placeholder="(11) 99999-9999"
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >

          <label>Casa de vínculo *</label>
          <select
            name="casa_id"
            required
            style="width:100%;padding:12px;margin:7px 0 20px;"
          >
            <option value="">Selecione uma casa</option>

            ${casasCache.map(c => `
              <option value="${escapeHTML(c.id)}">
                ${escapeHTML(c.nome)}
              </option>
            `).join("")}

          </select>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">

            <button type="submit">
              Gerar convite
            </button>

            <button type="button" id="cancelInviteForm">
              Voltar
            </button>

          </div>

        </form>

        <div id="createdInviteResult"></div>

      </section>
    `;

    document.getElementById("createInviteForm")
      .addEventListener("submit", async event => {
        event.preventDefault();
        await criarConvite(event.currentTarget);
      });

    document.getElementById("cancelInviteForm")
      .addEventListener("click", abrirIntegrantes);

  } catch (error) {
    console.error("Erro ao abrir formulário de convite:", error);

    notify("Não foi possível abrir o formulário de convite.");
  }
}

// ======================================================
// CONVITES — CRIAÇÃO
// ======================================================


async function criarConvite(form) {
  if (!requireSupabase()) return;

  const button = form.querySelector('[type="submit"]');
  const resultado = document.getElementById("createdInviteResult");

  const formData = new FormData(form);

  const dados = {
    nome_convidado: String(formData.get("nome_convidado") || "").trim(),
    telefone: String(formData.get("telefone") || "").trim(),
    casa_id: String(formData.get("casa_id") || "").trim()
  };

  if (!dados.nome_convidado || !dados.telefone || !dados.casa_id) {
    notify("Preencha todos os campos.");
    return;
  }

  const digitosTelefone = dados.telefone.replace(/\D/g, "");

  if (![10, 11, 12, 13].includes(digitosTelefone.length)) {
    notify("Informe um telefone válido com DDD.");
    return;
  }

  button.disabled = true;
  button.textContent = "Gerando convite...";

  try {
    // Recuperar a sessão autenticada do administrador
    const {
      data: sessionData,
      error: sessionError
    } = await supabaseClient.auth.getSession();

    if (sessionError) {
      throw new Error("Não foi possível verificar sua sessão.");
    }

    const accessToken = sessionData.session?.access_token;

    if (!accessToken) {
      throw new Error(
        "Sua sessão expirou. Entre novamente no sistema."
      );
    }

    // Enviar o JWT do usuário autenticado
    const { data, error } =
      await supabaseClient.functions.invoke("criar-convite", {
        body: dados,
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

    if (error) {
      console.error("Detalhes da Edge Function:", error);

      let mensagem = error.message;

      if (error.context instanceof Response) {
        try {
          const resposta = await error.context.clone().json();
          mensagem = resposta.erro || resposta.message || mensagem;
        } catch {
          // Mantém a mensagem original quando não houver JSON.
        }
      }

      throw new Error(mensagem);
    }

    if (!data?.sucesso || !data?.convite?.token) {
      throw new Error(
        data?.erro || "A função não retornou um convite válido."
      );
    }

    const convite = data.convite;

    const link = new URL(
      window.location.pathname,
      window.location.origin
    );

    link.searchParams.set("convite", convite.token);

    let telefone = digitosTelefone;

    if (telefone.length === 10 || telefone.length === 11) {
      telefone = "55" + telefone;
    }

    if (telefone.length < 12 || telefone.length > 13) {
      throw new Error("Número de WhatsApp inválido.");
    }

    const mensagem =
      `Olá, ${dados.nome_convidado}!\n\n` +
      `Você recebeu um convite para fazer parte da ` +
      `Ẹgbẹ́ Àṣẹ Ọmọ Ìmọ́lẹ̀ Méjì.\n\n` +
      `Para concluir seu cadastro, acesse o link individual abaixo:\n\n` +
      `${link.toString()}\n\n` +
      `O convite é válido por sete dias.\n\n` +
      `Duas casas. Uma comunidade.`;

    const whatsappUrl =
      `https://wa.me/${telefone}?text=${encodeURIComponent(mensagem)}`;

    const validade = convite.expira_em
      ? formatDate(convite.expira_em.slice(0, 10))
      : "Sete dias após a criação";

    resultado.innerHTML = `
      <div class="panel" style="margin-top:20px;">

        <h3>Convite criado com sucesso!</h3>

        <p>
          O convite de
          <strong>${escapeHTML(convite.nome_convidado)}</strong>
          está pronto para envio.
        </p>

        <p class="muted">
          Validade: ${escapeHTML(validade)}
        </p>

        <a
          href="${escapeHTML(whatsappUrl)}"
          target="_blank"
          rel="noopener noreferrer"
          class="primary-button"
          style="display:inline-block;text-decoration:none;"
        >
          Enviar pelo WhatsApp
        </a>

        <p style="margin-top:15px;">
          <button type="button" id="copyInviteLink">
            Copiar link do convite
          </button>
        </p>

        <button type="button" id="finishInvite">
          Voltar aos integrantes
        </button>

      </div>
    `;

    document.getElementById("copyInviteLink")
      .addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(link.toString());
          notify("Link do convite copiado!");
        } catch (error) {
          console.error(error);
          notify("Não foi possível copiar o link.");
        }
      });

    document.getElementById("finishInvite")
      .addEventListener("click", abrirIntegrantes);

    form.style.display = "none";

    notify("Convite criado com sucesso!");

  } catch (error) {
    console.error("Erro ao criar convite:", error);

    notify(
      "Erro ao criar convite: " +
      (error.message || "Erro desconhecido.")
    );

    button.disabled = false;
    button.textContent = "Gerar convite";
  }
}

// ======================================================
// CONVITES — ABERTURA DO LINK
// ======================================================

function obterTokenConvite() {
  return new URLSearchParams(window.location.search)
    .get("convite");
}

function mostrarFormularioConvite(token) {
  loginView.classList.add("hidden");
  workspaceView.classList.add("hidden");
  inviteView.classList.remove("hidden");

  inviteForm.reset();

  document.getElementById("inviteToken").value = token;

  inviteFeedback.textContent =
    "Convite recebido. Preencha seus dados para continuar.";
}

// ======================================================
// CONVITES — CONCLUSÃO DO CADASTRO
// ======================================================

async function concluirCadastroConvite(form) {
  if (!requireSupabase()) return;

  const button = document.getElementById("inviteSubmitButton");

  const formData = new FormData(form);

  const senha = String(formData.get("senha") || "");
  const confirmarSenha = String(
    formData.get("confirmar_senha") || ""
  );

  if (senha !== confirmarSenha) {
    inviteFeedback.textContent = "As senhas não coincidem.";
    return;
  }

  if (senha.length < 12 || senha.length > 128) {
    inviteFeedback.textContent =
      "A senha deve ter entre 12 e 128 caracteres.";
    return;
  }

  const dados = {
    token: String(formData.get("token") || ""),
    nome_completo: String(formData.get("nome_completo") || "").trim(),
    telefone: String(formData.get("telefone") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    senha
  };

  if (!dados.token) {
    inviteFeedback.textContent =
      "Link de convite inválido. Solicite um novo convite à administração.";
    return;
  }

  button.disabled = true;
  button.textContent = "Finalizando cadastro...";

  inviteFeedback.textContent = "Validando seu convite...";

  try {
    const { data, error } = await supabaseClient.functions.invoke(
      "aceitar-convite",
      {
        body: dados
      }
    );

    if (error) {
      throw new Error(data?.erro || error.message);
    }

    if (!data?.sucesso) {
      throw new Error(
        data?.erro || data?.mensagem ||
        "Não foi possível concluir o cadastro."
      );
    }

    inviteForm.reset();

    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );

    inviteView.classList.add("hidden");
    loginView.classList.remove("hidden");

    notify(
      data.mensagem ||
      "Cadastro realizado! Verifique seu e-mail para confirmar a conta."
    );

  } catch (error) {
    console.error("Erro ao concluir cadastro:", error);

    inviteFeedback.textContent =
      error.message || "Não foi possível concluir seu cadastro.";

  } finally {
    button.disabled = false;
    button.textContent = "Finalizar cadastro";
  }
}

// ======================================================
// EVENTOS DO FORMULÁRIO DE CONVITE
// ======================================================

inviteForm.addEventListener("submit", async event => {
  event.preventDefault();

  await concluirCadastroConvite(event.currentTarget);
});

document.getElementById("backToLoginButton")
  .addEventListener("click", () => {
    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );

    mostrarLogin();
  });

// ======================================================
// FORMULÁRIO DE INTEGRANTE
// ======================================================

async function abrirFormularioIntegrante(id) {
  const container = document.getElementById("membersList");

  if (!container) return;

  const perfil = integrantesCache.find(p => p.id === id);

  if (!perfil) {
    notify("Integrante não encontrado.");
    return;
  }

  if (!canManageMembers() && perfil.id !== currentUser.id) {
    notify("Você não tem permissão para editar este perfil.");
    return;
  }

  try {
    await carregarCasas();

    const vinculosSelecionados = perfil.vinculos
      .filter(v => v.ativa)
      .map(v => v.casa_id);

    const fotoUrl = await obterUrlFoto(perfil.foto_url);

    const podeAlterarFuncao = isAdministrator();

    container.innerHTML = `
      <section class="panel">

        <div class="panel-head">
          <h3>Editar integrante</h3>
          <span class="soft-tag">Ficha cadastral</span>
        </div>

        <form id="memberForm">

          <label>Nome completo *</label>
          <input
            name="nome_completo"
            required
            maxlength="200"
            value="${escapeHTML(perfil.nome_completo)}"
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >

          <label>Nome religioso</label>
          <input
            name="nome_religioso"
            value="${escapeHTML(perfil.nome_religioso || "")}"
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >

          <label>Telefone</label>
          <input
            name="telefone"
            type="tel"
            value="${escapeHTML(perfil.telefone || "")}"
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >

          <label>Data de nascimento</label>
          <input
            name="data_nascimento"
            type="date"
            value="${escapeHTML(perfil.data_nascimento || "")}"
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >

          <label>Foto de perfil (opcional)</label>

          <div style="margin:10px 0;">
            ${fotoUrl
              ? `<img src="${escapeHTML(fotoUrl)}"
                  alt="Foto atual"
                  style="width:90px;height:90px;object-fit:cover;border-radius:50%;">`
              : `<div style="width:90px;height:90px;border-radius:50%;display:grid;place-items:center;background:var(--surface-secondary,#eee);font-size:30px;">♙</div>`
            }
          </div>

          <input
            type="file"
            name="foto"
            id="memberPhoto"
            accept="image/jpeg,image/png,image/webp"
            style="width:100%;padding:10px;margin:7px 0 15px;"
          >

          <label>Função</label>

          <select
            name="funcao"
            ${podeAlterarFuncao ? "" : "disabled"}
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >
            <option value="integrante" ${perfil.funcao === "integrante" ? "selected" : ""}>Integrante</option>
            <option value="dirigente" ${perfil.funcao === "dirigente" ? "selected" : ""}>Dirigente</option>
            <option value="administrador" ${perfil.funcao === "administrador" ? "selected" : ""}>Administrador</option>
          </select>

          <label>Situação</label>

          <select
            name="situacao"
            ${isAdministrator() ? "" : "disabled"}
            style="width:100%;padding:12px;margin:7px 0 15px;"
          >
            <option value="ativo" ${perfil.situacao === "ativo" ? "selected" : ""}>Ativo</option>
            <option value="inativo" ${perfil.situacao === "inativo" ? "selected" : ""}>Inativo</option>
          </select>

          ${canManageMembers() ? `
            <label>Casa(s) de vínculo</label>

            <div style="margin:10px 0 20px;">
              ${casasCache.map(c => `
                <label style="display:flex;align-items:center;gap:10px;margin:12px 0;">
                  <input
                    type="checkbox"
                    name="casas"
                    value="${escapeHTML(c.id)}"
                    ${vinculosSelecionados.includes(c.id) ? "checked" : ""}
                  >
                  ${escapeHTML(c.nome)}
                </label>
              `).join("")}
            </div>
          ` : ""}

          <div style="display:flex;gap:10px;flex-wrap:wrap;">

            <button type="submit">Salvar alterações</button>

            <button type="button" id="cancelMemberForm">
              Voltar
            </button>

          </div>

        </form>
      </section>
    `;

    photoToUpload = null;

    document.getElementById("memberPhoto")
      .addEventListener("change", event => {
        photoToUpload = event.target.files?.[0] || null;
      });

    document.getElementById("cancelMemberForm")
      .addEventListener("click", abrirIntegrantes);

    document.getElementById("memberForm")
      .addEventListener("submit", async event => {
        event.preventDefault();
        await salvarIntegrante(event.currentTarget, id);
      });

  } catch (error) {
    console.error(error);
    notify("Não foi possível abrir o formulário.");
  }
}

// ======================================================
// SALVAR INTEGRANTE
// ======================================================

async function salvarIntegrante(form, id) {
  const submitButton = form.querySelector('[type="submit"]');

  submitButton.disabled = true;
  submitButton.textContent = "Salvando...";

  const formData = new FormData(form);

  const perfilOriginal = integrantesCache.find(p => p.id === id);

  if (!perfilOriginal) {
    notify("Perfil não encontrado.");
    submitButton.disabled = false;
    submitButton.textContent = "Salvar alterações";
    return;
  }

  const dados = {
    nome_completo: formData.get("nome_completo").trim(),
    nome_religioso: formData.get("nome_religioso").trim() || null,
    telefone: formData.get("telefone").trim() || null,
    data_nascimento: formData.get("data_nascimento") || null,
    updated_at: new Date().toISOString()
  };

  if (isAdministrator()) {
    dados.funcao = formData.get("funcao");
    dados.situacao = formData.get("situacao");
  }

  try {
    if (photoToUpload) {
      dados.foto_url = await enviarFoto(id);
    }

    const { error } = await supabaseClient
      .from("perfis")
      .update(dados)
      .eq("id", id);

    if (error) throw error;

    if (canManageMembers()) {
      const casasEscolhidas = formData.getAll("casas");

      const { data: vinculosExistentes, error: vinculoError } =
        await supabaseClient
          .from("vinculos")
          .select("*")
          .eq("perfil_id", id);

      if (vinculoError) throw vinculoError;

      for (const casaId of casasEscolhidas) {
        const existentes = (vinculosExistentes || [])
          .filter(v => v.casa_id === casaId);

        if (existentes.length) {
          const escolhido = existentes[0];

          const { error } = await supabaseClient
            .from("vinculos")
            .update({ ativa: true })
            .eq("id", escolhido.id);

          if (error) throw error;

          for (const duplicado of existentes.slice(1)) {
            const { error: erroDuplicado } = await supabaseClient
              .from("vinculos")
              .update({ ativa: false })
              .eq("id", duplicado.id);

            if (erroDuplicado) throw erroDuplicado;
          }

        } else {
          const { error } = await supabaseClient
            .from("vinculos")
            .insert({
              perfil_id: id,
              casa_id: casaId,
              data_entrada: new Date().toISOString().slice(0, 10),
              ativa: true
            });

          if (error) throw error;
        }
      }

      for (const vinculo of vinculosExistentes || []) {
        if (
          vinculo.ativa &&
          !casasEscolhidas.includes(vinculo.casa_id)
        ) {
          const { error } = await supabaseClient
            .from("vinculos")
            .update({ ativa: false })
            .eq("id", vinculo.id);

          if (error) throw error;
        }
      }
    }

    photoToUpload = null;

    notify("Integrante atualizado com sucesso!");

    if (id === currentUser.id) {
      const { data: perfilAtualizado, error: perfilError } =
        await supabaseClient
          .from("perfis")
          .select("*")
          .eq("id", id)
          .single();

      if (perfilError) throw perfilError;

      currentProfile = perfilAtualizado;

      document.getElementById("roleLabel").textContent =
        currentProfile.nome_completo + " · " + currentProfile.funcao;
    }

    await renderPage("members");

  } catch (error) {
    console.error("Erro ao salvar integrante:", error);

    notify("Erro ao salvar: " + error.message);

    submitButton.disabled = false;
    submitButton.textContent = "Salvar alterações";
  }
}

// ======================================================
// PAINEL ADMINISTRATIVO
// ======================================================

async function contarRegistros(tabela) {
  const { count, error } = await supabaseClient
    .from(tabela)
    .select("*", { count: "exact", head: true });

  if (error) {
    console.error(`Erro em ${tabela}:`, error);
    return null;
  }

  return count ?? 0;
}

async function contarEventosFuturos() {
  const { count, error } = await supabaseClient
    .from("eventos")
    .select("*", { count: "exact", head: true })
    .gte("inicio", new Date().toISOString());

  if (error) {
    console.error(error);
    return null;
  }

  return count ?? 0;
}

async function contarConvitesPendentes() {
  const { count, error } = await supabaseClient
    .from("convites")
    .select("*", { count: "exact", head: true })
    .eq("status", "pendente");

  if (error) {
    console.error(error);
    return null;
  }

  return count ?? 0;
}

async function carregarPainel() {
  const container = document.getElementById("dashboardStats");

  if (!container) return;

  const [integrantes, eventos, convites] = await Promise.all([
    contarRegistros("perfis"),
    contarEventosFuturos(),
    contarConvitesPendentes()
  ]);

  if (!document.getElementById("dashboardStats")) return;

  container.innerHTML = `
    <div class="stat-card">
      <small>Integrantes cadastrados</small>
      <strong>${integrantes === null ? "—" : integrantes}</strong>
    </div>

    <div class="stat-card">
      <small>Próximos eventos</small>
      <strong>${eventos === null ? "—" : eventos}</strong>
    </div>

    <div class="stat-card">
      <small>Convites pendentes</small>
      <strong>${convites === null ? "—" : convites}</strong>
    </div>
  `;
}

// ======================================================
// RENDERIZAÇÃO DE PÁGINAS
// ======================================================

async function renderPage(key) {
  if (!currentProfile) return;

  if (
    !canManageMembers() &&
    ["members", "settings"].includes(key)
  ) {
    notify("Você não tem permissão para acessar esta página.");
    return;
  }

  currentPage = key;

  const admin = canManageMembers();

  const pageTitles = {
    ...titles,
    overview: admin ? "Painel administrativo" : "Minha área",
    events: admin ? "Gestão de eventos" : "Calendário de eventos",
    requests: admin ? "Solicitações recebidas" : "Solicitações à administração"
  };

  pageTitle.textContent = pageTitles[key] || "Ẹgbẹ́ Àṣẹ";

  pageSubtitle.textContent =
    descriptions[key] || descriptions.overview;

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.toggle("active", button.dataset.page === key);
  });

  if (key === "members" && admin) {
    await abrirIntegrantes();
    return;
  }

  if (key === "profile") {
    pageContent.innerHTML = `
      <section class="panel">
        <h3>Meu perfil</h3>
        <p>${escapeHTML(currentProfile.nome_completo)}</p>
        <p>${escapeHTML(currentProfile.nome_religioso || "Nome religioso não informado")}</p>
        <p>${escapeHTML(currentUser.email)}</p>
        <p>${escapeHTML(currentProfile.funcao)}</p>
        <button type="button" id="editMyProfile">Editar meu perfil</button>
      </section>
    `;

    document.getElementById("editMyProfile")
      .addEventListener("click", () => {
        abrirFormularioIntegrante(currentUser.id);
      });

    return;
  }

  if (key === "overview" && admin) {
    

pageContent.innerHTML = `
  <div class="stats" id="dashboardStats">
    <div class="stat-card stat-card-clickable"
         data-dashboard-page="members" tabindex="0" role="button">
      <small>Integrantes cadastrados</small>
      <strong>...</strong>
      <span class="stat-link">Ver integrantes →</span>
    </div>

    <div class="stat-card stat-card-clickable"
         data-dashboard-page="events" tabindex="0" role="button">
      <small>Próximos eventos</small>
      <strong>...</strong>
      <span class="stat-link">Ver calendário →</span>
    </div>

    <div class="stat-card">
      <small>Convites pendentes</small>
      <strong>...</strong>
      <span class="stat-link">Indicador informativo</span>
    </div>
  </div>

  <div class="quick-grid">
    ${card("♙", "Integrantes", "Cadastros e vínculos das duas casas.", "members")}
    ${card("▦", "Eventos", "Organização conjunta das atividades.", "events")}
    ${card("▤", "Comunicados", "Avisos para toda a comunidade.", "notices")}
    ${card("▣", "Biblioteca", "Materiais de estudo.", "library")}
  </div>
`;

carregarPainel();

pageContent.querySelectorAll("[data-dashboard-page]").forEach(element => {
  const navigate = () => renderPage(element.dataset.dashboardPage);

  element.addEventListener("click", navigate);

  element.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      navigate();
    }
  });
});

return;
}

if (key === "overview") {
  pageContent.innerHTML = `
    <div class="quick-grid">
      ${card("▦", "Próximos eventos", "Acompanhe as atividades compartilhadas.", "events")}
      ${card("▤", "Comunicados", "Fique por dentro dos avisos.", "notices")}
      ${card("▣", "Biblioteca", "Acesse materiais de estudo.", "library")}
      ${card("♙", "Meu perfil", "Confira seus dados.", "profile")}
    </div>
  `;

  pageContent.querySelectorAll("[data-dashboard-page]").forEach(element => {
    const navigate = () => renderPage(element.dataset.dashboardPage);

    element.addEventListener("click", navigate);

    element.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        navigate();
      }
    });
  });

  return;
}
    if (key === "events") {
    await renderEventos();
    return;
  }

if (key === "notices") {
  await renderComunicados();
  return;
}
  
  const copy = {
    events: "Aqui ficará o calendário compartilhado, com criação e edição de eventos e confirmação de presença sem exigir justificativa.",
    notices: "Aqui ficará o mural de comunicados, com publicação para toda a comunidade ou públicos selecionados.",
    requests: "Aqui ficará a caixa de entrada das solicitações, com acompanhamento de status e histórico.",
    library: "A biblioteca será organizada por categorias, respeitando os acessos autorizados.",
    settings: "Aqui serão configurados os acessos, segurança e preferências do PWA."
  };

  pageContent.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h3>${escapeHTML(pageTitles[key] || "Ẹgbẹ́ Àṣẹ")}</h3>
        <span class="soft-tag">Próxima etapa</span>
      </div>

      <p>${escapeHTML(copy[key] || "Este espaço será desenvolvido na próxima etapa.")}</p>
    </section>
  `;
}

// ======================================================
// LOGIN — EVENTOS
// ======================================================

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  await login(email, password);
});

// ======================================================
// SAIR
// ======================================================

document.getElementById("logoutButton")
  .addEventListener("click", logout);

// ======================================================
// RECUPERAÇÃO DE SENHA
// ======================================================

document.getElementById("forgotButton")
  .addEventListener("click", recuperarSenha);

// ======================================================
// INICIALIZAÇÃO E SESSÃO PERSISTENTE
// ======================================================

async function inicializarAplicacao() {
  if (!requireSupabase()) {
    notify("Verifique a biblioteca do Supabase.");
    return;
  }

  const tokenConvite = obterTokenConvite();

  if (tokenConvite) {
    mostrarFormularioConvite(tokenConvite);
  } else {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
      console.error(error);
      mostrarLogin();
    } else if (data.session?.user) {
      await carregarSessao(data.session.user);
    } else {
      mostrarLogin();
    }
  }

  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") {
      mostrarLogin();
    }

    if (event === "PASSWORD_RECOVERY") {
      notify("Defina sua nova senha após a recuperação.");
    }
  });
}

// ======================================================
// SERVICE WORKER
// ======================================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./service-worker.js")
      .catch(error => {
        console.error("Erro no Service Worker:", error);
      });
  });
}


async function renderEventos() {
  const admin = canManageMembers();

  pageContent.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h3>Gestão de eventos</h3>
          <p>Calendário da Ẹgbẹ́ Àṣẹ Ọmọ Ìmọ́lẹ̀ Méjì</p>
        </div>
        ${admin ? `
          <button type="button" id="novoEventoBtn">
            + Novo evento
          </button>
        ` : ""}
      </div>

      <section class="panel" id="calendarioEventos">
        <div class="panel-head">
          <button type="button" id="mesAnterior">‹</button>
          <h3 id="tituloMes"></h3>
          <button type="button" id="proximoMes">›</button>
        </div>
        <div class="calendario-grid" id="gradeCalendario"></div>
        <p class="soft-tag">Dias destacados possuem eventos.</p>
      </section>

      <section class="panel" id="eventosDia">
        <h3>Eventos do dia</h3>
        <p>Selecione uma data no calendário.</p>
      </section>

      <div id="formEventoContainer"></div>

      <section>
        <h3>Todos os eventos</h3>
        <div id="listaEventos">
          <p>Carregando eventos...</p>
        </div>
      </section>
    </section>
  `;

  if (!supabaseClient) {
    notify("Conexão com Supabase indisponível.");
    return;
  }

  const formContainer = document.getElementById("formEventoContainer");
  const lista = document.getElementById("listaEventos");
  const grade = document.getElementById("gradeCalendario");
  const tituloMes = document.getElementById("tituloMes");
  const eventosDia = document.getElementById("eventosDia");

  let eventosCarregados = [];
  let participacoes = [];
  let perfis = [];
  let contagens = {};
  let mesAtual = new Date();
  mesAtual.setDate(1);

  const hoje = new Date();

  let diaSelecionado = [
    hoje.getFullYear(),
    String(hoje.getMonth() + 1).padStart(2, "0"),
    String(hoje.getDate()).padStart(2, "0")
  ].join("-");

  function chaveData(data) {
    const d = new Date(data);

    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  }

  function formatarData(data) {
    if (!data) return "Não informado";

    return new Date(data).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short"
    });
  }

  function formatarHora(data) {
    return new Date(data).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function dataLocal(data) {
    if (!data) return "";

    const d = new Date(data);
    const offset = d.getTimezoneOffset() * 60000;

    return new Date(d.getTime() - offset)
      .toISOString()
      .slice(0, 16);
  }

  function mostrarFormulario(evento = null) {
    if (!admin) return;

    formContainer.innerHTML = `
      <section class="panel">
        <h3>${evento ? "Editar evento" : "Novo evento"}</h3>

        <form id="formEvento">
          <input
            type="text"
            id="eventoTitulo"
            placeholder="Nome do evento"
            value="${escapeHTML(evento?.titulo || "")}"
            required
          >

          <textarea
            id="eventoDescricao"
            placeholder="Descrição do evento"
          >${escapeHTML(evento?.descricao || "")}</textarea>

          <input
            type="text"
            id="eventoLocal"
            placeholder="Local do evento"
            value="${escapeHTML(evento?.local || "")}"
          >

          <label>Início</label>
          <input
            type="datetime-local"
            id="eventoInicio"
            value="${dataLocal(evento?.inicio)}"
            required
          >

          <label>Término</label>
          <input
            type="datetime-local"
            id="eventoTermino"
            value="${dataLocal(evento?.termino)}"
          >

          <label>Status</label>
          <select id="eventoStatus">
            <option value="agendado"
              ${evento?.status === "agendado" || !evento ? "selected" : ""}>
              Agendado
            </option>

            <option value="cancelado"
              ${evento?.status === "cancelado" ? "selected" : ""}>
              Cancelado
            </option>

            <option value="concluido"
              ${evento?.status === "concluido" ? "selected" : ""}>
              Concluído
            </option>
          </select>

          <div class="form-actions">
            <button type="submit">
              ${evento ? "Salvar alterações" : "Cadastrar evento"}
            </button>

            <button type="button" id="cancelarFormEvento">
              Cancelar
            </button>
          </div>
        </form>
      </section>
    `;

    document.getElementById("cancelarFormEvento")
      .addEventListener("click", () => {
        formContainer.innerHTML = "";
      });

    document.getElementById("formEvento")
      .addEventListener("submit", async e => {
        e.preventDefault();

        const inicio = document.getElementById("eventoInicio").value;
        const termino = document.getElementById("eventoTermino").value;

        if (termino && new Date(termino) < new Date(inicio)) {
          notify("O término não pode ser anterior ao início.");
          return;
        }

        const dados = {
          titulo: document.getElementById("eventoTitulo").value.trim(),
          descricao: document.getElementById("eventoDescricao").value.trim() || null,
          local: document.getElementById("eventoLocal").value.trim() || null,
          inicio: new Date(inicio).toISOString(),
          termino: termino ? new Date(termino).toISOString() : null,
          status: document.getElementById("eventoStatus").value,
          updated_at: new Date().toISOString()
        };

        if (!dados.titulo) {
          notify("Informe o título do evento.");
          return;
        }

        let resultado;

        if (evento) {
          resultado = await supabaseClient
            .from("eventos")
            .update(dados)
            .eq("id", evento.id);
        } else {
          dados.criado_por = currentUser.id;

          resultado = await supabaseClient
            .from("eventos")
            .insert(dados);
        }

        if (resultado.error) {
          console.error("Erro ao salvar evento:", resultado.error);
          notify("Não foi possível salvar o evento.");
          return;
        }

        notify(evento ? "Evento atualizado!" : "Evento cadastrado!");

        formContainer.innerHTML = "";
        await carregarEventos();
      });
  }

  function renderEventosDoDia() {
    const encontrados = eventosCarregados.filter(
      evento => chaveData(evento.inicio) === diaSelecionado
    );

    const [ano, mes, dia] = diaSelecionado.split("-").map(Number);

    const dataFormatada = new Date(ano, mes - 1, dia)
      .toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric"
      });

    eventosDia.innerHTML = `
      <h3>Eventos do dia</h3>
      <p><strong>${dataFormatada}</strong></p>

      ${
        encontrados.length
          ? encontrados.map(evento => `
              <div class="evento-dia-item">
                <strong>${formatarHora(evento.inicio)}</strong>
                — ${escapeHTML(evento.titulo)}
                <span class="soft-tag">
                  ${escapeHTML(evento.status)}
                </span>
              </div>
            `).join("")
          : "<p>Nenhum evento cadastrado para esta data.</p>"
      }
    `;
  }

  function renderCalendario() {
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();

    tituloMes.textContent = new Date(ano, mes, 1)
      .toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric"
      });

    const primeiroDia = new Date(ano, mes, 1).getDay();
    const totalDias = new Date(ano, mes + 1, 0).getDate();

    const nomesDias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

    let html = nomesDias.map(nome => `
      <div class="calendario-semana">${nome}</div>
    `).join("");

    for (let i = 0; i < primeiroDia; i++) {
      html += `<div class="calendario-vazio"></div>`;
    }

    for (let dia = 1; dia <= totalDias; dia++) {
      const chave = [
        ano,
        String(mes + 1).padStart(2, "0"),
        String(dia).padStart(2, "0")
      ].join("-");

      const eventosDoDia = eventosCarregados.filter(
        evento =>
          chaveData(evento.inicio) === chave &&
          evento.status !== "cancelado"
      );

      const temEvento = eventosDoDia.length > 0;
      const selecionado = chave === diaSelecionado;
      const ehHoje = chave === chaveData(hoje);

      html += `
        <button
          type="button"
          class="calendario-dia
            ${temEvento ? "tem-evento" : ""}
            ${selecionado ? "dia-selecionado" : ""}
            ${ehHoje ? "dia-hoje" : ""}"
          data-data="${chave}"
          aria-label="${dia} de ${tituloMes.textContent}${temEvento ? ", possui evento" : ""}"
        >
          <span>${dia}</span>
          ${temEvento ? `
            <small>${eventosDoDia.length} evento${eventosDoDia.length > 1 ? "s" : ""}</small>
          ` : ""}
        </button>
      `;
    }

    grade.innerHTML = html;

    grade.querySelectorAll(".calendario-dia").forEach(botao => {
      botao.addEventListener("click", () => {
        diaSelecionado = botao.dataset.data;
        renderCalendario();
        renderEventosDoDia();
      });
    });
  }

  function gerarGrafico(confirmados, ausencias) {
    const total = confirmados + ausencias;

    const percentual = total > 0
      ? (confirmados / total) * 100
      : 0;

    const fundo = total > 0
      ? `conic-gradient(#2585D8 0% ${percentual}%, #DF5151 ${percentual}% 100%)`
      : "#d1d5db";

    return `
      <div class="evento-grafico">
        <div
          class="grafico-circular"
          style="background: ${fundo};"
          role="img"
          aria-label="${confirmados} confirmados e ${ausencias} ausências"
        >
          <div class="grafico-centro">
            <strong>${total}</strong>
            <small>respostas</small>
          </div>
        </div>

        <div class="grafico-legenda">
          <p>
            <span class="legenda-cor azul"></span>
            <strong>${confirmados}</strong>
            Confirmados
          </p>

          <p>
            <span class="legenda-cor vermelho"></span>
            <strong>${ausencias}</strong>
            Não poderão comparecer
          </p>

          <small>${percentual.toFixed(1).replace(".", ",")}% de presença</small>
        </div>
      </div>
    `;
  }

  function nomeIntegrante(id) {
    const perfil = perfis.find(p => p.id === id);

    return perfil?.nome_religioso ||
      perfil?.nome_completo ||
      "Integrante";
  }

  async function carregarEventos() {
    lista.innerHTML = "<p>Carregando eventos...</p>";

    const { data: eventos, error } = await supabaseClient
      .from("eventos")
      .select("*")
      .order("inicio", { ascending: true });

    if (error) {
      console.error("Erro ao consultar eventos:", error);
      lista.innerHTML = "<p>Erro ao carregar eventos.</p>";
      return;
    }

    eventosCarregados = eventos || [];

    if (eventosCarregados.length === 0) {
      participacoes = [];
      perfis = [];
      contagens = {};

      lista.innerHTML = "<p>Nenhum evento cadastrado.</p>";

      renderCalendario();
      renderEventosDoDia();
      return;
    }

    // Cada integrante consulta somente suas próprias respostas.
    let consultaParticipacoes = supabaseClient
      .from("evento_participantes")
      .select("evento_id, usuario_id, resposta");

    if (!admin) {
      consultaParticipacoes = consultaParticipacoes
        .eq("usuario_id", currentUser.id);
    }

    const { data: respostas, error: erroRespostas } =
      await consultaParticipacoes;

    if (erroRespostas) {
      console.error("Erro ao consultar respostas:", erroRespostas);
      lista.innerHTML = "<p>Erro ao carregar suas respostas.</p>";
      return;
    }

    participacoes = respostas || [];

    // A administração pode consultar os nomes dos participantes.
    perfis = [];

    if (admin) {
      const ids = [...new Set(
        participacoes.map(p => p.usuario_id)
      )];

      if (ids.length > 0) {
        const { data, error: erroPerfis } = await supabaseClient
          .from("perfis")
          .select("id, nome_completo, nome_religioso")
          .in("id", ids);

        if (erroPerfis) {
          console.error("Erro ao consultar perfis:", erroPerfis);
        } else {
          perfis = data || [];
        }
      }
    }

    // Contagem segura pelo RPC para cada evento.
    const resultadosContagem = await Promise.all(
      eventosCarregados.map(async evento => {
        const { data, error } = await supabaseClient.rpc(
          "contagem_participantes_evento",
          { p_evento_id: evento.id }
        );

        if (error) {
          console.error(
            "Erro ao contar participantes:",
            evento.id,
            error
          );

          return {
            id: evento.id,
            confirmados: 0,
            nao_vai: 0
          };
        }

        const resultado = Array.isArray(data) ? data[0] : data;

        return {
          id: evento.id,
          confirmados: Number(resultado?.confirmados || 0),
          nao_vai: Number(resultado?.nao_vai || 0)
        };
      })
    );

    contagens = {};

    resultadosContagem.forEach(item => {
      contagens[item.id] = item;
    });

    renderCalendario();
    renderEventosDoDia();

    eventosCarregados.sort((a, b) => {
      const aPassado = new Date(a.inicio) < new Date();
      const bPassado = new Date(b.inicio) < new Date();

      if (aPassado !== bPassado) {
        return aPassado ? 1 : -1;
      }

      return aPassado
        ? new Date(b.inicio) - new Date(a.inicio)
        : new Date(a.inicio) - new Date(b.inicio);
    });

    lista.innerHTML = eventosCarregados.map(evento => {
      const contagem = contagens[evento.id] || {
        confirmados: 0,
        nao_vai: 0
      };

      const minhaResposta = participacoes.find(
        p => p.evento_id === evento.id &&
          p.usuario_id === currentUser.id
      );

      const podeResponder = evento.status === "agendado";

      const confirmados = participacoes.filter(
        p => p.evento_id === evento.id &&
          p.resposta === "confirmado"
      );

      const ausencias = participacoes.filter(
        p => p.evento_id === evento.id &&
          p.resposta === "nao_vai"
      );

      return `
        <article class="panel evento-card">

          <div class="panel-head">
            <h3>${escapeHTML(evento.titulo)}</h3>

            <span class="soft-tag">
              ${escapeHTML(evento.status)}
            </span>
          </div>

          ${evento.descricao
            ? `<p>${escapeHTML(evento.descricao)}</p>`
            : ""}

          <p>
            <strong>Local:</strong>
            ${escapeHTML(evento.local || "A definir")}
          </p>

          <p>
            <strong>Início:</strong>
            ${formatarData(evento.inicio)}
          </p>

          <p>
            <strong>Término:</strong>
            ${formatarData(evento.termino)}
          </p>

          <h4>Participação</h4>

          ${gerarGrafico(
            contagem.confirmados,
            contagem.nao_vai
          )}

          ${podeResponder ? `
            <div class="evento-resposta">
              <p>
                <strong>Sua resposta:</strong>
                ${
                  minhaResposta?.resposta === "confirmado"
                    ? "Presença confirmada"
                    : minhaResposta?.resposta === "nao_vai"
                      ? "Não poderá comparecer"
                      : "Ainda não respondeu"
                }
              </p>

              <button
                type="button"
                class="responderEventoBtn"
                data-id="${escapeHTML(evento.id)}"
                data-resposta="confirmado"
              >
                Confirmar presença
              </button>

              <button
                type="button"
                class="responderEventoBtn"
                data-id="${escapeHTML(evento.id)}"
                data-resposta="nao_vai"
              >
                Não poderei comparecer
              </button>
            </div>
          ` : ""}

          ${admin ? `
            <div class="evento-lista-participantes">
              <h4>Confirmados</h4>

              ${
                confirmados.length
                  ? `<ul>${confirmados.map(p =>
                      `<li>${escapeHTML(nomeIntegrante(p.usuario_id))}</li>`
                    ).join("")}</ul>`
                  : "<p>Nenhuma confirmação ainda.</p>"
              }

              <h4>Ausências</h4>

              ${
                ausencias.length
                  ? `<ul>${ausencias.map(p =>
                      `<li>${escapeHTML(nomeIntegrante(p.usuario_id))}</li>`
                    ).join("")}</ul>`
                  : "<p>Nenhuma ausência informada.</p>"
              }
            </div>

            <button
              type="button"
              class="editarEventoBtn"
              data-id="${escapeHTML(evento.id)}"
            >
              Editar evento
            </button>
          ` : ""}

        </article>
      `;
    }).join("");

    lista.querySelectorAll(".responderEventoBtn").forEach(botao => {
      botao.addEventListener("click", async () => {
        const eventoId = botao.dataset.id;
        const resposta = botao.dataset.resposta;

        const botoes = lista.querySelectorAll(
          `.responderEventoBtn[data-id="${eventoId}"]`
        );

        botoes.forEach(b => b.disabled = true);

        const { error } = await supabaseClient
          .from("evento_participantes")
          .upsert({
            evento_id: eventoId,
            usuario_id: currentUser.id,
            resposta,
            updated_at: new Date().toISOString()
          }, {
            onConflict: "evento_id,usuario_id"
          });

        if (error) {
          console.error("Erro ao registrar resposta:", error);
          notify("Não foi possível registrar sua resposta.");
          botoes.forEach(b => b.disabled = false);
          return;
        }

        notify(
          resposta === "confirmado"
            ? "Presença confirmada!"
            : "Ausência registrada!"
        );

        await carregarEventos();
      });
    });

    lista.querySelectorAll(".editarEventoBtn").forEach(botao => {
      botao.addEventListener("click", () => {
        const evento = eventosCarregados.find(
          item => item.id === botao.dataset.id
        );

        if (evento) mostrarFormulario(evento);
      });
    });
  }

  document.getElementById("mesAnterior")
    .addEventListener("click", () => {
      mesAtual.setMonth(mesAtual.getMonth() - 1);
      diaSelecionado = chaveData(
        new Date(mesAtual.getFullYear(), mesAtual.getMonth(), 1)
      );
      renderCalendario();
      renderEventosDoDia();
    });

  document.getElementById("proximoMes")
    .addEventListener("click", () => {
      mesAtual.setMonth(mesAtual.getMonth() + 1);
      diaSelecionado = chaveData(
        new Date(mesAtual.getFullYear(), mesAtual.getMonth(), 1)
      );
      renderCalendario();
      renderEventosDoDia();
    });

  if (admin) {
    document.getElementById("novoEventoBtn")
      .addEventListener("click", () => mostrarFormulario());
  }

  await carregarEventos();
}


async function renderComunicados() {
  const admin = canManageMembers();

  pageContent.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h3>Mural de comunicados</h3>
          <p>Informações oficiais da nossa comunidade.</p>
        </div>

        ${admin ? `
          <button type="button" id="novoComunicadoBtn">
            + Novo comunicado
          </button>
        ` : ""}
      </div>

      <div id="formComunicadoContainer"></div>

      <div id="listaComunicados">
        <p>Carregando comunicados...</p>
      </div>
    </section>
  `;

  if (!supabaseClient) {
    notify("Conexão com Supabase indisponível.");
    return;
  }

  const formContainer = document.getElementById(
    "formComunicadoContainer"
  );

  const lista = document.getElementById(
    "listaComunicados"
  );

  let comunicadosCarregados = [];

  function formatarData(data) {
    if (!data) return "Data não informada";

    return new Date(data).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short"
    });
  }

  function ordenarComunicados(comunicados) {
    return [...comunicados].sort((a, b) => {
      if (Boolean(a.fixado) !== Boolean(b.fixado)) {
        return a.fixado ? -1 : 1;
      }

      if (Boolean(a.importante) !== Boolean(b.importante)) {
        return a.importante ? -1 : 1;
      }

      const dataA = new Date(
        a.publicado_em || a.created_at || 0
      );

      const dataB = new Date(
        b.publicado_em || b.created_at || 0
      );

      return dataB - dataA;
    });
  }

  function mostrarFormulario(comunicado = null) {
    if (!admin) return;

    formContainer.innerHTML = `
      <section class="panel">
        <h3>
          ${comunicado ? "Editar comunicado" : "Novo comunicado"}
        </h3>

        <form id="formComunicado">

          <label for="comunicadoTitulo">Título</label>

          <input
            type="text"
            id="comunicadoTitulo"
            maxlength="180"
            placeholder="Título do comunicado"
            value="${escapeHTML(comunicado?.titulo || "")}"
            required
          >

          <label for="comunicadoConteudo">Conteúdo</label>

          <textarea
            id="comunicadoConteudo"
            rows="7"
            placeholder="Escreva o comunicado..."
            required
          >${escapeHTML(comunicado?.conteudo || "")}</textarea>

          <div class="form-options">

            <label>
              <input
                type="checkbox"
                id="comunicadoImportante"
                ${comunicado?.importante ? "checked" : ""}
              >
              Marcar como importante
            </label>

            <label>
              <input
                type="checkbox"
                id="comunicadoFixado"
                ${comunicado?.fixado ? "checked" : ""}
              >
              Fixar no mural
            </label>

            <label>
              <input
                type="checkbox"
                id="comunicadoPublicado"
                ${comunicado?.publicado ? "checked" : ""}
              >
              Publicar comunicado
            </label>

          </div>

          <div class="form-actions">

            <button type="submit">
              ${comunicado ? "Salvar alterações" : "Salvar comunicado"}
            </button>

            <button type="button" id="cancelarComunicadoBtn">
              Cancelar
            </button>

          </div>

        </form>
      </section>
    `;

    document.getElementById("cancelarComunicadoBtn")
      .addEventListener("click", () => {
        formContainer.innerHTML = "";
      });

    document.getElementById("formComunicado")
      .addEventListener("submit", async e => {
        e.preventDefault();

        const titulo = document
          .getElementById("comunicadoTitulo")
          .value.trim();

        const conteudo = document
          .getElementById("comunicadoConteudo")
          .value.trim();

        const publicado = document
          .getElementById("comunicadoPublicado")
          .checked;

        if (!titulo || !conteudo) {
          notify("Preencha o título e o conteúdo.");
          return;
        }

        const dados = {
          titulo,
          conteudo,
          importante: document
            .getElementById("comunicadoImportante")
            .checked,

          fixado: document
            .getElementById("comunicadoFixado")
            .checked,

          publicado,

          publicado_em: publicado
            ? (
                comunicado?.publicado &&
                comunicado.publicado_em
                  ? comunicado.publicado_em
                  : new Date().toISOString()
              )
            : null,

          updated_at: new Date().toISOString()
        };

        let resultado;

        if (comunicado) {
          resultado = await supabaseClient
            .from("comunicados")
            .update(dados)
            .eq("id", comunicado.id);
        } else {
          dados.criado_por = currentUser.id;

          resultado = await supabaseClient
            .from("comunicados")
            .insert(dados);
        }

        if (resultado.error) {
          console.error(
            "Erro ao salvar comunicado:",
            resultado.error
          );

          notify("Não foi possível salvar o comunicado.");
          return;
        }

        notify(
          comunicado
            ? "Comunicado atualizado!"
            : publicado
              ? "Comunicado publicado!"
              : "Rascunho salvo!"
        );

        formContainer.innerHTML = "";

        await carregarComunicados();
      });
  }

  function renderLista() {
    const comunicados = ordenarComunicados(
      comunicadosCarregados
    );

    if (!comunicados.length) {
      lista.innerHTML = `
        <section class="panel">
          <p>
            ${admin
              ? "Nenhum comunicado cadastrado."
              : "Nenhum comunicado publicado no momento."}
          </p>
        </section>
      `;

      return;
    }

    lista.innerHTML = comunicados.map(comunicado => `
      <article class="panel comunicado-card">

        <div class="panel-head">
          <h3>${escapeHTML(comunicado.titulo)}</h3>

          <div class="comunicado-etiquetas">

            ${comunicado.fixado ? `
              <span class="soft-tag">📌 Fixado</span>
            ` : ""}

            ${comunicado.importante ? `
              <span class="soft-tag">⚠ Importante</span>
            ` : ""}

            ${admin ? `
              <span class="soft-tag">
                ${comunicado.publicado
                  ? "Publicado"
                  : "Rascunho"}
              </span>
            ` : ""}

          </div>
        </div>

        <div class="comunicado-conteudo">
          ${escapeHTML(comunicado.conteudo).replace(/\n/g, "<br>")}
        </div>

        <small class="soft-tag">
          ${comunicado.publicado
            ? "Publicado em: " +
              formatarData(comunicado.publicado_em)
            : "Criado em: " +
              formatarData(comunicado.created_at)}
        </small>

        ${admin ? `
          <div class="form-actions">

            <button
              type="button"
              class="editarComunicadoBtn"
              data-id="${escapeHTML(comunicado.id)}"
            >
              Editar
            </button>

            <button
              type="button"
              class="publicarComunicadoBtn"
              data-id="${escapeHTML(comunicado.id)}"
            >
              ${comunicado.publicado
                ? "Retirar publicação"
                : "Publicar"}
            </button>

            <button
              type="button"
              class="fixarComunicadoBtn"
              data-id="${escapeHTML(comunicado.id)}"
            >
              ${comunicado.fixado
                ? "Desafixar"
                : "Fixar"}
            </button>

            <button
              type="button"
              class="excluirComunicadoBtn"
              data-id="${escapeHTML(comunicado.id)}"
            >
              Excluir
            </button>

          </div>
        ` : ""}

      </article>
    `).join("");

    if (!admin) return;

    lista.querySelectorAll(".editarComunicadoBtn")
      .forEach(botao => {
        botao.addEventListener("click", () => {
          const comunicado = comunicadosCarregados.find(
            item => item.id === botao.dataset.id
          );

          if (comunicado) {
            mostrarFormulario(comunicado);
            formContainer.scrollIntoView({
              behavior: "smooth",
              block: "start"
            });
          }
        });
      });

    lista.querySelectorAll(".publicarComunicadoBtn")
      .forEach(botao => {
        botao.addEventListener("click", async () => {
          const comunicado = comunicadosCarregados.find(
            item => item.id === botao.dataset.id
          );

          if (!comunicado) return;

          const publicar = !comunicado.publicado;

          const dados = {
            publicado: publicar,
            publicado_em: publicar
              ? new Date().toISOString()
              : null,
            updated_at: new Date().toISOString()
          };

          botao.disabled = true;

          const { error } = await supabaseClient
            .from("comunicados")
            .update(dados)
            .eq("id", comunicado.id);

          if (error) {
            console.error("Erro ao alterar publicação:", error);
            notify("Não foi possível alterar a publicação.");
            botao.disabled = false;
            return;
          }

          notify(
            publicar
              ? "Comunicado publicado!"
              : "Publicação retirada!"
          );

          await carregarComunicados();
        });
      });

    lista.querySelectorAll(".fixarComunicadoBtn")
      .forEach(botao => {
        botao.addEventListener("click", async () => {
          const comunicado = comunicadosCarregados.find(
            item => item.id === botao.dataset.id
          );

          if (!comunicado) return;

          botao.disabled = true;

          const { error } = await supabaseClient
            .from("comunicados")
            .update({
              fixado: !comunicado.fixado,
              updated_at: new Date().toISOString()
            })
            .eq("id", comunicado.id);

          if (error) {
            console.error("Erro ao fixar comunicado:", error);
            notify("Não foi possível alterar o destaque.");
            botao.disabled = false;
            return;
          }

          notify(
            comunicado.fixado
              ? "Comunicado desafixado."
              : "Comunicado fixado!"
          );

          await carregarComunicados();
        });
      });

    lista.querySelectorAll(".excluirComunicadoBtn")
      .forEach(botao => {
        botao.addEventListener("click", async () => {
          const comunicado = comunicadosCarregados.find(
            item => item.id === botao.dataset.id
          );

          if (!comunicado) return;

          if (!confirm(
            `Deseja realmente excluir "${comunicado.titulo}"?`
          )) return;

          botao.disabled = true;

          const { error } = await supabaseClient
            .from("comunicados")
            .delete()
            .eq("id", comunicado.id);

          if (error) {
            console.error("Erro ao excluir comunicado:", error);
            notify("Não foi possível excluir o comunicado.");
            botao.disabled = false;
            return;
          }

          notify("Comunicado excluído!");

          await carregarComunicados();
        });
      });
  }

  async function carregarComunicados() {
    lista.innerHTML = "<p>Carregando comunicados...</p>";

    let consulta = supabaseClient
      .from("comunicados")
      .select("*");

    if (!admin) {
      consulta = consulta.eq("publicado", true);
    }

    const { data, error } = await consulta;

    if (error) {
      console.error("Erro ao carregar comunicados:", error);

      lista.innerHTML = `
        <p>Não foi possível carregar os comunicados.</p>
      `;

      return;
    }

    comunicadosCarregados = data || [];

    renderLista();
  }

  if (admin) {
    document.getElementById("novoComunicadoBtn")
      .addEventListener("click", () => {
        mostrarFormulario();

        formContainer.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });
  }

  await carregarComunicados();
}

// ======================================================
// INICIAR
// ======================================================

inicializarAplicacao();
