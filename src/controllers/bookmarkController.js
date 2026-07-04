import {
  createBookmarkService,
  removeBookmarkService,
  fetchUserBookmarksService,
} from "../services/bookmarkService.js";
import { createAppError } from "../utils/createAppError.js";

export const getBookmarks = async (req, res) => {
  const bookmarks = await fetchUserBookmarksService(req.user.id);

  res.status(200).json({
    success: true,
    message: "Bookmarks fetched successfully",
    data: bookmarks,
  });
};

export const addBookmark = async (req, res) => {
  const { questionId } = req.body;

  if (!questionId) {
    throw createAppError("questionId is required", 400);
  }

  const { bookmark, created } = await createBookmarkService(
    req.user.id,
    questionId,
  );

  res.status(created ? 201 : 200).json({
    success: true,
    message: created
      ? "Question bookmarked successfully"
      : "Question already bookmarked",
    data: bookmark,
  });
};

export const deleteBookmark = async (req, res) => {
  const { questionId } = req.params;

  const deleted = await removeBookmarkService(req.user.id, questionId);

  res.status(200).json({
    success: true,
    message: "Bookmark removed successfully",
    data: deleted,
  });
};
