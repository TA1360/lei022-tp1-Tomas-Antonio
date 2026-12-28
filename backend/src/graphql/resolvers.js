const publicItemSelect = {
  id: true,
  name: true,
  categoryId: true,
  createdAt: true,
  category: { select: { id: true, name: true } }
};

function requireAuth(context) {
  if (!context.user) {
    const err = new Error('Não autenticado. Envie um token Bearer válido.');
    err.extensions = { code: 'UNAUTHENTICATED', httpStatus: 401 };
    throw err;
  }
  return context.user;
}

const resolvers = {
  Query: {
    catalog: async (_, { name, limit = 20, offset = 0 }, { prisma }) => {
      const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
      const safeOffset = Math.max(Number(offset) || 0, 0);

      const where = {};
      if (typeof name === 'string' && name.trim()) {
        where.name = { contains: name.trim(), mode: 'insensitive' };
      }

      const [items, categories, totalItems] = await Promise.all([
        prisma.item.findMany({
          where,
          select: publicItemSelect,
          orderBy: { id: 'asc' },
          skip: safeOffset,
          take: safeLimit
        }),
        prisma.category.findMany({
          select: { id: true, name: true },
          orderBy: { id: 'asc' }
        }),
        prisma.item.count({ where })
      ]);

      return {
        items: items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() })),
        categories,
        totalItems
      };
    },

    myItems: async (_, __, context) => {
      const user = requireAuth(context);
      const where = user.role === 'ADMIN' ? {} : { ownerId: user.id };

      const items = await prisma.item.findMany({
        where,
        select: publicItemSelect,
        orderBy: { id: 'asc' }
      });

      return items.map((i) => ({ ...i, createdAt: i.createdAt.toISOString() }));
    },

    job: async (_, { id }, context) => {
      const user = requireAuth(context);
      const jobId = Number(id);
      if (!Number.isInteger(jobId) || jobId <= 0) {
        const err = new Error('ID de job inválido.');
        err.extensions = { code: 'BAD_USER_INPUT', httpStatus: 400 };
        throw err;
      }

      const job = await context.prisma.job.findUnique({ where: { id: jobId } });
      if (!job) return null;

      if (user.role !== 'ADMIN' && job.ownerId !== user.id) {
        const err = new Error('Acesso proibido a este job.');
        err.extensions = { code: 'FORBIDDEN', httpStatus: 403 };
        throw err;
      }

      return {
        ...job,
        createdAt: job.createdAt.toISOString(),
        updatedAt: job.updatedAt.toISOString()
      };
    }
  },

  Mutation: {
    requestExportJob: async (_, { format = 'JSON' }, context) => {
      const user = requireAuth(context);
      const validFormat = format === 'CSV' ? 'CSV' : 'JSON';

      const job = await context.prisma.job.create({
        data: {
          type: 'CATALOG_EXPORT',
          format: validFormat,
          status: 'PENDING',
          ownerId: user.id
        }
      });

      return {
        ...job,
        createdAt: job.createdAt.toISOString(),
        updatedAt: job.updatedAt.toISOString()
      };
    }
  }
};

module.exports = { resolvers };
