const { prisma } = require("../config/prisma");
const { publicCache } = require("../utils/simpleCache");
const {
  isValidUuid,
  serializeProduct,
  toNumber,
} = require("../utils/serializers");

const resolveCategory = async (categoryInput) => {
  if (!categoryInput || typeof categoryInput !== "string") return null;
  const trimmed = categoryInput.trim();
  if (!trimmed) return null;

  if (isValidUuid(trimmed)) {
    const byId = await prisma.category.findUnique({ where: { id: trimmed } });
    if (byId) return byId;
  }

  return prisma.category.findFirst({
    where: {
      OR: [
        { name: { equals: trimmed, mode: "insensitive" } },
        { slug: { equals: trimmed.toLowerCase() } },
      ],
    },
  });
};

const pickProductData = (body, categoryId) => ({
  name: body.name,
  categoryId,
  price: Number(body.price),
  description: body.description,
  image: body.image || "",
  images: Array.isArray(body.images) ? body.images : [],
  brand: body.brand || "BEST HOME DECORS",
  features: Array.isArray(body.features) ? body.features : [],
  specifications:
    body.specifications && typeof body.specifications === "object"
      ? body.specifications
      : {},
  discount: body.discount !== undefined ? Number(body.discount) : 0,
  sku: body.sku,
  stock: body.stock !== undefined ? Math.floor(Number(body.stock)) : 0,
  isFeatured: Boolean(body.isFeatured),
  status: body.status || "Active",
});

// @desc    Create Product
// @route   POST /api/products
// @access  Private/Admin
const createProduct = async (req, res, next) => {
  try {
    const category = await resolveCategory(req.body.categoryId || req.body.category);
    if (!category) {
      return res.status(400).json({
        message: "Selected category does not exist. Please create it first.",
      });
    }

    const product = await prisma.product.create({
      data: pickProductData(req.body, category.id),
      include: { category: true },
    });

    publicCache.clearByPrefix("categories:");
    return res.status(201).json(serializeProduct(product));
  } catch (error) {
    next(error);
  }
};

// @desc    Get All Products
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const requestedLimit = parseInt(req.query.limit, 10) || 0;
    const limit = requestedLimit > 0 ? Math.min(requestedLimit, 100) : 200;
    const skip = (page - 1) * limit;

    const where = {};

    if (req.query.category && req.query.category !== "All") {
      const cat = String(req.query.category).trim();
      where.category = isValidUuid(cat)
        ? { id: cat }
        : {
            OR: [
              { name: { equals: cat, mode: "insensitive" } },
              { slug: { equals: cat.toLowerCase() } },
            ],
          };
    }

    if (req.query.brand) {
      where.brand = { equals: String(req.query.brand), mode: "insensitive" };
    }

    if (req.query.isFeatured !== undefined) {
      where.isFeatured = req.query.isFeatured === "true";
    }

    if (req.query.status) {
      const allowedStatuses = ["Active", "Draft", "Archived"];
      if (allowedStatuses.includes(req.query.status)) {
        where.status = req.query.status;
      }
    }

    if (req.query.priceMin || req.query.priceMax) {
      where.price = {};
      if (req.query.priceMin && !Number.isNaN(Number(req.query.priceMin))) {
        where.price.gte = Number(req.query.priceMin);
      }
      if (req.query.priceMax && !Number.isNaN(Number(req.query.priceMax))) {
        where.price.lte = Number(req.query.priceMax);
      }
    }

    if (req.query.search && req.query.search.trim() !== "") {
      const term = req.query.search.trim();
      where.OR = [
        { name: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { brand: { contains: term, mode: "insensitive" } },
        { sku: { contains: term, mode: "insensitive" } },
      ];
    }

    let orderBy = { createdAt: "desc" };
    if (req.query.sortBy) {
      switch (req.query.sortBy) {
        case "price-asc":
          orderBy = { price: "asc" };
          break;
        case "price-desc":
          orderBy = { price: "desc" };
          break;
        case "name-asc":
          orderBy = { name: "asc" };
          break;
        case "name-desc":
          orderBy = { name: "desc" };
          break;
        default:
          orderBy = { createdAt: "desc" };
      }
    }

    const totalProducts = await prisma.product.count({ where });

    const findArgs = {
      where,
      orderBy,
      include: { category: true },
    };

    if (limit > 0) {
      findArgs.skip = skip;
      findArgs.take = limit;
    }

    const products = await prisma.product.findMany(findArgs);

    return res.json({
      products: products.map(serializeProduct),
      totalProducts,
      totalPages: limit > 0 ? Math.ceil(totalProducts / limit) : 1,
      currentPage: page,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Single Product
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { category: true },
    });

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    return res.json(serializeProduct(product));
  } catch (error) {
    next(error);
  }
};

// @desc    Update Product
// @route   PUT /api/products/:id
// @access  Private/Admin
const updateProduct = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const existing = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const category = await resolveCategory(req.body.categoryId || req.body.category);
    if (!category) {
      return res.status(400).json({
        message: "Selected category does not exist.",
      });
    }

    const updatedProduct = await prisma.product.update({
      where: { id: req.params.id },
      data: pickProductData(req.body, category.id),
      include: { category: true },
    });

    publicCache.clearByPrefix("categories:");
    return res.json(serializeProduct(updatedProduct));
  } catch (error) {
    next(error);
  }
};

// @desc    Delete Product
// @route   DELETE /api/products/:id
// @access  Private/Admin
const deleteProduct = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid product ID" });
    }

    const existing = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    await prisma.product.delete({ where: { id: req.params.id } });
    publicCache.clearByPrefix("categories:");

    return res.json({
      message: "Product deleted",
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get live autocomplete search suggestions
// @route   GET /api/products/search/suggestions
// @access  Public
const getSearchSuggestions = async (req, res, next) => {
  try {
    const query = req.query.q ? String(req.query.q).trim() : "";
    if (!query) {
      return res.json({ products: [], categories: [] });
    }

    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: {
          status: "Active",
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { brand: { contains: query, mode: "insensitive" } },
            { sku: { contains: query, mode: "insensitive" } },
          ],
        },
        include: { category: { select: { name: true, slug: true } } },
        take: 5,
      }),
      prisma.category.findMany({
        where: { name: { contains: query, mode: "insensitive" } },
        select: { id: true, name: true, slug: true },
        take: 3,
      }),
    ]);

    return res.json({
      products: products.map((p) => ({
        _id: p.id,
        id: p.id,
        name: p.name,
        category: p.category ? p.category.name : "",
        brand: p.brand,
        image: p.image,
        price: toNumber(p.price),
        discount: toNumber(p.discount),
      })),
      categories: categories.map((c) => ({
        _id: c.id,
        id: c.id,
        name: c.name,
        slug: c.slug,
      })),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getSearchSuggestions,
};
