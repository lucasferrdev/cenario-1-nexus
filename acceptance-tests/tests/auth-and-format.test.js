const { api, uniqueEmail, expectJson, expectError, registerUser } = require('./helpers');

describe('Formato e respostas da API', () => {
  test('R04 - respostas da API com corpo são JSON', async () => {
    const health = await api.get('/health');
    expect(health.status).toBe(200);
    expectJson(health);
    expect(health.body).toEqual({ status: 'ok' });

    const missingRoute = await api.get(`/__acceptance_missing_${Date.now()}`);
    expect(missingRoute.status).toBe(404);
    expectJson(missingRoute);
  });

  test('R05 - resposta de erro tem o formato { error: mensagem }', async () => {
    const response = await api.post('/auth/register').send({ name: '', email: uniqueEmail(), password: 'senha123' });
    expectError(response, 400);
  });
});

describe('Cadastro', () => {
  test('R06 R10 - cadastro sem name retorna 400', async () => {
    const response = await api.post('/auth/register').send({ email: uniqueEmail(), password: 'senha123' });
    expectError(response, 400);
  });

  test.each([
    ['ausente', undefined],
    ['em formato inválido', 'email-invalido'],
  ])('R07 R10 - email %s retorna 400', async (_label, email) => {
    const body = { name: 'Pessoa', password: 'senha123' };
    if (email !== undefined) body.email = email;
    const response = await api.post('/auth/register').send(body);
    expectError(response, 400);
  });

  test('R08 R10 - senha com menos de 6 caracteres retorna 400', async () => {
    const response = await api.post('/auth/register').send({ name: 'Pessoa', email: uniqueEmail(), password: '12345' });
    expectError(response, 400);
  });

  test('R09 - cadastro válido retorna 201 com os campos públicos e sem senha', async () => {
    const user = { name: 'Pessoa Aceitação', email: uniqueEmail(), password: 'senha123' };
    const response = await api.post('/auth/register').send(user);
    expect(response.status).toBe(201);
    expectJson(response);
    expect(response.body).toEqual({ id: expect.any(String), name: user.name, email: user.email });
    expect(response.body).not.toHaveProperty('password');
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  test('R11 - cadastro com e-mail já cadastrado retorna 409', async () => {
    const { user } = await registerUser();
    const duplicate = await api.post('/auth/register').send(user);
    expectError(duplicate, 409);
  });
});

describe('Login', () => {
  test('R13 - login válido retorna 200 com token', async () => {
    const { user } = await registerUser();
    const response = await api.post('/auth/login').send({ email: user.email, password: user.password });
    expect(response.status).toBe(200);
    expectJson(response);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.token.length).toBeGreaterThan(0);
  });

  test('R14 - credenciais inválidas retornam 401', async () => {
    const response = await api.post('/auth/login').send({ email: uniqueEmail(), password: 'senha-errada' });
    expectError(response, 401);
  });
});
