import { beforeEach, beforeAll, describe, it, expect } from "vitest";
import request from "supertest";
// Import setup to initialize MongoDB
import '../setup.js';
import app from "../../src/app.js";
import Question from "../../src/models/Question.js";
import Tag from "../../src/models/Tag.js";
import Bookmark from "../../src/models/Bookmark.js";
import dotenv from "dotenv";
dotenv.config();

let jwtToken;
let mockUser;

beforeAll(async () => {
  ({ mockUser, jwtToken } = await createUserAndLogin());
});

beforeEach(async () => {
  await Bookmark.deleteMany({});
  await Question.deleteMany({});
  await Tag.deleteMany({});
});

async function createUserAndLogin(overrides = {}) {
  const email = overrides.email || `bmuser+${Date.now()}@example.com`;
  const password = "password123";

  const userRes = await request(app).post("/api/auth/register").send({
    name: overrides.name || "Bookmark User",
    email,
    password,
    isAdmin: false,
  });

  const loginRes = await request(app)
    .post("/api/auth/login")
    .send({ email, password });

  return {
    mockUser: userRes.body.data,
    jwtToken: loginRes.body.data.token,
  };
}

async function createQuestion(title = "BM Question") {
  const tag = new Tag({ name: `tag-${Date.now()}-${Math.random()}` });
  await tag.save();
  const question = new Question({
    title,
    description: "Bookmark test description",
    tags: [tag._id],
    author: mockUser._id,
  });
  await question.save();
  return question;
}

const auth = () => ({ Authorization: `Bearer ${jwtToken}` });

describe("Bookmarks API", () => {
  it("POST /api/bookmarks -> saves a question (201) with the question populated", async () => {
    const q = await createQuestion();

    const res = await request(app)
      .post("/api/bookmarks")
      .set(auth())
      .send({ questionId: q._id });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.question._id).toBe(q._id.toString());
  });

  it("lets a user bookmark MORE THAN ONE question and lists them all", async () => {
    const q1 = await createQuestion("First question");
    const q2 = await createQuestion("Second question");
    const q3 = await createQuestion("Third question");

    for (const q of [q1, q2, q3]) {
      const res = await request(app)
        .post("/api/bookmarks")
        .set(auth())
        .send({ questionId: q._id });
      expect(res.status).toBe(201);
    }

    const listRes = await request(app).get("/api/bookmarks").set(auth());

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(3);
    const savedIds = listRes.body.data.map((b) => b.question._id);
    expect(savedIds).toContain(q1._id.toString());
    expect(savedIds).toContain(q2._id.toString());
    expect(savedIds).toContain(q3._id.toString());
  });

  it("POST twice for the same question is idempotent (200, no duplicate)", async () => {
    const q = await createQuestion();

    const first = await request(app)
      .post("/api/bookmarks")
      .set(auth())
      .send({ questionId: q._id });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post("/api/bookmarks")
      .set(auth())
      .send({ questionId: q._id });
    expect(second.status).toBe(200);

    const listRes = await request(app).get("/api/bookmarks").set(auth());
    expect(listRes.body.data).toHaveLength(1);
  });

  it("POST without questionId -> 400", async () => {
    const res = await request(app).post("/api/bookmarks").set(auth()).send({});
    expect(res.status).toBe(400);
  });

  it("POST with a non-existent question -> 404", async () => {
    const res = await request(app)
      .post("/api/bookmarks")
      .set(auth())
      .send({ questionId: "64b7f0000000000000000000" });
    expect(res.status).toBe(404);
  });

  it("DELETE removes one bookmark and leaves the others intact", async () => {
    const q1 = await createQuestion("Keep me");
    const q2 = await createQuestion("Remove me");

    for (const q of [q1, q2]) {
      await request(app).post("/api/bookmarks").set(auth()).send({ questionId: q._id });
    }

    const delRes = await request(app)
      .delete(`/api/bookmarks/${q2._id}`)
      .set(auth());
    expect(delRes.status).toBe(200);

    const listRes = await request(app).get("/api/bookmarks").set(auth());
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].question._id).toBe(q1._id.toString());
  });

  it("DELETE a bookmark that does not exist -> 404", async () => {
    const q = await createQuestion();
    const res = await request(app).delete(`/api/bookmarks/${q._id}`).set(auth());
    expect(res.status).toBe(404);
  });

  it("all bookmark endpoints require auth -> 401 without a token", async () => {
    const getRes = await request(app).get("/api/bookmarks");
    const postRes = await request(app).post("/api/bookmarks").send({ questionId: "x" });
    const delRes = await request(app).delete("/api/bookmarks/x");
    expect(getRes.status).toBe(401);
    expect(postRes.status).toBe(401);
    expect(delRes.status).toBe(401);
  });
});
