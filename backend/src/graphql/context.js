const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const ALLOWED_ALGORITHMS = ['HS256'];

function buildGraphQLContext(req, prisma) {
  const authHeader = req.headers.authorization || '';
  let user = null;

  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const payload = jwt.verify(token, JWT_SECRET, { algorithms: ALLOWED_ALGORITHMS });
      const userId = Number(payload.sub);
      if (Number.isInteger(userId) && userId > 0 && payload.role) {
        user = { id: userId, role: String(payload.role) };
      }
    } catch {
      user = null;
    }
  }

  return { prisma, user };
}

module.exports = { buildGraphQLContext };
