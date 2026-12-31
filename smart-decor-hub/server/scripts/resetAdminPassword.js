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

  let email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  let newPassword = process.env.ADMIN_NEW_PASSWORD || "";

  if (!email) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    email = (await ask(rl, "Admin email to reset: ")).toLowerCase();
    rl.close();
  }

  const admin = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, role: true },
  });

  if (!admin) {
    throw new Error(`No account found for ${email}`);
  }
  if (admin.role !== "admin") {
    throw new Error(`Account ${email} is not an admin account. Refusing to reset.`);
  }

  if (!newPassword) {
    newPassword = await askHidden("New admin password (min 8 chars, hidden): ");
  }
  if (!newPassword || newPassword.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  await prisma.user.update({
    where: { id: admin.id },
    data: { password: hashedPassword },
  });

  console.log(`Admin password updated successfully for ${admin.email}.`);
}

main()
  .catch((error) => {
    console.error("Password reset failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
