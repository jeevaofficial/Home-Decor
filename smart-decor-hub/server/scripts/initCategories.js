require("dotenv").config();

const { prisma, disconnectPrisma } = require("../config/prisma");

const CORE_CATEGORIES = [
  {
    name: "Mosquito Nets",
    slug: "mosquito-nets",
    description:
      "Fibre, 304 grade Stainless Steel (SS), and sliding mosquito net solutions for windows and doors.",
    image: "",
  },
  {
    name: "Curtains",
    slug: "curtains",
    description:
      "Custom window and door curtains tailored to match your home and office interiors.",
    image: "",
  },
  {
    name: "Blinds",
    slug: "blinds",
    description:
      "Zebra blinds, roller blinds, PVC bamboo blinds, and office vertical blinds.",
    image: "",
  },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured in server/.env");
  }

  for (const cat of CORE_CATEGORIES) {
    const result = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
      select: { id: true, name: true, slug: true },
    });
    console.log(`Category ready: ${result.name} (${result.slug})`);
  }

  console.log("Safe category initialization completed (no data deleted).");
}

main()
  .catch((error) => {
    console.error("Category initialization failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
