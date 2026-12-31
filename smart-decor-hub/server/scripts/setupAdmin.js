require("dotenv").config();

const readline = require("readline");
const bcrypt = require("bcryptjs");
const { prisma, disconnectPrisma } = require("../config/prisma");

const ask = (rl, prompt) =>
  new Promise((resolve) => rl.question(prompt, (answer) => resolve(answer.trim())));

const askHidden = (prompt) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    process.stdout.write(prompt);
    const onData = (char) => {
      const str = String(char);
      if (str === "\n" || str === "\r" || str === "\u0004") {
        process.stdin.removeListener("data", onData);
      } else {
        readline.clearLine(process.stdout, 0);
        readline.cursorTo(process.stdout, 0);
        process.stdout.write(prompt + "*".repeat(rl.line.length));
      }
    };
    process.stdin.on("data", onData);
    rl.question("", (answer) => {
      process.stdout.write("\n");
      rl.close();
      resolve(answer);
    });
  });

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured in server/.env");
  }

  let name = (process.env.ADMIN_NAME || "").trim();
  let email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  let password = process.env.ADMIN_PASSWORD || "";

  if (!name || !email) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    if (!name) name = (await ask(rl, "Admin full name: ")) || "Best Home Decors Admin";
    if (!email) email = (await ask(rl, "Admin email: ")).toLowerCase();
    rl.close();
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("A valid admin email is required.");
  }

  if (!password) {
    password = await askHidden("Admin password (min 8 chars, hidden): ");
  }

  if (!password || password.length < 8) {
    throw new Error("Admin password must be at least 8 characters long.");
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });

  if (existing) {
    if (existing.role === "admin") {
      console.log(`Admin account already exists for ${email}. No changes made.`);
      return;
    }
    throw new Error(
      `A non-admin user already exists for ${email}. Refusing to overwrite automatically.`
    );
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const admin = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: "admin",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  console.log("Initial admin account created successfully:");
  console.log(`  ID:    ${admin.id}`);
  console.log(`  Name:  ${admin.name}`);
  console.log(`  Email: ${admin.email}`);
  console.log(`  Role:  ${admin.role}`);
}

main()
  .catch((error) => {
    console.error("Admin setup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
