const root = document.querySelector('#app');
const TOKEN_KEY = 'foco.todo.token';
let token = localStorage.getItem(TOKEN_KEY);
let filter = 'all';
let tasks = [];
let authMode = 'login';
let notice = '';
let editingId = null;

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token) logout(false);
    throw new Error(data.error || 'Não foi possível concluir a solicitação.');
  }
  return data;
}

function showNotice(message, kind = 'error') {
  const box = document.querySelector('#notice');
  if (!box) return;
  box.textContent = message;
  box.className = `notice ${kind}`;
  box.hidden = !message;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function renderAuth() {
  root.innerHTML = `
    <section class="auth-layout">
      <div class="auth-brand">
        <a class="brand" href="#" aria-label="Foco, início"><span class="brand-mark">f</span> foco<span class="brand-dot">.</span></a>
        <div class="auth-intro">
          <span class="eyebrow">MENOS RUÍDO. MAIS REALIZAÇÃO.</span>
          <h1>Um passo de cada vez.<br><em>Você chega lá.</em></h1>
          <p>Organize suas tarefas, acompanhe seu progresso e mantenha o foco no que importa.</p>
          <div class="motif" aria-hidden="true"><span>✓</span><span>✳</span><span>↗</span></div>
        </div>
        <p class="brand-foot">Seu espaço para fazer acontecer.</p>
      </div>
      <section class="auth-panel">
        <div class="auth-card">
          <div class="mobile-brand"><a class="brand" href="#"><span class="brand-mark">f</span> foco<span class="brand-dot">.</span></a></div>
          <span class="eyebrow">BEM-VINDO(A)</span>
          <h2>${authMode === 'login' ? 'Entre na sua conta' : 'Crie sua conta'}</h2>
          <p class="auth-subtitle">${authMode === 'login' ? 'Que bom ter você de volta.' : 'Comece a organizar seus dias hoje.'}</p>
          <div id="notice" class="notice" role="alert" hidden></div>
          <form id="auth-form" class="form-stack">
            ${authMode === 'register' ? '<label>Seu nome<input name="name" type="text" autocomplete="name" placeholder="Como podemos te chamar?" required maxlength="100"></label>' : ''}
            <label>E-mail<input name="email" type="email" autocomplete="email" placeholder="voce@exemplo.com" required></label>
            <label>Senha<input name="password" type="password" autocomplete="${authMode === 'login' ? 'current-password' : 'new-password'}" placeholder="${authMode === 'login' ? 'Sua senha' : 'Pelo menos 6 caracteres'}" minlength="6" required></label>
            <button class="button primary full" type="submit">${authMode === 'login' ? 'Entrar' : 'Criar conta'} <span aria-hidden="true">→</span></button>
          </form>
          <p class="auth-switch">${authMode === 'login' ? 'Ainda não tem uma conta?' : 'Já tem uma conta?'} <button id="switch-auth" class="text-button">${authMode === 'login' ? 'Cadastre-se' : 'Entrar'}</button></p>
        </div>
      </section>
    </section>`;
  document.querySelector('#auth-form').addEventListener('submit', submitAuth);
  document.querySelector('#switch-auth').addEventListener('click', () => {
    authMode = authMode === 'login' ? 'register' : 'login';
    renderAuth();
  });
  if (notice) showNotice(notice);
}

async function submitAuth(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Aguarde…';
  try {
    if (authMode === 'register') {
      await api('/auth/register', { method: 'POST', body: JSON.stringify(values) });
      authMode = 'login';
      notice = 'Conta criada! Entre com seu e-mail e senha.';
      renderAuth();
    } else {
      const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(values) });
      token = result.token;
      localStorage.setItem(TOKEN_KEY, token);
      notice = '';
      await loadTasks();
    }
  } catch (error) {
    showNotice(error.message);
    button.disabled = false;
    button.innerHTML = `${authMode === 'login' ? 'Entrar' : 'Criar conta'} <span aria-hidden="true">→</span>`;
  }
}

function logout(render = true) {
  token = null;
  tasks = [];
  localStorage.removeItem(TOKEN_KEY);
  if (render) renderAuth();
}

function filteredTasks() {
  if (filter === 'active') return tasks.filter((task) => !task.completed);
  if (filter === 'completed') return tasks.filter((task) => task.completed);
  return tasks;
}

function formatDate(value) {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(new Date(value));
}

function taskMarkup(task) {
  const editForm = editingId === task.id ? `
    <form class="edit-form" data-edit-form="${task.id}">
      <label>Título<input name="title" maxlength="100" required value="${escapeHTML(task.title)}"></label>
      <label>Descrição<textarea name="description" rows="2">${escapeHTML(task.description || '')}</textarea></label>
      <div class="edit-actions"><button class="button primary small" type="submit">Salvar</button><button class="button quiet small" type="button" data-cancel-edit>Cancelar</button></div>
    </form>` : '';
  return `<article class="task-card ${task.completed ? 'is-complete' : ''}" data-task="${task.id}">
    <button class="check-button" type="button" data-toggle="${task.id}" aria-label="${task.completed ? 'Marcar como pendente' : 'Marcar como concluída'}" aria-pressed="${task.completed}"><span>${task.completed ? '✓' : ''}</span></button>
    <div class="task-content"><h3>${escapeHTML(task.title)}</h3>${task.description ? `<p>${escapeHTML(task.description)}</p>` : ''}<span class="task-date">Criada em ${formatDate(task.createdAt)}</span>${editForm}</div>
    <div class="task-actions"><button class="icon-button" type="button" data-edit="${task.id}" aria-label="Editar tarefa" title="Editar">✎</button><button class="icon-button delete" type="button" data-delete="${task.id}" aria-label="Excluir tarefa" title="Excluir">×</button></div>
  </article>`;
}

