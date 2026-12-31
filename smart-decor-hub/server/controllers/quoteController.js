const { prisma } = require("../config/prisma");
const { notifyNewQuote } = require("../services/notificationService");
const { isValidUuid, serializeQuote } = require("../utils/serializers");

// @desc    Create a new quote request (supports custom measurements without assuming price)
// @route   POST /api/quotes
// @access  Public
const createQuote = async (req, res, next) => {
  try {
    const { customerName, phone, email, product, width, height, notes, amount } =
      req.body;

    const quote = await prisma.$transaction(async (tx) => {
      const created = await tx.quote.create({
        data: {
          customerName,
          phone,
          email: email || "",
          product,
          width: width || "",
          height: height || "",
          notes: notes || "",
          amount: amount !== undefined && Number(amount) > 0 ? Number(amount) : 0,
        },
      });

      await notifyNewQuote(tx, created);
      return created;
    });

    return res.status(201).json(serializeQuote(quote));
  } catch (error) {
    next(error);
  }
};

// @desc    Get all quotes
// @route   GET /api/quotes
// @access  Private/Admin
const getQuotes = async (req, res, next) => {
  try {
    const quotes = await prisma.quote.findMany({
      orderBy: { createdAt: "desc" },
    });
    return res.json(quotes.map(serializeQuote));
  } catch (error) {
    next(error);
  }
};

// @desc    Get single quote by ID
// @route   GET /api/quotes/:id
// @access  Private/Admin
const getQuoteById = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid quote ID" });
    }

    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
    });
    if (!quote) {
      return res.status(404).json({
        message: "Quote request not found",
      });
    }
    return res.json(serializeQuote(quote));
  } catch (error) {
    next(error);
  }
};

// @desc    Update quote status (and optional admin-confirmed final amount)
// @route   PUT /api/quotes/:id
// @access  Private/Admin
const updateQuoteStatus = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid quote ID" });
    }

    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!quote) {
      return res.status(404).json({
        message: "Quote request not found",
      });
    }

    const { status, amount } = req.body;
    const data = { status };
    if (amount !== undefined && amount !== "" && !Number.isNaN(Number(amount))) {
      if (Number(amount) < 0) {
        return res.status(400).json({ message: "Amount cannot be negative" });
      }
      data.amount = Number(amount);
    }

    const updatedQuote = await prisma.quote.update({
      where: { id: req.params.id },
      data,
    });

    return res.json(serializeQuote(updatedQuote));
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a quote
// @route   DELETE /api/quotes/:id
// @access  Private/Admin
const deleteQuote = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid quote ID" });
    }

    const quote = await prisma.quote.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!quote) {
      return res.status(404).json({
        message: "Quote request not found",
      });
    }

    await prisma.quote.delete({ where: { id: req.params.id } });
    return res.json({ message: "Quote request deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createQuote,
  getQuotes,
  getQuoteById,
  updateQuoteStatus,
  deleteQuote,
};
