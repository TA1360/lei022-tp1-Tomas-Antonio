require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');

// Falha imediata (fail-fast) se segredos obrigatórios estiverem ausentes
if (!process.env.DATABASE_URL || !process.env.JWT_SECRET) {
    console.error('Erro de configuração: DATABASE_URL e JWT_SECRET são obrigatórios no ambiente.');
    process.exit(1);
}

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '2h';
const ALLOWED_ALGORITHMS = ['HS256'];
const ALLOWED_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10kb' }));

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        sendError(res, 429, 'Demasiados pedidos', 'Excedeu o limite de tentativas. Tente novamente mais tarde.');
    }
});

// Helper para formato de erro (RFC 9457)
function sendError(res, status, title, detail) {
    res.setHeader('Content-Type', 'application/problem+json');
    return res.status(status).json({ status, title, detail });
}

function isValidEmail(email) {
    return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// Middleware para validar se o ID é um inteiro positivo
function validateId(req, res, next) {
    const idStr = req.params.id;
    if (!/^[1-9]\d*$/.test(idStr)) {
        return sendError(res, 400, 'ID Inválido', `O id '${idStr}' não é um inteiro positivo.`);
    }
    req.itemId = parseInt(idStr, 10);
    next();
}

// Middleware de autenticação via Bearer JWT
function authenticate(req, res, next) {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        return sendError(res, 401, 'Não autenticado', 'Credencial de autenticação ausente ou inválida.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return sendError(res, 401, 'Não autenticado', 'Token ausente.');
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET, { algorithms: ALLOWED_ALGORITHMS });
        const userId = Number(payload.sub);
        if (!Number.isInteger(userId) || userId <= 0 || !payload.role) {
            return sendError(res, 401, 'Token inválido', 'Claims do token inválidos.');
        }

        req.user = {
            id: userId,
            role: String(payload.role)
        };
        next();
    } catch {
        return sendError(res, 401, 'Não autenticado', 'Token inválido ou expirado.');
    }
}

// Middleware de autorização por papel (RBAC)
function authorize(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user) {
            return sendError(res, 401, 'Não autenticado', 'Autenticação obrigatória.');
        }
        if (!allowedRoles.includes(req.user.role)) {
            return sendError(res, 403, 'Acesso proibido', 'Não tem permissão para executar esta operação.');
        }
        next();
    };
}

// Projeção pública explícita (sem expor dados sensíveis de utilizadores)
const publicItemSelect = {
    id: true,
    name: true,
    categoryId: true,
    createdAt: true,
    category: {
        select: {
            id: true,
            name: true
        }
    }
};

// --- AUTENTICAÇÃO ---

app.post('/api/auth/register', authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (!isValidEmail(email)) {
            return sendError(res, 400, 'Requisição Inválida', 'Forneça um endereço de email válido.');
        }

        if (typeof password !== 'string' || password.length < 8) {
            return sendError(res, 400, 'Requisição Inválida', 'A palavra-passe deve ter pelo menos 8 caracteres.');
        }

        const normalizedEmail = email.trim().toLowerCase();
        const passwordHash = await bcrypt.hash(password, 12);

        // Role é sempre atribuído no servidor como USER (nunca lido de req.body)
        const user = await prisma.user.create({
            data: {
                email: normalizedEmail,
                passwordHash,
                role: 'USER'
            },
            select: {
                id: true,
                email: true,
                role: true,
                createdAt: true
            }
        });

        return res.status(201).json(user);
    } catch (error) {
        if (error.code === 'P2002') {
            return sendError(res, 409, 'Conflito', 'Já existe uma conta registada com esse email.');
        }
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro ao registar o utilizador.');
    }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
            return sendError(res, 400, 'Requisição Inválida', 'Email e palavra-passe são obrigatórios.');
        }

        const normalizedEmail = email.trim().toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail }
        });

        // Mensagem genérica para evitar enumeração de utilizadores
        const genericInvalidMessage = 'Credenciais inválidas.';

        if (!user) {
            return sendError(res, 401, 'Não autenticado', genericInvalidMessage);
        }

        const passwordMatches = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatches) {
            return sendError(res, 401, 'Não autenticado', genericInvalidMessage);
        }

        const token = jwt.sign(
            { sub: String(user.id), role: user.role },
            JWT_SECRET,
            { algorithm: 'HS256', expiresIn: JWT_EXPIRES_IN }
        );

        return res.json({
            token,
            tokenType: 'Bearer',
            expiresIn: JWT_EXPIRES_IN,
            user: {
                id: user.id,
                email: user.email,
                role: user.role
            }
        });
    } catch {
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro durante a autenticação.');
    }
});

