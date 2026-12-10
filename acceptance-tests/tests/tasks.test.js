const { randomUUID } = require('node:crypto');
const { api, expectJson, expectError, authenticatedUser, createTask } = require('./helpers');

const protectedRoutes = [
  ['GET', '/tasks'],
  ['POST', '/tasks'],
  ['GET', `/tasks/${randomUUID()}`],
  ['PUT', `/tasks/${randomUUID()}`],
  ['DELETE', `/tasks/${randomUUID()}`],
];

function send(method, path, authorization) {
  let call = api[method.toLowerCase()](path);
  if (method === 'POST' || method === 'PUT') call = call.send({ title: 'Autorização' });
  if (authorization) call = call.set('Authorization', authorization);
  return call;
}

describe('Autorização das rotas de tarefas', () => {
  test.each(protectedRoutes)('R15 - %s %s sem token retorna 401', async (method, path) => {
    expectError(await send(method, path), 401);
  });

  test.each(protectedRoutes)('R15 - %s %s com token inválido retorna 401', async (method, path) => {
    expectError(await send(method, path, 'Bearer token-invalido-para-aceitacao'), 401);
  });
});

describe('Tarefas: criação e leitura', () => {
  test('R17 R20 - tarefa criada retorna os campos definidos e começa pendente', async () => {
    const { token } = await authenticatedUser();
    const response = await api.post('/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Conferir formato', description: 'Descrição' });
    expect(response.status).toBe(201);
    expectJson(response);
    expect(response.body).toEqual({
      id: expect.any(String),
      title: 'Conferir formato',
      description: 'Descrição',
      completed: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(response.body.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(response.body.updatedAt))).toBe(false);
  });

  test('R19 - criar tarefa sem description é aceito', async () => {
    const { token } = await authenticatedUser();
    const response = await api.post('/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Sem descrição' });
    expect(response.status).toBe(201);
    expectJson(response);
    expect(response.body.title).toBe('Sem descrição');
  });

  test.each([
    ['ausente', undefined],
    ['vazio', ''],
    ['com 101 caracteres', 'x'.repeat(101)],
  ])('R18 R21 - POST /tasks com title %s retorna 400', async (_label, title) => {
    const { token } = await authenticatedUser();
    const body = {};
    if (title !== undefined) body.title = title;
    expectError(await api.post('/tasks').set('Authorization', `Bearer ${token}`).send(body), 400);
  });

  test('R21 - POST /tasks com description de tipo inválido retorna 400', async () => {
    const { token } = await authenticatedUser();
    expectError(await api.post('/tasks').set('Authorization', `Bearer ${token}`).send({ title: 'Título', description: 123 }), 400);
  });

  test('R22 R16 - GET /tasks retorna as tarefas do usuário e não as de outro usuário', async () => {
    const first = await authenticatedUser();
    const second = await authenticatedUser();
    const ownTask = await createTask(first.token, { title: 'Minha tarefa' });
    const otherTask = await createTask(second.token, { title: 'Tarefa alheia' });

    const response = await api.get('/tasks').set('Authorization', `Bearer ${first.token}`);
    expect(response.status).toBe(200);
    expectJson(response);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.map((task) => task.id)).toContain(ownTask.id);
    expect(response.body.map((task) => task.id)).not.toContain(otherTask.id);
  });

  test('R23 - GET /tasks filtra tarefas concluídas e pendentes', async () => {
    const { token } = await authenticatedUser();
    const pending = await createTask(token, { title: 'Pendente' });
    const completed = await createTask(token, { title: 'Concluída' });
    await api.put(`/tasks/${completed.id}`).set('Authorization', `Bearer ${token}`).send({ completed: true }).expect(200);

    const doneResponse = await api.get('/tasks?completed=true').set('Authorization', `Bearer ${token}`);
    const pendingResponse = await api.get('/tasks?completed=false').set('Authorization', `Bearer ${token}`);
    expect(doneResponse.status).toBe(200);
    expect(pendingResponse.status).toBe(200);
    expectJson(doneResponse);
    expectJson(pendingResponse);
    expect(doneResponse.body.map((task) => task.id)).toContain(completed.id);
    expect(doneResponse.body.map((task) => task.id)).not.toContain(pending.id);
    expect(pendingResponse.body.map((task) => task.id)).toContain(pending.id);
    expect(pendingResponse.body.map((task) => task.id)).not.toContain(completed.id);
  });

  test('R24 - GET /tasks/:id retorna uma tarefa própria', async () => {
    const { token } = await authenticatedUser();
    const task = await createTask(token);
    const response = await api.get(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    expectJson(response);
    expect(response.body.id).toBe(task.id);
  });

  test('R25 - GET /tasks/:id inexistente retorna 404', async () => {
    const { token } = await authenticatedUser();
    expectError(await api.get(`/tasks/${randomUUID()}`).set('Authorization', `Bearer ${token}`), 404);
  });
});

