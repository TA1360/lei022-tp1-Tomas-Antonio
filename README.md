# LEI022 - Laboratório de Desenvolvimento de Software

## TP5: Segurança Aplicacional (Ano letivo 2026/27)

* **Estudante:** Tomás António
* **Número de Estudante:** 240001360

---

## 1. Tecnologias e Versões

* **Node.js:** v23.8.0
* **Frontend:** React + Vite
* **Backend:** Node.js + Express
* **Segurança:** `jsonwebtoken` (JWT HS256), `bcryptjs`, `cors`, `express-rate-limit`
* **Base de Dados:** PostgreSQL
* **ORM:** Prisma

---

## 2. Instruções de Instalação e Ordem de Arranque

Siga rigorosamente a ordem de arranque: **Base de Dados → API REST (Backend) → Interface Web (Frontend)**.

### Passo 1: Arranque da Base de Dados (PostgreSQL)

Certifique-se de que o servidor PostgreSQL está em execução localmente na porta `5432` e que a base de dados definida na string de ligação se encontra criada.

---

### Passo 2: Configuração e Arranque do Backend (`API REST`)

1. Navegue para a pasta `backend/`:

   ```bash
   cd backend
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Crie o ficheiro `.env` na pasta `backend/` com base no `.env.example` (não versionar o `.env` real):

   ```env
   PORT=3000
   DATABASE_URL="postgresql://postgres:sua_password@localhost:5432/lei022_tp5?schema=public"
   JWT_SECRET="substitui-por-um-segredo-forte-com-pelo-menos-32-caracteres"
   FRONTEND_ORIGIN="http://localhost:5173"
   ```

   *(A aplicação valida `DATABASE_URL` e `JWT_SECRET` no arranque através de mecanismo **fail-fast**, terminando imediatamente se faltar algum segredo obrigatório).*

4. Execute as migrações do Prisma:

   ```bash
   npx prisma migrate dev
   ```

5. Inicie o servidor Express:

   ```bash
   node server.js
   ```

   *(A API estará em execução por omissão em `http://localhost:3000`)*

---

### Passo 3: Configuração e Arranque do Frontend (`Interface React`)

1. Noutro terminal, a partir da raiz do repositório, navegue para a pasta `frontend/`:

   ```bash
   cd frontend
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Crie o ficheiro `.env` na pasta `frontend/` (baseado no `.env.example`):

   ```env
   VITE_API_URL=http://localhost:3000
   ```

4. Inicie o servidor de desenvolvimento do Vite:

   ```bash
   npm run dev
   ```

   *(Aceda à aplicação através do endereço indicado no terminal, habitualmente `http://localhost:5173`)*

---

## 3. Utilizadores de Teste e Papéis

| Perfil / Ator | Email de Teste | Papel (`role`) | Criação / Promoção |
| :--- | :--- | :--- | :--- |
| **Utilizador Comum A** | `user1@example.com` | `USER` | Registado via `POST /api/auth/register` ou formulário de registo na UI (`role` atribuído no servidor). |
| **Utilizador Comum B** | `user2@example.com` | `USER` | Registado via `POST /api/auth/register` para validar bloqueio de acesso a itens de outro utilizador. |
| **Administrador** | `admin@example.com` | `ADMIN` | Registado inicialmente como `USER` e promovido na BD (`UPDATE "User" SET role = 'ADMIN' WHERE email = 'admin@example.com';` ou via `npx prisma studio`). |

---

## 4. Tabela de Permissões (RBAC e Ownership)

| Endpoint | Método | Acesso / Papel Exigido | Regra de Propriedade (*Ownership*) e Comportamento |
| :--- | :--- | :--- | :--- |
| `/api/auth/register` | `POST` | Público | Valida email/password, normaliza email em minúsculas, faz hash com `bcryptjs` e força `role = USER`. |
| `/api/auth/login` | `POST` | Público | Valida credenciais e devolve JWT (`Bearer`); falha devolve `401` com mensagem genérica. |
| `/api/auth/logout` | `POST` | Autenticado (`USER`, `ADMIN`) | Valida o token atual (`401` se ausente/inválido/expirado) e encerra o fluxo de sessão autenticada. |
| `/api/items` | `GET` | Público | Consulta pública com projeção explícita de campos e paginação com limite máximo (`limit <= 50`). |
| `/api/items/:id` | `GET` | Público | Consulta detalhe público de um item por ID inteiro positivo. |
| `/api/categories` | `GET` | Público | Lista categorias (`id`, `name`). |
| `/api/items` | `POST` | Autenticado (`USER`, `ADMIN`) | Aplica allowlist, rejeita campos privilegiados e define `ownerId = req.user.id` no servidor. |
| `/api/items/:id` | `PUT` | Autenticado (`USER`, `ADMIN`) | `USER` só edita itens onde `item.ownerId === req.user.id` (senão `403`); `ADMIN` pode editar qualquer item. |
| `/api/items/:id` | `DELETE` | Autenticado (`USER`, `ADMIN`) | `USER` só elimina itens onde `item.ownerId === req.user.id` (senão `403`); `ADMIN` pode eliminar qualquer item. |
| `/api/categories` | `POST` | Apenas `ADMIN` | Operação administrativa protegida por `authorize('ADMIN')`; devolve `403 Forbidden` a utilizadores `USER`. |

