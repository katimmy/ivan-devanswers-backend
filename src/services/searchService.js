import Question from "../models/Question.js";
import Tag from "../models/Tag.js";
import User from "../models/User.js";
import { createAppError } from "../utils/createAppError.js";

export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 100;
export const SEARCH_RESULT_LIMIT = 100;

// Escape regex metacharacters so the query is matched literally.
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const searchQuestions = async (rawQuery) => {
  const query = (rawQuery ?? "").trim();

  if (!query) {
    throw createAppError("Search query is required.", 400);
  }
  if (query.length < MIN_QUERY_LENGTH) {
    throw createAppError("Search query must be at least 2 characters.", 400);
  }
  if (query.length > MAX_QUERY_LENGTH) {
    throw createAppError("Search query must be at most 100 characters.", 400);
  }

  const regex = new RegExp(escapeRegex(query), "i");

  const questions = await Question.find({
    $or: [{ title: regex }, { description: regex }],
  })
    .populate({ path: "author", select: "name", model: User })
    .populate({ path: "tags", model: Tag })
    .sort({ createdAt: -1 })
    .limit(SEARCH_RESULT_LIMIT);

  return questions;
};