function renderDashboard() {
  const pendingCount = tasks.filter((task) => !task.completed).length;
  const doneCount = tasks.length - pendingCount;
  const visible = filteredTasks();
  root.innerHTML = `
    <div class="dashboard">
      <header class="topbar"><a class="brand" href="#"><span class="brand-mark">f</span> foco<span class="brand-dot">.</span></a><button id="logout" class="logout-button">Sair <span aria-hidden="true">↗</span></button></header>
      <section class="welcome"><div><span class="eyebrow">SEU ESPAÇO DE FOCO</span><h1>Vamos fazer <em>acontecer.</em></h1><p>Pequenos passos também levam longe.</p></div><div class="progress-card"><span>SEU PROGRESSO</span><strong>${doneCount}<small> / ${tasks.length}</small></strong><div class="progress-track"><i style="width:${tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0}%"></i></div><small>${tasks.length ? `${Math.round((doneCount / tasks.length) * 100)}% concluído` : 'Comece adicionando uma tarefa'}</small></div></section>
      <div id="notice" class="notice" role="alert" hidden></div>
      <section class="workspace">
        <div class="task-column"><div class="section-heading"><div><span class="eyebrow">SUA LISTA</span><h2>Tarefas <span class="count">${pendingCount} pendente${pendingCount === 1 ? '' : 's'}</span></h2></div><div class="filters" role="group" aria-label="Filtrar tarefas"><button data-filter="all" class="${filter === 'all' ? 'selected' : ''}">Todas</button><button data-filter="active" class="${filter === 'active' ? 'selected' : ''}">Pendentes</button><button data-filter="completed" class="${filter === 'completed' ? 'selected' : ''}">Concluídas</button></div></div>
          <form id="create-form" class="create-form"><span class="plus">+</span><input name="title" type="text" maxlength="100" placeholder="Adicione uma tarefa..." aria-label="Título da tarefa" required><button type="submit" class="button primary">Adicionar <span aria-hidden="true">↗</span></button><textarea name="description" placeholder="Descrição (opcional)" aria-label="Descrição opcional" rows="1"></textarea></form>
          <div class="task-list">${visible.length ? visible.map(taskMarkup).join('') : `<div class="empty-state"><span class="empty-icon">${tasks.length ? '✳' : '✓'}</span><h3>${tasks.length ? 'Nada por aqui' : 'Tudo começa com uma tarefa'}</h3><p>${tasks.length ? 'Não há tarefas neste filtro.' : 'Anote o que você quer realizar e dê o primeiro passo.'}</p></div>`}</div>
        </div>
        <aside class="side-note"><div class="note-mark">✳</div><span class="eyebrow">LEMBRETE DO DIA</span><blockquote>“O segredo de progredir é começar.”</blockquote><span class="note-author">— Mark Twain</span><div class="note-line"></div><p>Você não precisa fazer tudo hoje. Só precisa começar.</p></aside>
      </section><footer class="dashboard-foot">Feito para manter você no que importa <span>✳</span></footer>
    </div>`;
  document.querySelector('#logout').addEventListener('click', () => logout());
  document.querySelector('#create-form').addEventListener('submit', createTask);
  document.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
    filter = button.dataset.filter;
    renderDashboard();
  }));
  document.querySelectorAll('[data-toggle]').forEach((button) => button.addEventListener('click', () => toggleTask(button.dataset.toggle)));
  document.querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => {
    editingId = editingId === button.dataset.edit ? null : button.dataset.edit;
    renderDashboard();
  }));
  document.querySelectorAll('[data-delete]').forEach((button) => button.addEventListener('click', () => deleteTask(button.dataset.delete)));
  document.querySelectorAll('[data-edit-form]').forEach((form) => form.addEventListener('submit', saveTask));
  document.querySelectorAll('[data-cancel-edit]').forEach((button) => button.addEventListener('click', () => {
    editingId = null;
    renderDashboard();
  }));
  if (notice) showNotice(notice);
}

async function loadTasks() {
  try {
    tasks = await api('/tasks');
    notice = '';
    renderDashboard();
  } catch (error) {
    if (token) {
      notice = error.message;
      renderAuth();
    }
  }
}

async function createTask(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  try {
    await api('/tasks', { method: 'POST', body: JSON.stringify(values) });
    notice = '';
    await loadTasks();
  } catch (error) {
    showNotice(error.message);
  }
}

async function toggleTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  try {
    await api(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify({ completed: !task.completed }) });
    await loadTasks();
  } catch (error) {
    showNotice(error.message);
  }
}

async function saveTask(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  try {
    await api(`/tasks/${form.dataset.editForm}`, { method: 'PUT', body: JSON.stringify(values) });
    editingId = null;
    await loadTasks();
  } catch (error) {
    showNotice(error.message);
  }
}

async function deleteTask(id) {
  if (!window.confirm('Excluir esta tarefa? Esta ação não pode ser desfeita.')) return;
  try {
    await api(`/tasks/${id}`, { method: 'DELETE' });
    await loadTasks();
  } catch (error) {
    showNotice(error.message);
  }
}

if (token) loadTasks();
else renderAuth();
