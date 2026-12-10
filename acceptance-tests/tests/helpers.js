const request = require('supertest');
const { randomUUID } = require('node:crypto');

const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const api = request(BASE_URL);

function uniqueEmail() {
  return `acceptance.${Date.now()}.${randomUUID()}@example.test`;
}

function expectJson(response) {
  expect(response.headers['content-type']).toMatch(/application\/json/i);
}

function expectError(response, status) {
  expect(response.status).toBe(status);
  expectJson(response);
  expect(response.body).toEqual({ error: expect.any(String) });
  expect(response.body.error.length).toBeGreaterThan(0);
}

async function registerUser(overrides = {}) {
  const user = {
    name: 'Usuário de Aceitação',
    email: uniqueEmail(),
    password: 'senha-segura-123',
    ...overrides,
  };
  const response = await api.post('/auth/register').send(user);
  expect(response.status).toBe(201);
  expectJson(response);
  return { user, response };
}

async function authenticatedUser() {
  const { user } = await registerUser();
  const response = await api.post('/auth/login').send({ email: user.email, password: user.password });
  expect(response.status).toBe(200);
  expectJson(response);
  expect(response.body.token).toEqual(expect.any(String));
  return { user, token: response.body.token };
}

async function createTask(token, body = { title: 'Tarefa de aceitação' }) {
  const response = await api.post('/tasks').set('Authorization', `Bearer ${token}`).send(body);
  expect(response.status).toBe(201);
  expectJson(response);
  return response.body;
}

module.exports = { api, uniqueEmail, expectJson, expectError, registerUser, authenticatedUser, createTask };
