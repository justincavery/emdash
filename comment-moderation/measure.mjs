// Run from the EmDash prototype checkout after the root build. All data is local and synthetic.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require = createRequire(resolve("package.json"));
const { Miniflare } = require("./node_modules/.pnpm/node_modules/miniflare");
const { Kysely } = require("./packages/core/node_modules/kysely");
const { RawBindingD1Dialect } = await import(resolve("packages/cloudflare/src/db/d1-dialect.ts"));
const { handleCommentInbox, handleCommentGet } = await import(
	resolve("packages/core/src/api/handlers/comments.ts")
);
const migration = await import(
	resolve("packages/core/src/database/migrations/102_comment_replies_index.ts")
);
const rootId = "01K00000000000000000000000";
const mf = new Miniflare({
	modules: true,
	script: 'export default { fetch() { return new Response("OK"); } }',
	d1Databases: ["DB"],
	compatibilityDate: "2026-03-01",
	host: "127.0.0.1",
	port: 0,
});
try {
	const d1 = await mf.getD1Database("DB");
	const run = (text, ...args) =>
		d1
			.prepare(text)
			.bind(...args)
			.all();
	const reads = [];
	const metered = {
		prepare(text) {
			return {
				bind(...args) {
					return {
						async all() {
							const result = await run(text, ...args);
							if (!text.toLowerCase().includes("create index"))
								assert.equal(result.meta.rows_written, 0);
							assert(args.length <= 100);
							reads.push({ rows: result.meta.rows_read, meta: result.meta, args, text });
							return result;
						},
					};
				},
			};
		},
	};
	const db = new Kysely({ dialect: new RawBindingD1Dialect({ database: metered }) });
	await run(
		"CREATE TABLE _emdash_comments (id TEXT PRIMARY KEY, collection TEXT NOT NULL, content_id TEXT NOT NULL, parent_id TEXT REFERENCES _emdash_comments(id) ON DELETE CASCADE, author_name TEXT NOT NULL DEFAULT 'Casey', author_email TEXT NOT NULL DEFAULT 'casey@example.org', author_user_id TEXT, body TEXT NOT NULL DEFAULT 'Are the old links still active?', status TEXT NOT NULL DEFAULT 'pending', ip_hash TEXT, user_agent TEXT, moderation_metadata TEXT, created_at TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)",
	);
	await run("CREATE INDEX idx_comments_author_email ON _emdash_comments(author_email)");
	await run("CREATE INDEX idx_comments_author_user ON _emdash_comments(author_user_id)");
	await run("CREATE INDEX idx_comments_status ON _emdash_comments(status,created_at)");
	await run("CREATE INDEX idx_comments_content ON _emdash_comments(collection,content_id,status)");
	await run("CREATE INDEX idx_comments_parent ON _emdash_comments(parent_id)");
	for (const status of ["pending", "approved", "spam", "trash"]) {
		await run(
			"CREATE INDEX idx_comments_" +
				status +
				" ON _emdash_comments(id) WHERE status = '" +
				status +
				"'",
		);
	}
	await run(
		"CREATE TABLE _emdash_collections (id TEXT PRIMARY KEY, slug TEXT UNIQUE, title_field TEXT, hidden INTEGER DEFAULT 0)",
	);
	await run(
		"CREATE TABLE _emdash_fields (collection_id TEXT, slug TEXT, type TEXT, UNIQUE(collection_id,slug))",
	);
	await run("CREATE INDEX idx_fields_collection ON _emdash_fields(collection_id)");
	for (let i = 0; i < 6; i++) {
		const collection = "blog" + i;
		await run(
			"INSERT INTO _emdash_collections(id,slug,title_field) VALUES (?,?,?)",
			collection,
			collection,
			"title",
		);
		for (const field of ["title", "summary", "body", "cover", "byline"]) {
			await run(
				"INSERT INTO _emdash_fields VALUES (?,?,?)",
				collection,
				field,
				field === "title" ? "string" : "text",
			);
		}
		await run(
			"CREATE TABLE ec_" +
				collection +
				" (id TEXT PRIMARY KEY, slug TEXT, locale TEXT DEFAULT 'en', title TEXT, status TEXT DEFAULT 'published', published_at TEXT, deleted_at TEXT)",
		);
		await run(
			"WITH RECURSIVE seq(k) AS (VALUES(0) UNION ALL SELECT k+1 FROM seq WHERE k<99) INSERT INTO ec_" +
				collection +
				" (id,slug,title) SELECT 'p'||k, 'post-'||k, 'Post '||k FROM seq",
		);
	}
	const total = () => reads.reduce((n, r) => n + r.rows, 0);
	const plan = async ({ text, args }) =>
		(await run("EXPLAIN QUERY PLAN " + text, ...args)).results.map((r) => r.detail);
	async function scenario(name, size, collections, entries, threaded = false) {
		await run("DELETE FROM _emdash_comments");
		if (threaded)
			await run(
				"INSERT INTO _emdash_comments(id,collection,content_id,status,created_at) VALUES (?,'blog0','p0','approved','2024-01-01T00:00:00.000Z')",
				rootId,
			);
		if (size)
			await run(
				"WITH RECURSIVE seq(k) AS (VALUES(0) UNION ALL SELECT k+1 FROM seq WHERE k+1<?) INSERT INTO _emdash_comments (id,collection,content_id,parent_id,created_at) SELECT printf('%026d',k+1), 'blog'||CAST(k%? AS INTEGER), 'p'||CAST(k%? AS INTEGER), ?, strftime('%Y-%m-%dT%H:%M:%S.000Z', 1704153600+k, 'unixepoch') FROM seq",
				size,
				collections,
				entries,
				threaded ? rootId : null,
			);
		const baseline = await run(
			"SELECT * FROM _emdash_comments WHERE status=? ORDER BY created_at DESC,id DESC LIMIT ?",
			"pending",
			51,
		);
		reads.length = 0;
		const inbox = await handleCommentInbox(db, { includeEntries: true });
		assert(inbox.success);
		assert.equal(inbox.data.items.length, Math.min(size, 50));
		for (const comment of inbox.data.items) {
			assert.equal(comment.entry.title, "Post " + comment.contentId.slice(1));
			assert.equal(comment.parent?.id, threaded ? rootId : undefined);
		}
		console.log(
			name,
			JSON.stringify({
				baseline: baseline.meta.rows_read,
				queries: reads.length,
				rows: total(),
				delta: total() - baseline.meta.rows_read,
				perQuery: reads.map((r) => r.rows),
			}),
		);
		if (name === "busy") console.log("inbox plan", await plan(reads[0]));
		if (!threaded) return;
		reads.length = 0;
		const root = await handleCommentGet(db, rootId, { replies: true });
		assert(root.success);
		assert.equal(root.data.replies.items.length, Math.min(10, size));
		console.log(
			name + " open",
			JSON.stringify({ queries: reads.length, rows: total(), perQuery: reads.map((r) => r.rows) }),
		);
		if (name.includes("large")) console.log("replies plan", await plan(reads[1]));
		if (!root.data.replies.nextCursor) return;
		reads.length = 0;
		const next = await handleCommentGet(db, rootId, {
			replies: true,
			cursor: root.data.replies.nextCursor,
		});
		assert(next.success);
		assert.equal(next.data.replies.items[0].id, "11".padStart(26, "0"));
		console.log(name + " next", JSON.stringify({ queries: reads.length, rows: total() }));
	}
	async function writes() {
		const insert =
			"INSERT INTO _emdash_comments(id,collection,content_id,status,created_at,parent_id) VALUES ('write-test','blog0','p0','pending','2026-01-01T00:00:00.000Z',?)";
		const remove = "DELETE FROM _emdash_comments WHERE id='write-test'";
		const parent = await run(insert, null);
		await run(remove);
		const child = await run(insert, rootId);
		const status = await run("UPDATE _emdash_comments SET status='approved' WHERE id='write-test'");
		const removed = await run(remove);
		return [parent, child, status, removed].map((r) => r.meta.rows_written);
	}
	await scenario("large before index", 2000, 1, 1, true);
	const beforeWrites = await writes();
	const beforeSize = (await run("SELECT count(*) FROM _emdash_comments")).meta.size_after;
	reads.length = 0;
	await migration.up(db);
	const index = reads[0].meta;
	const afterWrites = await writes();
	console.log(
		"index creation",
		JSON.stringify({
			reads: index.rows_read,
			writes: index.rows_written,
			bytes: index.size_after - beforeSize,
		}),
	);
	console.log(
		"incremental writes (new root, new reply, status change, reply deletion)",
		afterWrites.map((n, i) => n - beforeWrites[i]),
	);
	await scenario("empty", 0, 1, 1);
	await scenario("one", 1, 1, 1);
	await scenario("busy", 2000, 1, 1);
	await scenario("spread", 2000, 1, 50);
	await scenario("mixed", 2000, 6, 50);
	await scenario("short", 5, 1, 1, true);
	await scenario("medium", 50, 1, 1, true);
	await scenario("large", 2000, 1, 1, true);
	await db.destroy();
} finally {
	await mf.dispose();
}
