import { searchQuestions } from "../services/searchService.js";
import { createAppError } from "../utils/createAppError.js";

export const search = async (req, res) => {
  const { q } = req.query;

  if (q === undefined || q === null) {
    throw createAppError("Search query is required.", 400);
  }

  const questions = await searchQuestions(q);

  res.status(200).json({
    success: true,
    message: "Search results fetched successfully",
    data: questions,
  });
};
