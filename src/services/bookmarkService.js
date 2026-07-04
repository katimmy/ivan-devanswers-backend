import mongoose from "mongoose";
import Bookmark from "../models/Bookmark.js";
import Question from "../models/Question.js";
import { createAppError } from "../utils/createAppError.js";

const populateOptions = {
  path: "question",
  populate: [
    { path: "author", select: "name" },
    { path: "tags", select: "name description" },
  ],
};

export const createBookmarkService = async (userId, questionId) => {
  if (!mongoose.isValidObjectId(questionId)) {
    throw createAppError("Question not found", 404);
  }

  const question = await Question.findById(questionId);
  if (!question) {
    throw createAppError("Question not found", 404);
  }

  // Idempotent save: return the existing bookmark if already saved.
  const existing = await Bookmark.findOne({ user: userId, question: questionId });
  if (existing) {
    const populated = await existing.populate(populateOptions);
    return { bookmark: populated, created: false };
  }

  try {
    const bookmark = await Bookmark.create({ user: userId, question: questionId });
    const populated = await bookmark.populate(populateOptions);
    return { bookmark: populated, created: true };
  } catch (err) {
    // Handle the unique-index race: another request created it first.
    if (err.code === 11000) {
      const found = await Bookmark.findOne({
        user: userId,
        question: questionId,
      }).populate(populateOptions);
      // Only treat as idempotent if a bookmark for THIS question really exists.
      // Otherwise the duplicate-key came from a stale/misconfigured index and
      // must not be silently swallowed.
      if (found) {
        return { bookmark: found, created: false };
      }
    }
    throw err;
  }
};

export const removeBookmarkService = async (userId, questionId) => {
  const deleted = await Bookmark.findOneAndDelete({
    user: userId,
    question: questionId,
  });

  if (!deleted) {
    throw createAppError("Bookmark not found", 404);
  }

  return deleted;
};

export const fetchUserBookmarksService = async (userId) => {
  const bookmarks = await Bookmark.find({ user: userId })
    .populate(populateOptions)
    .sort({ createdAt: -1 });

  // Exclude orphans whose underlying question has been deleted.
  return bookmarks.filter((b) => b.question);
};
