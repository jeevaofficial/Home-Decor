const express = require("express");
const multer = require("multer");
const fs = require("fs");
const upload = require("../middleware/uploadMiddleware");
const cloudinary = require("../config/cloudinary");
const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();

// Validate actual binary magic bytes so spoofed extensions/MIME headers are rejected
const hasValidImageSignature = (filePath) => {
  const fd = fs.openSync(filePath, "r");
  try {
    const buffer = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buffer, 0, 12, 0);
    if (bytesRead < 12) return false;

    // JPEG: FF D8 FF
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    // WebP: RIFF....WEBP
    const isWebp =
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP";

    return isJpeg || isPng || isWebp;
  } finally {
    fs.closeSync(fd);
  }
};

const safeUnlink = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Ignore cleanup errors
  }
};

const processUploadedFile = async (file, req) => {
  if (!hasValidImageSignature(file.path)) {
    safeUnlink(file.path);
    const err = new Error("Uploaded file content is not a valid JPG, PNG, or WebP image.");
    err.statusCode = 400;
    throw err;
  }

  if (cloudinary.isConfigured) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: "smart-decor-products",
        resource_type: "image",
      });
      safeUnlink(file.path);
      return result.secure_url;
    } catch (cloudinaryError) {
      console.warn("Cloudinary upload failed, falling back to local storage:", cloudinaryError.message);
    }
  }

  return `${req.protocol}://${req.get("host")}/uploads/${file.filename}`;
};

const uploadSingleImage = upload.single("image");

router.post("/", protect, admin, (req, res) => {
  uploadSingleImage(req, res, async (error) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ message: error.message });
    }
    if (error) {
      return res.status(error.statusCode || 500).json({
        message: error.message || "Image upload failed",
      });
    }
    if (!req.file) {
      return res.status(400).json({
        message: 'No image file uploaded. Use multipart/form-data with field "image".',
      });
    }

    try {
      const imageUrl = await processUploadedFile(req.file, req);
      return res.status(201).json({ imageUrl });
    } catch (err) {
      safeUnlink(req.file.path);
      return res.status(err.statusCode || 500).json({
        message: err.message || "Image validation failed",
      });
    }
  });
});

const uploadMultipleImages = upload.array("images", 5);

router.post("/multiple", protect, admin, (req, res) => {
  uploadMultipleImages(req, res, async (error) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ message: error.message });
    }
    if (error) {
      return res.status(error.statusCode || 500).json({
        message: error.message || "Image upload failed",
      });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: 'No files uploaded. Use multipart/form-data with field "images".',
      });
    }

    try {
      const imageUrls = [];
      for (const file of req.files) {
        const url = await processUploadedFile(file, req);
        imageUrls.push(url);
      }
      return res.status(201).json({ imageUrls });
    } catch (err) {
      for (const file of req.files) safeUnlink(file.path);
      return res.status(err.statusCode || 500).json({
        message: err.message || "Image validation failed",
      });
    }
  });
});

module.exports = router;