---

## 5. Justificação Técnica: Tokens Stateless (JWT) vs. Sessões Stateful (Cookies)

A aplicação utiliza **tokens stateless JWT (`jsonwebtoken`)** transportados no cabeçalho `Authorization: Bearer <token>`:

* **Desacoplamento:** Não exige estado de sessão no servidor, validando assinatura (`HS256`), algoritmo permitido e expiração (`exp`) em cada pedido via middleware `authenticate`.
* **Claims mínimos:** Contém apenas `sub` (ID do utilizador) e `role`, sem expor dados sensíveis nem `passwordHash`.
* **CSRF e XSS:** O envio via cabeçalho `Authorization` evita envio automático de cookies cross-site (CSRF), enquanto no frontend React se evita `dangerouslySetInnerHTML`, não se colocam tokens na URL e se valida tudo no servidor.

---

## 6. Análise e Correção de Vulnerabilidades Web

### Vulnerabilidade 1: Broken Access Control / IDOR

* **Causa raiz:** As operações de escrita e remoção de itens não verificavam a identidade do utilizador autenticado nem a propriedade (`ownerId`) do registo alvo.
* **Componente afetado:** Backend (`backend/server.js`, rotas `PUT /api/items/:id` e `DELETE /api/items/:id`) e modelo `Item` no Prisma.
* **Correção aplicada:** Adição de `ownerId` associado a `User(id)`, validação de identidade com `authenticate` e verificação `req.user.role !== 'ADMIN' && existing.ownerId !== req.user.id`, recusando acessos indevidos com `403 Forbidden`.
* **Teste de validação:** Autenticado como `user2@example.com` (`USER`), enviaram-se pedidos `PUT` e `DELETE` sobre um item de `user1@example.com`, confirmando resposta `403 Forbidden` sem alteração do item.

### Vulnerabilidade 2: Mass Assignment

* **Causa raiz:** Aceitar propriedades arbitrárias de `req.body` no registo ou na criação/atualização de itens permitiria injetar campos privilegiados como `role`, `isAdmin` ou `ownerId`.
* **Componente afetado:** Backend (`backend/server.js`, rotas `POST /api/auth/register`, `POST /api/items` e `PUT /api/items/:id`).
* **Correção aplicada:** Utilização de allowlists explícitas de campos, rejeição com `400 Bad Request` de pedidos de itens que enviem campos privilegiados (`role`, `ownerId`, `userId`, `isAdmin`), atribuição fixa de `role: 'USER'` no registo e definição de `ownerId` a partir de `req.user.id`.
* **Teste de validação:** Enviaram-se payloads com `"role": "ADMIN"` no registo e `"ownerId": 999` / `"isAdmin": true` na criação de itens, verificando `400 Bad Request` nos itens e manutenção de `role: "USER"` no registo.

---

## 7. Descrição da Estrutura e Componentes da Interface

A interface foi estruturada em componentes modulares e reutilizáveis para garantir separação de responsabilidades e adaptação ao estado de segurança:

* **Serviço API (`src/services/api.js`):** Centraliza todas as chamadas HTTP (`fetch`), anexa automaticamente `Authorization: Bearer <token>`, lê `VITE_API_URL` e trata falhas de rede e respostas de erro (`400`, `401`, `403`, `404`, `409`, `500`).
* **Painel de Autenticação (`src/components/AuthPanel.jsx`):** Disponibiliza formulários de login e registo, validação no cliente, feedback de erros e botão de logout na sessão ativa.
* **Página Principal (`src/pages/DashboardPage.jsx`):** Vista unificada que agrupa navegação, pesquisa/filtragem, listagem de itens, detalhe, adaptação da interface por papel (`USER` vs. `ADMIN`), tratamento de `401`/`403` e formulários.
* **Formulário de Itens (`src/components/ItemForm.jsx`):** Suporta criação e edição de itens. Impede a edição de campos gerados pelo servidor (`id`, `createdAt`), inclui validação no cliente e prevenção de duplo envio.
* **Indicador de Estado (`src/components/StatusBanner.jsx`):** Gere visualmente os 4 estados fundamentais das requisições assíncronas: *loading*, *sucesso*, *vazio* e *erro* com opção para tentar novamente.
* **Modal de Confirmação (`src/components/ConfirmModal.jsx`):** Solicita confirmação explícita ao utilizador antes de disparar pedidos destrutivos (`DELETE`).

