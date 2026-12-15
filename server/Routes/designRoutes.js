const express = require("express");
const {
  listDesigns,
  myDesigns,
  getDesign,
  createDesign,
  updateDesign,
  deleteDesign,
  downloadFile,
} = require("../controllers/designControllers");
const { protect, optionalAuth, requireRole } = require("../middleware/authMiddleWare");
const { handleDesignUpload } = require("../middleware/upload");

const router = express.Router();

router.get("/", listDesigns);
router.get("/mine", protect, requireRole("architect"), myDesigns);
router.post("/", protect, requireRole("architect"), handleDesignUpload, createDesign);
router.get("/:id", optionalAuth, getDesign);
router.put("/:id", protect, requireRole("architect"), handleDesignUpload, updateDesign);
router.delete("/:id", protect, requireRole("architect"), deleteDesign);
router.get("/:id/files/:fileId", protect, downloadFile);

module.exports = router;
