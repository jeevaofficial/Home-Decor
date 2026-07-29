const Product = require("../models/Product");
const Category = require("../models/Category");

// Create Product
const createProduct = async (req, res, next) => {
  try {
    const product = await Product.create(req.body);

    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
};

// Get All Products
const getProducts = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 0; // 0 or empty means all products
    const skip = (page - 1) * limit;

    // Filters
    const filter = {};

    if (req.query.category && req.query.category !== "All") {
      filter.category = req.query.category;
    }

    if (req.query.brand) {
      filter.brand = req.query.brand;
    }

    if (req.query.isFeatured) {
      filter.isFeatured = req.query.isFeatured === "true";
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    // Price filters
    if (req.query.priceMin || req.query.priceMax) {
      filter.price = {};
      if (req.query.priceMin) filter.price.$gte = Number(req.query.priceMin);
      if (req.query.priceMax) filter.price.$lte = Number(req.query.priceMax);
    }

    // Search query
    if (req.query.search && req.query.search.trim() !== "") {
      const searchRegex = new RegExp(req.query.search.trim(), "i");
      filter.$or = [
        { name: searchRegex },
        { description: searchRegex },
        { brand: searchRegex },
        { sku: searchRegex },
      ];
    }

    // Sorting
    let sort = { createdAt: -1 }; // default newest
    if (req.query.sortBy) {
      switch (req.query.sortBy) {
        case "price-asc":
          sort = { price: 1 };
          break;
        case "price-desc":
          sort = { price: -1 };
          break;
        case "name-asc":
          sort = { name: 1 };
          break;
        case "name-desc":
          sort = { name: -1 };
          break;
        default:
          sort = { createdAt: -1 };
      }
    }

    const totalProducts = await Product.countDocuments(filter);

    let query = Product.find(filter).sort(sort);
    if (limit > 0) {
      query = query.skip(skip).limit(limit);
    }

    const products = await query;

    res.json({
      products,
      totalProducts,
      totalPages: limit > 0 ? Math.ceil(totalProducts / limit) : 1,
      currentPage: page,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Product
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(
      req.params.id
    );

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.json(product);
  } catch (error) {
    next(error);
  }
};

// Update Product
const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(
      req.params.id
    );

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    const updatedProduct =
      await Product.findByIdAndUpdate(
        req.params.id,
        req.body,
        {
          new: true,
          runValidators: true,
        }
      );

    res.json(updatedProduct);
  } catch (error) {
    next(error);
  }
};

// Delete Product
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(
      req.params.id
    );

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    await product.deleteOne();

    res.json({
      message: "Product deleted",
    });
  } catch (error) {
    next(error);
  }
};

// Get live autocomplete search suggestions
const getSearchSuggestions = async (req, res, next) => {
  try {
    const query = req.query.q ? req.query.q.trim() : "";
    if (!query) {
      return res.json({ products: [], categories: [] });
    }

    const searchRegex = new RegExp(query, "i");

    // Parallel database query projection mapping
    const [products, categories] = await Promise.all([
      Product.find(
        {
          status: "Active",
          $or: [{ name: searchRegex }, { brand: searchRegex }, { sku: searchRegex }],
        },
        "_id name category brand image price discount"
      ).limit(5),
      Category.find({ name: searchRegex }, "name slug").limit(3),
    ]);

    res.json({ products, categories });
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