describe('Tarefas: atualização e exclusão', () => {
  test('R26 - PUT /tasks/:id aceita atualizações parciais sem apagar campos não enviados', async () => {
    const { token } = await authenticatedUser();
    const task = await createTask(token, { title: 'Título inicial', description: 'Descrição inicial' });

    const titleUpdate = await api.put(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`).send({ title: 'Título novo' });
    expect(titleUpdate.status).toBe(200);
    expectJson(titleUpdate);
    expect(titleUpdate.body.title).toBe('Título novo');
    expect(titleUpdate.body.description).toBe('Descrição inicial');

    const descriptionUpdate = await api.put(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`).send({ description: 'Descrição nova' });
    expect(descriptionUpdate.status).toBe(200);
    expect(descriptionUpdate.body.title).toBe('Título novo');
    expect(descriptionUpdate.body.description).toBe('Descrição nova');

    const completedUpdate = await api.put(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`).send({ completed: true });
    expect(completedUpdate.status).toBe(200);
    expectJson(completedUpdate);
    expect(completedUpdate.body.completed).toBe(true);
    expect(completedUpdate.body.title).toBe('Título novo');
    expect(completedUpdate.body.description).toBe('Descrição nova');
  });

  test('R27 - PUT /tasks/:id altera updatedAt', async () => {
    const { token } = await authenticatedUser();
    const task = await createTask(token);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const response = await api.put(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`).send({ description: 'Atualizada' });
    expect(response.status).toBe(200);
    expectJson(response);
    expect(response.body.updatedAt).not.toBe(task.updatedAt);
    expect(Number.isNaN(Date.parse(response.body.updatedAt))).toBe(false);
  }, 15000);

  test.each([
    ['título vazio', { title: '' }],
    ['título com mais de 100 caracteres', { title: 'x'.repeat(101) }],
    ['completed que não é booleano', { completed: 'true' }],
    ['description que não é texto', { description: 123 }],
    ['corpo vazio', {}],
  ])('R28 - PUT /tasks/:id com %s retorna 400', async (_label, body) => {
    const { token } = await authenticatedUser();
    const task = await createTask(token);
    expectError(await api.put(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`).send(body), 400);
  });

  test('R29 - PUT /tasks/:id inexistente retorna 404', async () => {
    const { token } = await authenticatedUser();
    expectError(await api.put(`/tasks/${randomUUID()}`).set('Authorization', `Bearer ${token}`).send({ title: 'Atualizar' }), 404);
  });

  test('R16 R29 R31 - usuário não pode ler, alterar ou excluir tarefa de outra pessoa', async () => {
    const owner = await authenticatedUser();
    const outsider = await authenticatedUser();
    const task = await createTask(owner.token, { title: 'Privada do proprietário' });

    expectError(await api.get(`/tasks/${task.id}`).set('Authorization', `Bearer ${outsider.token}`), 404);
    expectError(await api.put(`/tasks/${task.id}`).set('Authorization', `Bearer ${outsider.token}`).send({ title: 'Tentativa' }), 404);
    expectError(await api.delete(`/tasks/${task.id}`).set('Authorization', `Bearer ${outsider.token}`), 404);

    const stillOwned = await api.get(`/tasks/${task.id}`).set('Authorization', `Bearer ${owner.token}`);
    expect(stillOwned.status).toBe(200);
    expectJson(stillOwned);
    expect(stillOwned.body.title).toBe('Privada do proprietário');
  });

  test('R30 - DELETE /tasks/:id própria retorna 204 sem corpo', async () => {
    const { token } = await authenticatedUser();
    const task = await createTask(token);
    const response = await api.delete(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expectError(await api.get(`/tasks/${task.id}`).set('Authorization', `Bearer ${token}`), 404);
  });

  test('R31 - DELETE /tasks/:id inexistente retorna 404', async () => {
    const { token } = await authenticatedUser();
    expectError(await api.delete(`/tasks/${randomUUID()}`).set('Authorization', `Bearer ${token}`), 404);
  });
});

test('R32 - GET /health retorna 200 com status ok', async () => {
  const response = await api.get('/health');
  expect(response.status).toBe(200);
  expectJson(response);
  expect(response.body).toEqual({ status: 'ok' });
});