app.post('/api/auth/logout', authenticate, (req, res) => {
    // Em autenticação stateless com JWT, o logout invalida o token no cliente;
    // este endpoint confirma o encerramento da sessão autenticada sem expor dados sensíveis.
    return res.status(200).json({ message: 'Sessão encerrada com sucesso.' });
});

// --- ENDPOINTS PÚBLICOS DE CONSULTA ---

// GET /api/items (Público, com paginação com limite máximo e projeção explícita)
app.get('/api/items', async (req, res) => {
    try {
        const { name } = req.query;
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const rawLimit = parseInt(req.query.limit, 10) || 20;
        const limit = Math.min(Math.max(rawLimit, 1), 50); // teto máximo de 50 resultados
        const skip = (page - 1) * limit;

        const where = {};
        if (name !== undefined) {
            const searchTerm = String(name).trim();
            if (!searchTerm) {
                return res.json([]);
            }
            where.name = {
                contains: searchTerm,
                mode: 'insensitive'
            };
        }

        const items = await prisma.item.findMany({
            where,
            select: publicItemSelect,
            orderBy: { id: 'asc' },
            skip,
            take: limit
        });

        return res.json(items);
    } catch {
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro ao consultar os itens na base de dados.');
    }
});

// GET /api/items/:id (Público, com projeção explícita)
app.get('/api/items/:id', validateId, async (req, res) => {
    try {
        const item = await prisma.item.findUnique({
            where: { id: req.itemId },
            select: publicItemSelect
        });

        if (!item) {
            return sendError(res, 404, 'Não encontrado', `Não existe item com id ${req.itemId}`);
        }
        return res.json(item);
    } catch {
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro ao consultar o item.');
    }
});

// GET /api/categories (Público, útil para popular o select de categorias no frontend)
app.get('/api/categories', async (req, res) => {
    try {
        const categories = await prisma.category.findMany({
            select: { id: true, name: true },
            orderBy: { id: 'asc' }
        });
        return res.json(categories);
    } catch {
        return sendError(res, 500, 'Erro interno', 'Erro ao consultar categorias.');
    }
});

// --- ENDPOINTS PROTEGIDOS (AUTENTICAÇÃO + OWNERSHIP / RBAC) ---

// POST /api/items (Requer utilizador autenticado; ownerId vem sempre de req.user.id)
app.post('/api/items', authenticate, async (req, res) => {
    try {
        const body = req.body || {};

        // Allowlist explícita: rejeita campos privilegiados enviados pelo cliente
        if ('role' in body || 'ownerId' in body || 'userId' in body || 'isAdmin' in body) {
            return sendError(res, 400, 'Campos não permitidos', 'Não é permitido definir campos de propriedade ou privilégio.');
        }

        const { name, categoryId } = body;

        if (!name || typeof name !== 'string' || !name.trim()) {
            return sendError(res, 400, 'Requisição Inválida', "O campo 'name' é obrigatório e deve ser um texto válido.");
        }

        if (typeof categoryId !== 'number' || !Number.isInteger(categoryId) || categoryId <= 0) {
            return sendError(res, 400, 'Requisição Inválida', "O campo 'categoryId' é obrigatório e deve ser um inteiro positivo.");
        }

        const categoryExists = await prisma.category.findUnique({
            where: { id: categoryId }
        });

        if (!categoryExists) {
            return sendError(res, 400, 'Categoria inválida', `A categoria com id ${categoryId} não existe.`);
        }

        const newItem = await prisma.item.create({
            data: {
                name: name.trim(),
                categoryId,
                ownerId: req.user.id
            },
            select: {
                ...publicItemSelect,
                ownerId: true
            }
        });

        return res.status(201)
            .setHeader('Location', `/api/items/${newItem.id}`)
            .json(newItem);
    } catch (error) {
        if (error.code === 'P2002') {
            return sendError(res, 409, 'Conflito', 'Já existe um item com esse nome.');
        }
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro ao criar o item.');
    }
});

