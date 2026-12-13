import { env } from "cloudflare:test";
import { Kysely, type CompiledQuery } from "kysely";
import { expect, it } from "vitest";

import { RawBindingD1Dialect } from "../../../cloudflare/src/db/d1-dialect.js";
import { runMigrations } from "../../src/database/migrations/runner.js";
import { CommentRepository } from "../../src/database/repositories/comment.js";
import { encodeCursor } from "../../src/database/repositories/types.js";
import type { Database } from "../../src/database/types.js";
import { resetD1Schema } from "./d1-schema.js";

declare module "cloudflare:test" {
	interface ProvidedEnv {
		DB: D1Database;
	}
}

it.each([false, true])(
	"seeks directly into a long comment thread (ANALYZE: %s)",
	async (analyze) => {
		const queries: CompiledQuery[] = [];
		const db = new Kysely<Database>({
			dialect: new RawBindingD1Dialect({ database: env.DB }),
			log(event) {
				if (event.level === "query") queries.push(event.query);
			},
		});
		try {
			await resetD1Schema(db);
			await runMigrations(db);
			const comments = new CommentRepository(db);
			const parent = await comments.create({
				collection: "posts",
				contentId: "post",
				authorName: "Kim",
				authorEmail: "kim@example.org",
				body: "How do I move my blog?",
			});
			const date = "2026-01-02T00:00:00.000Z";
			await env.DB.prepare(`
			WITH RECURSIVE seq(k) AS (VALUES(1) UNION ALL SELECT k+1 FROM seq WHERE k<2000)
			INSERT INTO _emdash_comments (id, collection, content_id, parent_id, author_name, author_email, body, created_at)
			SELECT printf('r%04d', k), 'posts', 'post', ?, 'Sam', 'sam@example.org', 'Use redirects', ? FROM seq
		`)
				.bind(parent.id, date)
				.run();
			if (analyze) await env.DB.prepare("ANALYZE").run();
			queries.length = 0;
			const page = await comments.findReplyPreviews(parent, encodeCursor(date, "r1000"));
			expect(page.items).toHaveLength(10);
			expect(page.items[0].id).toBe("r1001");
			expect(page.items.at(-1)?.id).toBe("r1010");
			expect(queries).toHaveLength(1);
			const { sql, parameters } = queries[0]!;
			const result = await env.DB.prepare(sql)
				.bind(...parameters)
				.all();
			// Ten previews and one lookahead row, with room for index seeks.
			expect(result.meta.rows_read).toBeLessThan(25);
		} finally {
			await db.destroy();
		}
	},
);
