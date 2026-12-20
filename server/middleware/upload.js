const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { IMAGE_DIR, FILE_DIR, storeUploads, usingCloud } = require("../config/storage");

// Cloudinary's free plan takes files up to 10 MB; local disk allows more
const MAX_MB = usingCloud() ? 10 : 50;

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
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 16 },
}).fields([
  { name: "images", maxCount: 8 },
  { name: "files", maxCount: 8 },
]);

// Wraps multer so upload errors become 400 responses, then moves the uploads
// to their permanent storage (see config/storage.js). Each uploaded file gets
// f.ref, the value to record on the design.
const handleDesignUpload = (req, res, next) =>
  designUpload(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") err.message = `Each file must be ${MAX_MB} MB or smaller`;
      res.status(400);
      return next(err);
    }
    storeUploads(req).then(
      () => next(),
      (error) => {
        res.status(error.statusCode || 500);
        next(error);
      }
    );
  });

module.exports = { handleDesignUpload };
