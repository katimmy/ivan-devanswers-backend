import express from "express";
import {
  getBookmarks,
  addBookmark,
  deleteBookmark,
} from "../controllers/bookmarkController.js";
import authenticate from "../middleware/authHandler.js";

const router = express.Router();

// All bookmark routes require authentication.
router.get("/", authenticate, getBookmarks);
router.post("/", authenticate, addBookmark);
router.delete("/:questionId", authenticate, deleteBookmark);

export default router;
