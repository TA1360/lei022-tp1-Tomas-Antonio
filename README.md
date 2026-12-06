# LEI022 - Laboratório de Desenvolvimento de Software
## TP4: Interface Web e Integração com a API REST (Ano letivo 2026/27)

* **Estudante:** Tomás António
* **Número de Estudante:** 240001360
* **Domínio:** Gestão de Categorias e Itens de Inventário / Material

---

## 1. Tecnologias e Versões
* **Node.js:** v23.8.0 (LTS)
* **Frontend:** React + Vite
* **Backend:** Node.js + Express
* **Base de Dados:** PostgreSQL
* **ORM:** Prisma

---

## 2. Instruções de Instalação e Ordem de Arranque

Siga rigorosamente a ordem de arranque: **Base de Dados → API REST (Backend) → Interface Web (Frontend)**.

### Passo 1: Arranque da Base de Dados (PostgreSQL)
Certifique-se de que o servidor PostgreSQL está em execução localmente e que a base de dados definida na string de ligação se encontra criada.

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

3. Crie o ficheiro `.env` na pasta `backend/` com a string de ligação à base de dados PostgreSQL:
   ```env
   DATABASE_URL="postgresql://postgres:Ips30354093@localhost:5432/TP-lei2022?schema=public"
   ```

4. Execute as migrações do Prisma:
   ```bash
   npx prisma migrate dev --name init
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

## 3. Descrição da Estrutura e Componentes da Interface

A interface foi estruturada em componentes modulares e reutilizáveis para garantir uma clara separação de responsabilidades:

* **Serviço API (`src/services/api.js`):** Centraliza todas as chamadas HTTP (`fetch`), mapeia a variável de ambiente `VITE_API_URL` e trata de forma unificada falhas de rede e respostas de erro da API REST.
* **Página Principal (`src/pages/DashboardPage.jsx`):** Vista unificada que agrupa a navegação, área de pesquisa/filtragem, tabela de listagem de itens, painel de detalhe e formulários laterais.
* **Formulário de Itens (`src/components/ItemForm.jsx`):** Suporta criação e edição de itens. Impede a edição do `id` e datas de criação/atualização no modo de edição. Inclui validação no cliente e prevenção de duplo envio.
* **Formulário de Categorias (`src/components/CategoryForm.jsx`):** Permite adicionar novas categorias de forma independente, atualizando a lista e as opções disponíveis para os itens.
* **Indicador de Estado (`src/components/StatusBanner.jsx`):** Gere visualmente os 4 estados fundamentais das requisições assíncronas: *loading* (carregamento), *sucesso* (com dados), *vazio* (sem resultados) e *erro* (com botão para tentar novamente).
* **Modal de Confirmação (`src/components/ConfirmModal.jsx`):** Solicita confirmação explícita ao utilizador antes de disparar pedidos destrutivos (`DELETE`).

---

## 4. Tabela de Testes Realizados

| Cenário / Pedido | Comportamento Esperado na Interface | Resultado Obtido | Estado / Código HTTP |
| :--- | :--- | :--- | :--- |
| **Carregar Coleção** | Solicita os dados à API, exibe indicador de carregamento (*loading*) e renderiza a tabela. | Indicador exibido e tabela preenchida corretamente com itens e respetivas categorias. | `200 OK` |
| **Coleção Vazia / Filtro Sem Resultados** | Exibe mensagem informativa de ausência de registos sem mostrar erro técnico. | Apresenta banner informativo "Sem registos encontrados". | `200 OK` (Lista Vazia) |
| **Criar Registo Válido** | Envia dados ao backend, limpa o formulário e atualiza a coleção imediatamente. | Registo criado com sucesso e adicionado à listagem sem necessidade de recarregar a página. | `201 Created` |
| **Criar com Dados Inválidos** | Bloqueia a submissão no cliente e destaca os erros junto aos campos correspondentes. | Exibe mensagens de validação nos campos e previne o envio HTTP. | Validação Frontend |
| **Editar Registo Existente** | Carrega dados no formulário, desativa edição do ID, submete e reflete atualização. | Form pré-preenchido, alteração guardada e dados confirmados pela API na tabela. | `200 OK` |
| **Eliminar Registo** | Pede confirmação explícita em modal; após aceitação, elimina o registo. | Modal apresentado; após confirmação, o item é removido da vista. | `204 No Content` |
| **Registo Inexistente** | Apresenta mensagem adequada informando que o recurso não foi localizado. | Exibe mensagem de erro amigável na interface ("Recurso não encontrado"). | `404 Not Found` |
| **Erro de Validação / Conflito** | Mostra mensagem de erro devolvida pela API (ex.: nome duplicado) de forma legível. | Banner de erro exibe a mensagem de conflito devolvida pela API REST. | `409 Conflict` |
| **API Indisponível / Erro de Rede** | Exibe mensagem clara de falha de ligação e disponibiliza botão de retry. | Apresenta alerta de falha de rede com opção "Tentar novamente". | Erro de Ligação (Status 0) |
| **Responsividade (Mobile/Desktop)** | Layout adapta-se fluidamente entre ecrãs desktop e móveis estreitos (`< 860px`). | Elementos reorganizam-se verticalmente mantendo a operacionalidade completa. | Aprovado |

---

## 5. Limitações Conhecidas

* **Autenticação e Autorização:** Não implementadas nesta fase (previsto para o TP5); todas as operações da API são públicas.
* **Paginação:** A listagem de itens e categorias não possui paginação no servidor, carregando todos os registos existentes numa única requisição.

---

## 6. Utilização de Inteligência Artificial

**Ferramenta:** Google Gemini
**Finalidade:**
* Apoio na estruturação da arquitetura baseada em componentes React no frontend.
* Ajuda no desenvolvimento dos serviços de integração HTTP (`fetch`) e na gestão unificada dos 4 estados de pedido (*loading*, *success*, *empty*, *error*).
* Auxílio na configuração de resolução de conflitos no Git e na formatação da documentação técnica e tabela de testes no `README.md`.

**Validação:** Todos os componentes, rotas e cenários de erro gerados ou sugeridos pela IA foram devidamente testados, adaptados e validados localmente através do browser, Postman e consola de desenvolvimento.