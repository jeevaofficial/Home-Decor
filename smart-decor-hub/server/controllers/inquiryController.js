const { prisma } = require("../config/prisma");
const { isValidUuid, serializeInquiry } = require("../utils/serializers");

// Create Inquiry
const createInquiry = async (req, res, next) => {
  try {
    const { name, phone, email, product, message } = req.body;
    const inquiry = await prisma.inquiry.create({
      data: {
        name,
        phone,
        email: email || "",
        product,
        message,
      },
    });

    return res.status(201).json(serializeInquiry(inquiry));
  } catch (error) {
    next(error);
  }
};

// Get All Inquiries
const getInquiries = async (req, res, next) => {
  try {
    const inquiries = await prisma.inquiry.findMany({
      orderBy: { createdAt: "desc" },
    });

    return res.json(inquiries.map(serializeInquiry));
  } catch (error) {
    next(error);
  }
};

const updateInquiryStatus = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid inquiry ID" });
    }

    const inquiry = await prisma.inquiry.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });

    if (!inquiry) {
      return res.status(404).json({
        message: "Inquiry not found",
      });
    }

    const updatedInquiry = await prisma.inquiry.update({
      where: { id: req.params.id },
      data: { status: req.body.status },
    });

    return res.json(serializeInquiry(updatedInquiry));
  } catch (error) {
    next(error);
  }
};

const deleteInquiry = async (req, res, next) => {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ message: "Invalid inquiry ID" });
    }

    const inquiry = await prisma.inquiry.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });

    if (!inquiry) {
      return res.status(404).json({
        message: "Inquiry not found",
      });
    }

    await prisma.inquiry.delete({ where: { id: req.params.id } });
    return res.json({ message: "Inquiry deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createInquiry,
  getInquiries,
  updateInquiryStatus,
  deleteInquiry,
};
