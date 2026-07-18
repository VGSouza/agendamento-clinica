# Sistema de Agendamento - Clínica Jade

Sistema de agendamento para clínica com controle de concorrência entre múltiplos atendentes, atualização em tempo real e expiração automática de horários trancados.

Stack: Angular 22, NestJS 11 e MySQL 8.

## Como rodar

### Pré-requisitos

- Node.js 20 ou superior
- MySQL 8 rodando localmente

### 1. Banco de dados

Basta ter um MySQL 8 rodando: o backend cria o database `clinica_agendamento`, as tabelas e os dados de exemplo automaticamente na primeira execução.

As credenciais assumidas são `root` sem senha em `127.0.0.1:3306`. Se as suas forem outras, crie um arquivo `.env` na pasta `backend` a partir do `.env.example` e ajuste `DB_USER`, `DB_PASSWORD`, `DB_HOST` e `DB_PORT`.

### 2. Backend

```bash
cd backend
npm install
npm run start:dev
```

Sobe em `http://localhost:3000`.

### 3. Frontend

```bash
cd frontend
npm install
npm start
```

Acesse `http://localhost:4200`.

## Como testar a concorrência

Pelo navegador: abra o sistema em duas abas. O identificador do atendente fica no `sessionStorage`, então cada aba simula uma estação de atendimento diferente. Busque a mesma agenda e dia nas duas e observe: trancar um horário em uma aba reflete na outra em tempo real, sem recarregar.

Por script: com o backend rodando, dispare 20 requisições simultâneas de tranca para o mesmo horário:

```bash
cd backend
node scripts/teste-concorrencia.mjs 2026-08-10 09:00 20
```

Resultado esperado: 1 sucesso e 19 conflitos (HTTP 409). Observação: rodar de novo com o mesmo horário retorna 20 conflitos, pois o horário ficou trancado pela rodada anterior (a tranca expira em 2 minutos).

## Principais decisões

- **Integridade por constraint**: horário livre não é registro. Só existem linhas quando um horário está `TRANCADO` ou `AGENDADO`, e a tabela tem `UNIQUE (agendaId, data, horario)`. Trancar é um `INSERT`: a verificação e a reserva são a mesma operação atômica, e quem serializa tentativas concorrentes é o próprio MySQL (o segundo `INSERT` recebe `ER_DUP_ENTRY`, convertido em `409 Conflict`). Funciona inclusive com múltiplas instâncias da API.
- **Trancas expiram**: toda tranca nasce com `expiraEm` (padrão de 120s, configurável via `TEMPO_TRANCA_SEGUNDOS`). Uma rotina a cada 30s remove as vencidas e notifica os clientes. Por garantia, a mesma limpeza roda antes de qualquer busca de grade ou nova tranca, então uma tranca abandonada nunca bloqueia um horário.
- **Confirmação com update condicional**: `UPDATE ... WHERE status='TRANCADO' AND atendenteId=? AND expiraEm > NOW()`. Tranca vencida ou de outro atendente não confirma, e as falhas são reportadas por item.
- **Tempo real com salas**: o gateway Socket.IO segmenta os clientes por agenda e dia, e cada mudança de slot (tranca, liberação, confirmação, expiração) é emitida apenas para a sala correspondente. O socket é experiência, não garantia: toda operação é validada no servidor.
- **Paginação no servidor**: listagem de agendados com `LIMIT/OFFSET` e `COUNT`, índice em `(status, data)`, página limitada a 50 itens no backend e filtro a partir da data atual.

## Estrutura

```
backend/src/
  agendas/          entidade, seed e listagem de agendas
  agendamentos/     grade, trancas, confirmação, expiração e gateway WebSocket
  comum/            utilitários de data
backend/scripts/    teste-concorrencia.mjs
frontend/src/app/
  core/             ApiService, TempoRealService, AtendenteService, modelos
  paginas/
    agendamento/    grade de horários e horários selecionados
    visualizacao/   listagem paginada de agendamentos
```

## Simplificações conscientes (e próximos passos)

- `synchronize: true` do TypeORM para facilitar a avaliação. Em produção o correto seriam migrations versionadas.
- Sem autenticação: o identificador do atendente é gerado no navegador. Em produção viria de login/JWT (o campo `atendenteId` já suporta a troca).
- Testes automatizados: priorizei o script que comprova o requisito central. Unitários nos serviços seriam o próximo passo.
- Cadastro de paciente vinculado ao agendamento como evolução natural do domínio.
