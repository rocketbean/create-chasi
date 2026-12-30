import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { drop, fingerprint, readable, run, temp } from "./helper.js";

let base = "", app = "";
beforeEach(() => {
  base = temp(); app = path.join(base, "app");
  fs.mkdirSync(path.join(app, "src/container/models"), { recursive: true });
  fs.writeFileSync(path.join(app, "package.json"), '{"name":"app","chasiVersion":"4.3.2"}');
  fs.writeFileSync(path.join(app, "src/container/models/user.ts"), "// mine");
});
afterEach(() => drop(base));
const create = (...args: string[]) => run(app, ["create", ...args]);
const read = (file: string) => fs.readFileSync(path.join(app, "src/container", file), "utf8");

test.each([
  ["-c", "Post", "controllers/PostController.ts", "class PostController "],
  ["-c", "user-profile", "controllers/UserProfileController.ts", "class UserProfileController "],
  ["-c", "userProfile", "controllers/UserProfileController.ts", "class UserProfileController "],
  ["-c", "my post", "controllers/MyPostController.ts", "class MyPostController "],
  ["-c", "UserController", "controllers/UserController.ts", "class UserController "],
  ["-c", "v1/Post", "controllers/v1/PostController.ts", 'from "../../../package/statics/Controller.js"'],
  ["-c", "v1\\admin\\Post", "controllers/v1/admin/PostController.ts", 'from "../../../../package/statics/Controller.js"'],
  ["-p", "MyServiceProvider", "services/MyServiceProvider.ts", "class MyServiceProvider "],
  ["-p", "Mail", "services/MailServiceProvider.ts", "class MailServiceProvider "],
  ["-p", "MailProvider", "services/MailServiceProvider.ts", "class MailServiceProvider "],
  ["-e", "UserCreatedEvent", "events/UserCreatedEvent.ts", "class UserCreatedEvent "],
  ["-e", "Prevent", "events/PreventEvent.ts", "class PreventEvent "],
  ["-w", "AuthMiddleware", "middlewares/AuthMiddleware.mw.ts", "next()"],
  ["-w", "Auth.mw", "middlewares/Auth.mw.ts", "next()"],
  ["-m", "blog-post", "models/BlogPost.ts", 'Model.connect<BlogPostInterface>("blogpost", blogPostSchema)'],
])("CHA-32: create %s %s", async (flag, name, file, text) => {
  const r = await create(name, flag);
  expect([r.code, r.out, r.err]).toEqual([0, `created src/container/${file}\n`, ""]);
  expect(read(file)).toContain(text);
});

test.each([["-c", "../../../../oops"], ["-c", "/oops"], ["-c", "C:\\oops"], ["-c", "a//b"], ["-c", "./x"], ["-m", "1st"], ["-m", ""], ["-m", "caf\u00e9"], ["-c", "a;b"], ["-c", "Controller"], ["-p", "ServiceProvider"], ["-m", "Model"], ["-m", "mongoose"], ["-m", "shop/Post"], ["-c", "con/Post"]])("CHA-32: refuses %s %s", async (flag, name) => {
  const before = fingerprint(base), r = await create(name, flag);
  expect([r.code, r.out]).toEqual([1, ""]);
  expect(r.err).toMatch(/^error: .+\n$/);
  expect(fingerprint(base)).toBe(before);
});

test("CHA-33: says what it made", async () => {
  const r = await create("Post", "-c", "-m", "-w", "-p", "-e");
  expect(r.out.trim().split("\n")).toEqual(["controllers/PostController.ts", "models/Post.ts", "middlewares/Post.mw.ts", "services/PostServiceProvider.ts", "events/PostEvent.ts"].map((f) => `created src/container/${f}`));
});

test("CHA-33: nothing chosen", async () => {
  const r = await create("Post");
  expect([r.code, r.out]).toEqual([1, ""]);
  expect(r.err).toContain("Choose what to make: -c (controller)");
});

test("CHA-33: a file that is there is never changed, also with other capitals, and nothing else is made", async () => {
  const before = fingerprint(base), r = await create("User", "-c", "-m");
  expect([r.code, r.out, r.err]).toEqual([1, "", "error: src/container/models/user.ts is there already, so nothing was made\n"]);
  expect(fingerprint(base)).toBe(before);
});

test("CHA-33: only in a Chasi project, and from each of its folders", async () => {
  const before = fingerprint(base), r = await run(base, ["create", "Post", "-c"]);
  expect([r.code, readable(r)]).toEqual([1, true]);
  expect(r.err).toContain("This is not a Chasi project");
  expect(fingerprint(base)).toBe(before);
  expect((await run(path.join(app, "src/container"), ["create", "Post", "-c"])).code).toBe(0);
  expect(fs.existsSync(path.join(app, "src/container/controllers/PostController.ts"))).toBe(true);
});
