const { prisma, disconnectPrisma } = require("./prisma");

let connected = false;
let lastError = null;

const connectDB = async () => {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is not set in environment variables");
    }

    console.log("Connecting to PostgreSQL (Neon)...");
    await prisma.$queryRaw`SELECT 1`;
    connected = true;
    lastError = null;
    console.log("PostgreSQL connected successfully.");
  } catch (error) {
    connected = false;
    lastError = error.code || error.name || "CONNECTION_ERROR";
    console.error("PostgreSQL connection failed:", lastError);
    throw error;
  }
};

const checkDatabaseHealth = async () => {
  try {
    if (!process.env.DATABASE_URL) {
      connected = false;
      return false;
    }
    await prisma.$queryRaw`SELECT 1`;
    connected = true;
    lastError = null;
    return true;
  } catch (error) {
    connected = false;
    lastError = error.code || error.name || "CONNECTION_ERROR";
    return false;
  }
};

const isDatabaseConnected = () => connected;
const getLastDatabaseError = () => lastError;

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.checkDatabaseHealth = checkDatabaseHealth;
module.exports.isDatabaseConnected = isDatabaseConnected;
module.exports.getLastDatabaseError = getLastDatabaseError;
module.exports.disconnectDB = disconnectPrisma;
