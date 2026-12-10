# Testes de aceitação caixa-preta

Este é um projeto Node.js separado para validar a API do desafio por HTTP. Os testes usam Jest e Supertest, não importam código da aplicação e enviam requisições somente para `BASE_URL` (padrão: `http://localhost:3000`).

## Pré-requisitos

- Node.js 18 ou superior e npm.
- Uma instância da aplicação já iniciada e acessível pela URL escolhida. Os testes não iniciam nem encerram o servidor.

## Instalar e executar

Em um terminal, inicie a aplicação conforme o README da raiz do repositório. Em outro terminal:

```bash
cd acceptance-tests
npm install
npm test
```

Para apontar os testes a uma URL diferente:

```bash
BASE_URL=http://localhost:8080 npm test
```

No PowerShell:

```powershell
$env:BASE_URL = 'http://localhost:8080'
npm test
```

A saída do Jest informa o resultado geral, e o reporter adicional apresenta a quantidade de testes aprovados e falhos por requisito (Rxx). Um teste pode cobrir mais de um requisito e, nesse caso, é contabilizado para cada código presente em seu nome.

## Isolamento e dados de teste

Os testes criam usuários com endereços de e-mail únicos, incluindo timestamp e UUID. Cada caso prepara seus próprios usuários e tarefas por meio da API; nenhum caso depende da ordem de execução ou dos dados criados por outro. A execução é serial (`--runInBand`) para facilitar a leitura de falhas e evitar concorrência desnecessária contra a aplicação testada.

A suíte cria usuários e tarefas na aplicação-alvo e não os remove ao final. Use uma instância de teste, não uma conta ou banco de produção. Nenhum dado existente precisa ser limpo antes de repetir a suíte.

O teste de `updatedAt` aguarda pouco mais de um segundo antes de atualizar a tarefa para comparar valores de forma confiável.

## Requisitos cobertos automaticamente

São exercitados por HTTP os requisitos **R04–R11**, **R13–R32** descritos no enunciado e numerados na resposta que acompanha este projeto. R01, R02, R03, R12 e R33–R37 ficam na lista manual abaixo. Em particular, `DELETE` bem-sucedido é verificado como `204` sem corpo, conforme o requisito específico da rota; as respostas com corpo são verificadas como JSON.

## Checklist de verificação manual

- [ ] **R01:** iniciar a aplicação com `npm start`.
- [ ] **R02:** confirmar a porta padrão `3000` e que `PORT` altera a porta usada.
- [ ] **R03:** criar usuário e tarefa, reiniciar a aplicação e confirmar que os dados continuam disponíveis.
- [ ] **R12:** verificar o armazenamento persistido e confirmar que a senha não está em texto puro (deve haver um hash seguro).
- [ ] **R33:** abrir a interface no navegador e confirmar que carrega e consome a API.
- [ ] **R34:** pela interface, criar uma conta, entrar e sair.
- [ ] **R35:** pela interface, listar, criar, editar e excluir tarefas próprias.
- [ ] **R36:** marcar e desmarcar tarefas e testar os filtros de todas, pendentes e concluídas.
- [ ] **R37:** provocar um erro da API (por exemplo, credenciais inválidas) e confirmar que a interface mostra a mensagem.
