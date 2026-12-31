const { Pool } = require("pg");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");

let poolInstance = null;
let prismaInstance = null;

function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }

  return new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS) || 10000,
  });
}

function getPrisma() {
  if (prismaInstance) {
    return prismaInstance;
  }

  poolInstance = createPool();
  const adapter = new PrismaPg(poolInstance);
  prismaInstance = new PrismaClient({ adapter });
  return prismaInstance;
}

const prisma = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === "then") return undefined;
      const client = getPrisma();
      const value = client[prop];
      return typeof value === "function" ? value.bind(client) : value;
    },
  }
);

async function disconnectPrisma() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}

module.exports = {
  prisma,
  getPrisma,
  disconnectPrisma,
};
