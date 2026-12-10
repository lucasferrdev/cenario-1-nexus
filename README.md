# Foco — aplicação de tarefas

Aplicação web de lista de tarefas com API REST em Node.js/Express, autenticação JWT e persistência local em arquivo JSON.

## Requisitos

- Node.js 18 ou superior
- npm

## Instalar e iniciar

```bash
npm install
npm start
```

Acesse http://localhost:3000. Para usar outra porta, defina `PORT` antes de iniciar, por exemplo `PORT=8080 npm start` (PowerShell: `$env:PORT=8080; npm start`).

Os dados são salvos em `data/database.json`; a chave JWT gerada na primeira inicialização fica em `data/.jwt_secret`. Ambos são ignorados pelo Git. Faça backup da pasta `data` para preservar usuários, tarefas e sessões válidas entre reinícios. Em produção, configure um `JWT_SECRET` forte e persistente por variável de ambiente.

## API

Todas as respostas da API são JSON; erros seguem o formato `{ "error": "mensagem" }`.

- `GET /health` — estado do serviço.
- `POST /auth/register` — corpo `{ "name": "...", "email": "...", "password": "..." }`.
- `POST /auth/login` — corpo `{ "email": "...", "password": "..." }`; retorna token JWT.
- `GET /tasks` — lista do usuário autenticado. Filtro opcional `?completed=true|false`.
- `POST /tasks` — corpo `{ "title": "...", "description": "..." }`.
- `GET /tasks/:id`, `PUT /tasks/:id`, `DELETE /tasks/:id` — acesso somente às tarefas do usuário autenticado.

Para as rotas de tarefas, envie `Authorization: Bearer <token>`. Senhas são armazenadas com hash bcrypt.

## Exemplos rápidos

```bash
curl http://localhost:3000/health
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ana","email":"ana@example.com","password":"senha123"}'
curl -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"senha123"}'
```
