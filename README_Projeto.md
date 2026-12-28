# LEI022 — Projeto Aplicado (2026/27)

## 1. Problema e Domínio
Gestão integrada de catálogo de itens e categorias com autenticação, controlo de acesso (RBAC + ownership), consulta GraphQL e exportação assíncrona em background.

## 2. Arquitetura
- **Frontend (`frontend/`):** React + Vite (consome REST e GraphQL).
- **Backend (`backend/`):** Node.js + Express + Prisma/PostgreSQL; expõe REST (`/api/*`) e GraphQL (`/graphql`).
- **Worker (`worker/`):** Processo autónomo que consome jobs `PENDING` na tabela `Job` e gera ficheiros em `worker/exports/`.
- **Cliente Independente (`client/`):** CLI em Node.js que autentica via REST, consulta via GraphQL e dispara/acompanha exportações assíncronas.

## 3. Variáveis de Ambiente
Ver `.env.example` (nunca versionar `.env` nem `node_modules`). O backend falha de forma controlada (*fail-fast*) se `DATABASE_URL` ou `JWT_SECRET` estiverem ausentes.

## 4. Execução Local (Ordem)
1. PostgreSQL ativo (`localhost:5432`).
2. `cd backend && npx prisma migrate dev && node server.js`
3. `cd worker && node index.js`
4. `cd frontend && npm run dev`
5. Cliente independente: `node client/index.js --email user1@example.com --password <pass> --format CSV`

## 5. Segurança, Testes e Distribuição do Grupo
- **Auth/RBAC/Ownership:** JWT (`HS256`, `exp`), `bcryptjs`, allowlists anti-Mass Assignment, `401`/`403`, sem `passwordHash` em respostas/logs.
- **Testes:** Registo/login, `401` sem token, `403` em rotas admin/IDOR, Mass Assignment e fluxo completo via `client/index.js`.
- **Grupo (3 membros):** Preencher nomes, números, commits e declaração de utilização de IA.