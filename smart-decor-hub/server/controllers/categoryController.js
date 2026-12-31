const { prisma } = require("../config/prisma");
const { isValidUuid, serializeCategory } = require("../utils/serializers");
const { publicCache } = require("../utils/simpleCache");

const CATEGORIES_CACHE_KEY = "categories:all";

// Generate clean URL slug from text
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/--+/g, "-");
};

// @desc    Create a new category
// @route   POST /api/categories
// @access  Private/Admin
const createCategory = async (req, res, next) => {
  try {
    const { name, description, image } = req.body;
    const trimmedName = name.trim();
    const slug = slugify(trimmedName);

    const categoryExists = await prisma.category.findFirst({
      where: {
        OR: [
          { name: { equals: trimmedName, mode: "insensitive" } },
          { slug },
        ],
      },
      select: { id: true },
    });

    if (categoryExists) {
      return res.status(400).json({
        message: "Category already exists with this name",
      });
    }

    const category = await prisma.category.create({
      data: {
        name: trimmedName,
        slug,
        description: description || "",
        image: image || "",
      },
    });

    publicCache.clearByPrefix("categories:");
    return res.status(201).json(serializeCategory(category));
  } catch (error) {
    next(error);
  }
};

// @desc    Get all categories
// @route   GET /api/categories
// @access  Public
const getCategories = async (req, res, next) => {
  try {
    const cached = publicCache.get(CATEGORIES_CACHE_KEY);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      res.setHeader("Cache-Control", "public, max-age=60");
      return res.json(cached);
    }

    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    const serialized = categories.map(serializeCategory);
    publicCache.set(CATEGORIES_CACHE_KEY, serialized, 60000);
    res.setHeader("X-Cache", "MISS");
    res.setHeader("Cache-Control", "public, max-age=60");
    return res.json(serialized);
  } catch (error) {
    next(error);
  }
};

// @desc    Get single category by slug
// @route   GET /api/categories/:slug
// @access  Public
const getCategoryBySlug = async (req, res, next) => {
  try {
    const category = await prisma.category.findUnique({
      where: { slug: req.params.slug },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    if (!category) {
      return res.status(404).json({
        message: "Category not found",
      });
    }

    return res.json(serializeCategory(category));
  } catch (error) {
    next(error);
  }
};

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private/Admin
const updateCategory = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid category ID" });
    }

    const category = await prisma.category.findUnique({
      where: { id: req.params.id },
    });
    if (!category) {
      return res.status(404).json({
        message: "Category not found",
      });
    }

    const { name, description, image } = req.body;
    const data = {};

    if (name && name.trim() !== category.name) {
      const trimmedName = name.trim();
      const newSlug = slugify(trimmedName);

      const existingCategory = await prisma.category.findFirst({
        where: {
          NOT: { id: category.id },
          OR: [
            { name: { equals: trimmedName, mode: "insensitive" } },
            { slug: newSlug },
          ],
        },
        select: { id: true },
      });

      if (existingCategory) {
        return res.status(400).json({
          message: "Category already exists with this name",
        });
      }

      data.name = trimmedName;
      data.slug = newSlug;
    }

    if (description !== undefined) data.description = description;
    if (image !== undefined) data.image = image;

    const updatedCategory = await prisma.category.update({
      where: { id: category.id },
      data,
    });

    publicCache.clearByPrefix("categories:");
    return res.json(serializeCategory(updatedCategory));
  } catch (error) {
    next(error);
  }
};

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private/Admin
const deleteCategory = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid category ID" });
    }

    const category = await prisma.category.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!category) {
      return res.status(404).json({
        message: "Category not found",
      });
    }

    const attachedProduct = await prisma.product.findFirst({
      where: { categoryId: category.id },
      select: { id: true },
    });
    if (attachedProduct) {
      return res.status(400).json({
        message: "Cannot delete a category that still has products attached.",
      });
    }

    await prisma.category.delete({ where: { id: category.id } });
    publicCache.clearByPrefix("categories:");
    return res.json({ message: "Category deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCategory,
  getCategories,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
};
