require("dotenv").config();

const { prisma, disconnectPrisma } = require("../config/prisma");

const SAMPLE_CATEGORIES = [
  {
    name: "Mosquito Nets",
    slug: "mosquito-nets",
    description:
      "Fibre, 304 grade Stainless Steel (SS), pleated, roller, magnetic, and sliding mosquito net solutions for windows and doors.",
    image: "/images/catalogue/sliding-mosquito-net.png",
  },
  {
    name: "Curtains",
    slug: "curtains",
    description:
      "Custom window and door curtains tailored to your home and office interiors.",
    image: "/images/catalogue/premium-curtain.png",
  },
  {
    name: "Blinds",
    slug: "blinds",
    description:
      "Roller, zebra, venetian, vertical, bamboo, and PVC panel blinds for light control and privacy.",
    image: "/images/catalogue/zebra-blind.png",
  },
];

// Clearly marked sample entries.
// Real business pricing, stock, and discounts are intentionally left at 0 (Price on Request)
// so customers request a confirmed quote until the admin updates real values.
const SAMPLE_PRODUCTS = [
  // MOSQUITO NETS (4)
  {
    name: "Pleated Mosquito Net",
    categoryName: "Mosquito Nets",
    sku: "SAMPLE-MOS-01",
    productType: "Pleated",
    description:
      "[SAMPLE ENTRY] Smooth-folding pleated mesh system designed for wide balcony doors, French doors, and large windows. Final dimensions, colour, and pricing are confirmed after site measurement.",
    image: "/images/catalogue/sliding-mosquito-net.png",
    images: [
      "/images/catalogue/sliding-mosquito-net.png",
      "/images/catalogue/fibre-mosquito-net.png",
    ],
    features: ["Retractable pleated mesh", "Low-profile bottom track", "Custom-fit sizing"],
  },
  {
    name: "Sliding Mosquito Net",
    categoryName: "Mosquito Nets",
    sku: "SAMPLE-MOS-02",
    productType: "Sliding",
    description:
      "[SAMPLE ENTRY] Durable sliding mesh panel built for aluminium and uPVC sliding windows and doors. Request a custom quote for frame finish and exact measurements.",
    image: "/images/catalogue/sliding-mosquito-net.png",
    images: [
      "/images/catalogue/sliding-mosquito-net.png",
      "/images/catalogue/ss-mosquito-net.png",
    ],
    features: ["Smooth sliding rollers", "Custom frame colours", "Suitable for sliding windows & doors"],
  },
  {
    name: "Roller Mosquito Net",
    categoryName: "Mosquito Nets",
    sku: "SAMPLE-MOS-03",
    productType: "Roller",
    description:
      "[SAMPLE ENTRY] Space-saving roll-up window mosquito screen that retracts neatly into a compact top casing when not in use. Contact us for custom measurement and pricing.",
    image: "/images/catalogue/fibre-mosquito-net.png",
    images: [
      "/images/catalogue/fibre-mosquito-net.png",
      "/images/catalogue/sliding-mosquito-net.png",
    ],
    features: ["Compact top housing", "Pull-down retraction", "Easy window access"],
  },
  {
    name: "Magnetic Mosquito Net",
    categoryName: "Mosquito Nets",
    sku: "SAMPLE-MOS-04",
    productType: "Magnetic",
    description:
      "[SAMPLE ENTRY] Detachable magnetic-closure mosquito screen for easy cleaning and ventilation. Share your window dimensions to receive an accurate quotation.",
    image: "/images/catalogue/ss-mosquito-net.png",
    images: [
      "/images/catalogue/ss-mosquito-net.png",
      "/images/catalogue/fibre-mosquito-net.png",
    ],
    features: ["Magnetic edge closure", "Detachable for washing", "Custom-sized mesh"],
  },

  // CURTAINS (4)
  {
    name: "Blackout Curtains",
    categoryName: "Curtains",
    sku: "SAMPLE-CUR-01",
    productType: "Blackout",
    description:
      "[SAMPLE ENTRY] Room-darkening custom curtains ideal for bedrooms and home media rooms. Final fabric selection, width, height, and stitching charges are quoted after consultation.",
    image: "/images/catalogue/premium-curtain.png",
    images: [
      "/images/catalogue/premium-curtain.png",
      "/images/catalogue/luxury-curtain.png",
    ],
    features: ["Light-blocking fabric options", "Privacy focused", "Made-to-measure tailoring"],
  },
  {
    name: "Sheer Curtains",
    categoryName: "Curtains",
    sku: "SAMPLE-CUR-02",
    productType: "Sheer",
    description:
      "[SAMPLE ENTRY] Lightweight translucent curtains that soften daylight while maintaining an airy interior feel. Request a quote with your window width and drop height.",
    image: "/images/catalogue/designer-curtain.png",
    images: [
      "/images/catalogue/designer-curtain.png",
      "/images/catalogue/custom-curtain.png",
    ],
    features: ["Soft diffused daylight", "Lightweight drape", "Pairs well with blackout layers"],
  },
  {
    name: "Eyelet Curtains",
    categoryName: "Curtains",
    sku: "SAMPLE-CUR-03",
    productType: "Eyelet",
    description:
      "[SAMPLE ENTRY] Modern ring-top curtains that glide smoothly along curtain rods with crisp even pleats. Custom rod sizing and fabric pricing confirmed by our team.",
    image: "/images/catalogue/custom-curtain.png",
    images: [
      "/images/catalogue/custom-curtain.png",
      "/images/catalogue/premium-curtain.png",
    ],
    features: ["Smooth eyelet rings", "Neat uniform folds", "Custom lengths available"],
  },
  {
    name: "Double Layer Curtains",
    categoryName: "Curtains",
    sku: "SAMPLE-CUR-04",
    productType: "Double Layer",
    description:
      "[SAMPLE ENTRY] Dual-track combination pairing a daytime sheer curtain with a privacy or blackout outer drape. Submit your measurements for a tailored quotation.",
    image: "/images/catalogue/luxury-curtain.png",
    images: [
      "/images/catalogue/luxury-curtain.png",
      "/images/catalogue/designer-curtain.png",
    ],
    features: ["Sheer + blackout layering", "Flexible day & night privacy", "Custom dual-track fitting"],
  },

  // BLINDS (6)
  {
    name: "Roller Blinds",
    categoryName: "Blinds",
    sku: "SAMPLE-BLD-01",
    productType: "Roller",
    description:
      "[SAMPLE ENTRY] Clean, minimal fabric roller blinds for homes and offices with smooth chain operation. Custom fabric grade and pricing provided upon quote request.",
    image: "/images/catalogue/roller-blind.png",
    images: [
      "/images/catalogue/roller-blind.png",
      "/images/catalogue/zebra-blind.png",
    ],
    features: ["Smooth roll-up mechanism", "Sunscreen or blackout options", "Custom window sizing"],
  },
  {
    name: "Zebra Blinds",
    categoryName: "Blinds",
    sku: "SAMPLE-BLD-02",
    productType: "Zebra",
    description:
      "[SAMPLE ENTRY] Dual-layered sheer and solid stripe blinds for effortless light filtering and daytime privacy. Submit window dimensions for a custom quote.",
    image: "/images/catalogue/zebra-blind.png",
    images: [
      "/images/catalogue/zebra-blind.png",
      "/images/catalogue/roller-blind.png",
    ],
    features: ["Alternating sheer & solid bands", "Day-to-night light control", "Modern sleek profile"],
  },
  {
    name: "Venetian Blinds",
    categoryName: "Blinds",
    sku: "SAMPLE-BLD-03",
    productType: "Venetian",
    description:
      "[SAMPLE ENTRY] Classic horizontal slat blinds offering precise tilt control over sunlight and airflow. Request a custom quotation for slat finish and dimensions.",
    image: "/images/catalogue/zebra-blind.png",
    images: [
      "/images/catalogue/zebra-blind.png",
      "/images/catalogue/vertical-blind.png",
    ],
    features: ["Tilting horizontal slats", "Vertical lift operation", "Precise daylight control"],
  },
  {
    name: "Vertical Blinds",
    categoryName: "Blinds",
    sku: "SAMPLE-BLD-04",
    productType: "Vertical",
    description:
      "[SAMPLE ENTRY] Practical vertical louver blinds designed for large office windows, glass partitions, and patio doors. Contact us for measurement and pricing.",
    image: "/images/catalogue/vertical-blind.png",
    images: [
      "/images/catalogue/vertical-blind.png",
      "/images/catalogue/roller-blind.png",
    ],
    features: ["Rotating vertical louvers", "Ideal for wide spans", "Easy glare reduction"],
  },
  {
    name: "Bamboo Blinds",
    categoryName: "Blinds",
    sku: "SAMPLE-BLD-05",
    productType: "Bamboo",
    description:
      "[SAMPLE ENTRY] Natural-look woven matchstick blinds suited for balconies, patios, and rustic interiors. Final weather-resistant finish and pricing confirmed via quote.",
    image: "/images/catalogue/bamboo-blind.png",
    images: [
      "/images/catalogue/bamboo-blind.png",
      "/images/catalogue/roller-blind.png",
    ],
    features: ["Warm organic texture", "Roll-up cord control", "Balcony & indoor options"],
  },
  {
    name: "PVC Panel Blinds",
    categoryName: "Blinds",
    sku: "SAMPLE-BLD-06",
    productType: "PVC Panel",
    description:
      "[SAMPLE ENTRY] Easy-to-clean PVC panel blinds suitable for moisture-prone windows, balconies, and commercial spaces. Submit dimensions for a custom quote.",
    image: "/images/catalogue/vertical-blind.png",
    images: [
      "/images/catalogue/vertical-blind.png",
      "/images/catalogue/bamboo-blind.png",
    ],
    features: ["Moisture-resistant PVC panels", "Low-maintenance cleaning", "Custom track fitting"],
  },
];

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SAMPLE_CATALOGUE !== "true") {
    throw new Error(
      "Refusing to insert sample catalogue entries in production without ALLOW_SAMPLE_CATALOGUE=true."
    );
  }

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured in server/.env");
  }

  // Ensure the 3 core categories exist without deleting or overwriting existing records
  const categoryMap = new Map();
  for (const cat of SAMPLE_CATEGORIES) {
    const existing = await prisma.category.findUnique({ where: { slug: cat.slug } });
    if (existing) {
      // Only fill image if currently blank
      const updated = !existing.image
        ? await prisma.category.update({
            where: { id: existing.id },
            data: { image: cat.image },
          })
        : existing;
      categoryMap.set(updated.name, updated.id);
      console.log(`Category ready: ${updated.name}`);
    } else {
      const created = await prisma.category.create({ data: cat });
      categoryMap.set(created.name, created.id);
      console.log(`Category created: ${created.name}`);
    }
  }

  // Safely upsert each sample product by unique SKU (never deletes or overwrites real edits)
  let createdCount = 0;
  let skippedCount = 0;

  for (const item of SAMPLE_PRODUCTS) {
    const categoryId = categoryMap.get(item.categoryName);
    if (!categoryId) {
      throw new Error(`Missing category ID for "${item.categoryName}"`);
    }

    const existing = await prisma.product.findUnique({
      where: { sku: item.sku },
      select: { id: true, name: true },
    });

    if (existing) {
      skippedCount += 1;
      console.log(`Skipped existing sample entry: ${item.name} (${item.sku})`);
      continue;
    }

    await prisma.product.create({
      data: {
        name: item.name,
        categoryId,
        price: 0,
        discount: 0,
        stock: 0,
        brand: "BEST HOME DECORS",
        sku: item.sku,
        description: item.description,
        image: item.image,
        images: item.images,
        features: item.features,
        specifications: {
          "Entry Type": "Sample Catalogue Item",
          "Product Type": item.productType,
          "Pricing": "Request Quote (set by admin before enabling checkout)",
          "Sizing": "Made to measure / custom installation",
        },
        isFeatured: ["SAMPLE-MOS-01", "SAMPLE-CUR-01", "SAMPLE-BLD-02"].includes(item.sku),
        status: "Active",
      },
    });
    createdCount += 1;
    console.log(`Created sample entry: ${item.name} (${item.sku})`);
  }

  console.log(
    `Sample catalogue complete. Created: ${createdCount}, Skipped (already present): ${skippedCount}. No records deleted.`
  );
}

main()
  .catch((error) => {
    console.error("Sample catalogue setup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