// PUT /api/items/:id (Requer autenticação + ownership ou ADMIN)
app.put('/api/items/:id', authenticate, validateId, async (req, res) => {
    try {
        const body = req.body || {};

        if ('role' in body || 'ownerId' in body || 'userId' in body || 'isAdmin' in body) {
            return sendError(res, 400, 'Campos não permitidos', 'Não é permitido alterar campos de propriedade ou privilégio.');
        }

        const existing = await prisma.item.findUnique({
            where: { id: req.itemId }
        });

        if (!existing) {
            return sendError(res, 404, 'Não encontrado', `Não existe item com id ${req.itemId}`);
        }

        if (req.user.role !== 'ADMIN' && existing.ownerId !== req.user.id) {
            return sendError(res, 403, 'Acesso proibido', 'Apenas o proprietário do item ou um administrador pode editá-lo.');
        }

        const { name, categoryId } = body;
        const updateData = {};

        if (name !== undefined) {
            if (typeof name !== 'string' || !name.trim()) {
                return sendError(res, 400, 'Requisição Inválida', "O campo 'name' deve ser um texto válido.");
            }
            updateData.name = name.trim();
        }

        if (categoryId !== undefined) {
            if (typeof categoryId !== 'number' || !Number.isInteger(categoryId) || categoryId <= 0) {
                return sendError(res, 400, 'Requisição Inválida', "O campo 'categoryId' deve ser um inteiro positivo.");
            }
            const categoryExists = await prisma.category.findUnique({ where: { id: categoryId } });
            if (!categoryExists) {
                return sendError(res, 400, 'Categoria inválida', `A categoria com id ${categoryId} não existe.`);
            }
            updateData.categoryId = categoryId;
        }

        if (Object.keys(updateData).length === 0) {
            return sendError(res, 400, 'Requisição Inválida', 'Indique pelo menos um campo válido para atualizar.');
        }

        const updatedItem = await prisma.item.update({
            where: { id: req.itemId },
            data: updateData,
            select: {
                ...publicItemSelect,
                ownerId: true
            }
        });

        return res.json(updatedItem);
    } catch (error) {
        if (error.code === 'P2002') {
            return sendError(res, 409, 'Conflito', 'Já existe um item com esse nome.');
        }
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro ao atualizar o item.');
    }
});

// DELETE /api/items/:id (Requer autenticação + ownership ou ADMIN)
app.delete('/api/items/:id', authenticate, validateId, async (req, res) => {
    try {
        const existing = await prisma.item.findUnique({
            where: { id: req.itemId }
        });

        if (!existing) {
            return sendError(res, 404, 'Não encontrado', `Não existe item com id ${req.itemId}`);
        }

        if (req.user.role !== 'ADMIN' && existing.ownerId !== req.user.id) {
            return sendError(res, 403, 'Acesso proibido', 'Apenas o proprietário do item ou um administrador pode eliminá-lo.');
        }

        await prisma.item.delete({
            where: { id: req.itemId }
        });

        return res.status(204).send();
    } catch {
        return sendError(res, 500, 'Erro interno', 'Ocorreu um erro ao remover o item.');
    }
});

// POST /api/categories (Operação administrativa: apenas ADMIN)
app.post('/api/categories', authenticate, authorize('ADMIN'), async (req, res) => {
    try {
        const body = req.body || {};
        const { name } = body;

        if (!name || typeof name !== 'string' || !name.trim()) {
            return sendError(res, 400, 'Requisição Inválida', "O campo 'name' da categoria é obrigatório.");
        }

        const newCategory = await prisma.category.create({
            data: { name: name.trim() },
            select: { id: true, name: true }
        });

        return res.status(201).json(newCategory);
    } catch (error) {
        if (error.code === 'P2002') {
            return sendError(res, 409, 'Conflito', 'Essa categoria já existe.');
        }
        return sendError(res, 500, 'Erro interno', 'Erro ao criar categoria.');
    }
});

// Tratamento de rotas desconhecidas (404)
app.use((req, res) => {
    sendError(res, 404, 'Rota não encontrada', `A rota ${req.originalUrl} não existe.`);
});

app.listen(PORT, () => {
    console.log(`Servidor TP5 a correr em http://localhost:${PORT}`);
});
