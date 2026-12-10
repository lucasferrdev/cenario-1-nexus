const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { readDatabase, writeDatabase, getJwtSecret } = require('./lib/database');

const app = express();
const PORT = Number.parseInt(process.env.PORT, 10) || 3000;
const JWT_SECRET = getJwtSecret();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function authenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return sendError(res, 401, 'Token de autenticação ausente ou inválido.');

  try {
    const payload = jwt.verify(match[1], JWT_SECRET);
    if (typeof payload.sub !== 'string') throw new Error('Token inválido');
    req.userId = payload.sub;
    return next();
  } catch {
    return sendError(res, 401, 'Token de autenticação ausente ou inválido.');
  }
}

function findOwnedTask(tasks, id, userId) {
  return tasks.find((task) => task.id === id && task.userId === userId);
}

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

app.post('/auth/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      return sendError(res, 400, 'Nome é obrigatório.');
    }
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      return sendError(res, 400, 'Informe um e-mail válido.');
    }
    if (typeof password !== 'string' || password.length < 6) {
      return sendError(res, 400, 'A senha deve ter pelo menos 6 caracteres.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const database = readDatabase();
    if (database.users.some((user) => user.email === normalizedEmail)) {
      return sendError(res, 409, 'Este e-mail já está cadastrado.');
    }

    const user = {
      id: randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 12),
    };
    database.users.push(user);
    writeDatabase(database);
    return res.status(201).json({ id: user.id, name: user.name, email: user.email });
  } catch (error) {
    return next(error);
  }
});

app.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return sendError(res, 401, 'E-mail ou senha inválidos.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    const user = readDatabase().users.find((item) => item.email === normalizedEmail);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return sendError(res, 401, 'E-mail ou senha inválidos.');
    }
    const token = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '7d' });
    return res.status(200).json({ token });
  } catch (error) {
    return next(error);
  }
});

app.post('/tasks', authenticate, (req, res, next) => {
  try {
    const { title, description = '' } = req.body || {};
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) {
      return sendError(res, 400, 'O título é obrigatório e deve ter de 1 a 100 caracteres.');
    }
    if (typeof description !== 'string') {
      return sendError(res, 400, 'A descrição deve ser um texto.');
    }
    const now = new Date().toISOString();
    const task = {
      id: randomUUID(),
      title: title.trim(),
      description: description.trim(),
      completed: false,
      createdAt: now,
      updatedAt: now,
      userId: req.userId,
    };
    const database = readDatabase();
    database.tasks.push(task);
    writeDatabase(database);
    const { userId: _userId, ...responseTask } = task;
    return res.status(201).json(responseTask);
  } catch (error) {
    return next(error);
  }
});

app.get('/tasks', authenticate, (req, res, next) => {
  try {
    const { completed } = req.query;
    if (completed !== undefined && completed !== 'true' && completed !== 'false') {
      return sendError(res, 400, 'O filtro completed deve ser true ou false.');
    }
    let tasks = readDatabase().tasks.filter((task) => task.userId === req.userId);
    if (completed !== undefined) tasks = tasks.filter((task) => task.completed === (completed === 'true'));
    return res.status(200).json(tasks.map(({ userId: _userId, ...task }) => task));
  } catch (error) {
    return next(error);
  }
});

app.get('/tasks/:id', authenticate, (req, res, next) => {
  try {
    const task = findOwnedTask(readDatabase().tasks, req.params.id, req.userId);
    if (!task) return sendError(res, 404, 'Tarefa não encontrada.');
    const { userId: _userId, ...responseTask } = task;
    return res.status(200).json(responseTask);
  } catch (error) {
    return next(error);
  }
});

app.put('/tasks/:id', authenticate, (req, res, next) => {
  try {
    const body = req.body || {};
    const allowedFields = ['title', 'description', 'completed'];
    const keys = Object.keys(body);
    if (keys.length === 0 || keys.some((key) => !allowedFields.includes(key))) {
      return sendError(res, 400, 'Informe ao menos um campo válido para atualizar.');
    }
    if ('title' in body && (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 100)) {
      return sendError(res, 400, 'O título deve ter de 1 a 100 caracteres.');
    }
    if ('description' in body && typeof body.description !== 'string') {
      return sendError(res, 400, 'A descrição deve ser um texto.');
    }
    if ('completed' in body && typeof body.completed !== 'boolean') {
      return sendError(res, 400, 'O campo completed deve ser booleano.');
    }

    const database = readDatabase();
    const task = findOwnedTask(database.tasks, req.params.id, req.userId);
    if (!task) return sendError(res, 404, 'Tarefa não encontrada.');
    if ('title' in body) task.title = body.title.trim();
    if ('description' in body) task.description = body.description.trim();
    if ('completed' in body) task.completed = body.completed;
    const updatedAt = new Date();
    if (updatedAt.toISOString() === task.updatedAt) updatedAt.setMilliseconds(updatedAt.getMilliseconds() + 1);
    task.updatedAt = updatedAt.toISOString();
    writeDatabase(database);
    const { userId: _userId, ...responseTask } = task;
    return res.status(200).json(responseTask);
  } catch (error) {
    return next(error);
  }
});

app.delete('/tasks/:id', authenticate, (req, res, next) => {
  try {
    const database = readDatabase();
    const index = database.tasks.findIndex((task) => task.id === req.params.id && task.userId === req.userId);
    if (index === -1) return sendError(res, 404, 'Tarefa não encontrada.');
    database.tasks.splice(index, 1);
    writeDatabase(database);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

app.use((_req, res) => sendError(res, 404, 'Rota não encontrada.'));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return sendError(res, 400, 'JSON inválido.');
  }
  console.error(error);
  return sendError(res, 500, 'Erro interno do servidor.');
});

app.listen(PORT, () => console.log(`Aplicação disponível em http://localhost:${PORT}`));
