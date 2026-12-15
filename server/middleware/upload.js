const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const ROOT = path.join(__dirname, "..");
// Public: design images, served at /uploads/images
const IMAGE_DIR = path.join(ROOT, "uploads", "images");
// Private: files buyers download after purchase, never served statically
const FILE_DIR = path.join(ROOT, "storage", "design-files");
fs.mkdirSync(IMAGE_DIR, { recursive: true });
fs.mkdirSync(FILE_DIR, { recursive: true });

const IMAGE_TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const FILE_EXTS = [".gcode", ".nc", ".txt", ".pdf", ".dwg", ".dxf", ".stl", ".obj", ".ifc", ".zip"];

const randomName = (ext) => crypto.randomBytes(16).toString("hex") + ext;

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, file.fieldname === "images" ? IMAGE_DIR : FILE_DIR),
  filename: (req, file, cb) => {
    const ext =
      file.fieldname === "images"
        ? IMAGE_TYPES[file.mimetype]
        : path.extname(file.originalname).toLowerCase();
    cb(null, randomName(ext));
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === "images") {
    if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
    return cb(new Error("Images must be JPG, PNG or WebP"));
  }
  if (file.fieldname === "files") {
    if (FILE_EXTS.includes(path.extname(file.originalname).toLowerCase())) return cb(null, true);
    return cb(new Error(`Design files must be one of: ${FILE_EXTS.join(", ")}`));
  }
  cb(new Error("Unexpected upload field"));
};

const designUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024, files: 16 },
}).fields([
  { name: "images", maxCount: 8 },
  { name: "files", maxCount: 8 },
]);

// Wraps multer so upload errors become 400 responses
const handleDesignUpload = (req, res, next) =>
  designUpload(req, res, (err) => {
    if (err) {
      res.status(400);
      return next(err);
    }
    next();
  });

const removeStored = (dir, names) =>
  names.forEach((n) => fs.promises.unlink(path.join(dir, path.basename(n))).catch(() => {}));

module.exports = { handleDesignUpload, IMAGE_DIR, FILE_DIR, removeStored };