---

## 8. Tabela de Testes Realizados

| Cenário / Pedido | Papel / Ator | Comportamento Esperado | Resultado Obtido | Estado / Código |
| :--- | :--- | :--- | :--- | :--- |
| **Registo válido (`POST /api/auth/register`)** | Anónimo | Cria conta com `role: USER` e sem `passwordHash`. | Conta criada com email normalizado e `role: USER`. | `201 Created` |
| **Login válido (`POST /api/auth/login`)** | `USER` / `ADMIN` | Emite JWT válido e permite operações autorizadas. | Token `Bearer` devolvido e sessão ativa na UI. | `200 OK` |
| **Login inválido (password errada / inexistente)** | Anónimo | Recusa com mensagem genérica sem revelar existência da conta. | Mensagem genérica `"Credenciais inválidas."`. | `401 Unauthorized` |
| **Rota protegida sem token (`POST /api/items`)** | Anónimo | Bloqueia pedido sem credencial. | Pedido recusado sem criar registo. | `401 Unauthorized` |
| **Token inválido ou expirado** | Anónimo | Rejeita o pedido de forma consistente. | Pedido rejeitado com erro de autenticação. | `401 Unauthorized` |
| **Criar categoria como `USER` (`POST /api/categories`)** | `USER` | Bloqueia operação administrativa. | Acesso recusado no backend e oculto/restrito na UI. | `403 Forbidden` |
| **Criar categoria como `ADMIN` (`POST /api/categories`)** | `ADMIN` | Permite operação administrativa. | Categoria criada e listada na interface. | `201 Created` |
| **Editar/eliminar item de outro utilizador** | Utilizador B (`USER`) | Impede alteração/remoção de recurso alheio (IDOR). | Bloqueado com feedback de acesso recusado. | `403 Forbidden` |
| **Editar/eliminar o próprio item** | Utilizador A (`USER`) | Executa operação autorizada com sucesso. | Item atualizado ou removido e lista sincronizada. | `200 OK` / `204 No Content` |
| **Mass Assignment (`role`, `ownerId`, `isAdmin`)** | `USER` | Rejeita (itens) ou ignora (registo) campos privilegiados, sem elevar privilégios. | Rejeitado com `400` nos itens e `role: USER` no registo. | `400 Bad Request` |
| **Segredo ausente no arranque (`JWT_SECRET`)** | Sistema | Falha imediata controlada (*fail-fast*). | Processo encerra com erro de configuração. | Falha controlada |
| **Regressão: listagem, filtro, detalhe e responsividade** | Anónimo / `USER` | Mantém consulta pública, filtro, detalhe e layout responsivo. | Funcionalidades e layout (`< 860px`) operacionais. | `200 OK` / Aprovado |

---

## 9. Limitações Conhecidas

* **Paginação na UI:** A listagem pública aplica limite máximo no servidor (`limit <= 50`), mas a interface React não possui ainda controlos de navegação por páginas.
* **Revogação de JWT stateless:** Como o token é stateless, o logout limpa a sessão no cliente e valida o token na rota de logout, sem lista centralizada de tokens revogados antes da expiração `exp`.

---

## 10. Utilização de Inteligência Artificial

**Ferramenta:** Google Gemini

**Finalidade:**

* Apoio na implementação de autenticação JWT, hashing com `bcryptjs`, middlewares `authenticate` e `authorize`, ownership (`ownerId`), allowlists contra *Mass Assignment* e integração na interface React.
* Ajuda na análise das vulnerabilidades corrigidas, na tabela de testes e na redação desta documentação técnica.

**Ferramenta:** Claude (Anthropic)

**Finalidade:** Revisão da redação e da coerência deste README e preparação da defesa.

**Validação:** Todo o código, migrações, regras de acesso e cenários de erro gerados ou sugeridos pela IA foram devidamente testados, adaptados e validados localmente através do browser, Postman, base de dados PostgreSQL e consola de desenvolvimento.