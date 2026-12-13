import { Role, type RoleLevel } from "@emdash-cms/auth";
import type { APIContext } from "astro";
import { afterEach, beforeEach, expect, it } from "vitest";

import { handleCommentInbox, handleCommentList } from "../../../src/api/handlers/comments.js";
import { GET as getComment } from "../../../src/astro/routes/api/admin/comments/[id].js";
import { GET as getInbox } from "../../../src/astro/routes/api/admin/comments/index.js";
import { down, up } from "../../../src/database/migrations/102_comment_replies_index.js";
import {
	CommentRepository,
	type CreateCommentInput,
} from "../../../src/database/repositories/comment.js";
import { ContentRepository } from "../../../src/database/repositories/content.js";
import { getI18nConfig, setI18nConfig } from "../../../src/i18n/config.js";
import { SchemaRegistry } from "../../../src/schema/registry.js";
import {
	describeEachDialect,
	setupForDialectWithCollections,
	setupTestDatabaseWithCompoundSelectLimit,
	teardownForDialect,
	teardownTestDatabase,
	type DialectTestContext,
} from "../../utils/test-db.js";

const input = {
	collection: "post",
	contentId: "shared",
	authorName: "Kim",
	authorEmail: "kim@example.org",
	body: "Do the old links still work?",
};

describeEachDialect("comment moderation context", (dialect) => {
	let ctx: DialectTestContext;
	let content: ContentRepository;

	beforeEach(async () => {
		ctx = await setupForDialectWithCollections(dialect);
		content = new ContentRepository(ctx.db);
		await content.create({
			type: "post",
			id: "shared",
			slug: "old-links",
			status: "published",
			publishedAt: "2026-02-01T00:00:00.000Z",
			data: { title: "Moving a blog" },
		});
	});
	afterEach(async () => {
		await teardownForDialect(ctx);
	});

	function comment(overrides: Partial<CreateCommentInput> = {}) {
		return new CommentRepository(ctx.db).create({ ...input, ...overrides });
	}

	function context(search = "", id?: string, role: RoleLevel = Role.EDITOR) {
		return {
			locals: { emdash: { db: ctx.db }, user: { id: "moderator", role } },
			params: { id },
			url: new URL("https://example.org/_emdash/api/admin/comments" + search),
		} as unknown as APIContext;
	}

	it("resolves the right entry and parent even outside the status, search and page", async () => {
		const parent = await comment({ status: "approved" });
		const reply = await comment({
			parentId: parent.id,
			authorName: "Sam",
			body: "Yes, with redirects.",
		});
		const response = await getInbox(context("?search=redirects&limit=1"));
		expect(await response.json()).toMatchObject({
			success: true,
			data: {
				items: [
					{
						id: reply.id,
						entry: {
							title: "Moving a blog",
							slug: "old-links",
							locale: "en",
							status: "published",
							publishedAt: "2026-02-01T00:00:00.000Z",
						},
						parent: { id: parent.id, authorName: "Kim", excerpt: input.body, status: "approved" },
						hasReplies: false,
					},
				],
			},
		});
		const approved = await getInbox(context("?status=approved"));
		expect(await approved.json()).toMatchObject({
			data: { items: [{ id: parent.id, hasReplies: true }] },
		});
		const visible = await handleCommentList(ctx.db, "post", "shared", { threaded: true });
		expect(visible.success && visible.data.items).toEqual([
			CommentRepository.toPublicComment(parent),
		]);
	});

	it("honors the configured title field and scopes identical IDs and thread previews to one entry", async () => {
		const registry = new SchemaRegistry(ctx.db);
		await registry.createField("page", { slug: "headline", label: "Headline", type: "string" });
		await registry.updateCollection("page", { titleField: "headline" });
		await content.create({
			type: "page",
			id: "shared",
			slug: "contact",
			status: "draft",
			data: { title: "Wrong title", headline: "Contact us" },
		});
		const post = await comment();
		await comment({ collection: "page", parentId: post.id });
		const response = await getInbox(context());
		expect(await response.json()).toMatchObject({
			data: {
				items: expect.arrayContaining([
					expect.objectContaining({
						id: post.id,
						entry: expect.objectContaining({ title: "Moving a blog" }),
						hasReplies: false,
					}),
					expect.objectContaining({
						collection: "page",
						entry: expect.objectContaining({ title: "Contact us", status: "draft" }),
						parent: null,
					}),
				]),
			},
		});
		const detail = await getComment(context("?replies=1", post.id));
		expect(await detail.json()).toMatchObject({ data: { replies: { items: [] } } });
	});

	it("uses the translation identified by the comment and resolves the site's locale alias", async () => {
		const previous = getI18nConfig();
		try {
			await content.create({
				type: "post",
				id: "translated",
				slug: "old-links",
				locale: "fr-CA",
				status: "published",
				data: { title: "Liens permanents" },
			});
			await comment({ contentId: "translated" });
			setI18nConfig({
				defaultLocale: "en",
				locales: ["en", "fr"],
				localeAliases: { "fr-CA": "fr" },
			});
			const response = await getInbox(context());
			expect(await response.json()).toMatchObject({
				data: { items: [{ entry: { title: "Liens permanents", locale: "fr" } }] },
			});
		} finally {
			setI18nConfig(previous);
		}
	});

	it("keeps other entries visible if a registered table disappears", async () => {
		await comment();
		await comment({ collection: "page" });
		await ctx.db.schema.dropTable("ec_page").execute();
		const response = await getInbox(context());
		expect(await response.json()).toMatchObject({
			data: {
				items: expect.arrayContaining([
					expect.objectContaining({
						collection: "post",
						entry: expect.objectContaining({ title: "Moving a blog" }),
					}),
					expect.objectContaining({ collection: "page", entry: null }),
				]),
			},
		});
	});

	it("limits parent previews to 240 whole characters and hides entries without permission", async () => {
		const root = await comment({ status: "approved", body: "😎".repeat(241) });
		await comment({ parentId: root.id });
		const response = await handleCommentInbox(ctx.db);
		expect(response).toMatchObject({
			data: { items: [{ entry: null, parent: { excerpt: "😎".repeat(240) + "…" } }] },
		});
	});

	it("keeps comments moderatable when entries and collections disappear", async () => {
		await comment();
		await content.delete("post", "shared");
		await comment({ collection: "removed" });
		await comment({ collection: "invalid/slug" });
		const response = await getInbox(context());
		expect(await response.json()).toMatchObject({
			data: { items: [{ entry: null }, { entry: null }, { entry: null }] },
		});
	});

	it("paginates reply excerpts across statuses without exposing contact or moderation details", async () => {
		const root = await comment();
		for (let i = 0; i < 11; i++) {
			await comment({
				parentId: root.id,
				status: i % 2 ? "approved" : "spam",
				body: "x".repeat(300),
				moderationMetadata: { internal: true },
			});
		}
		const first = await getComment(context("?replies=1", root.id));
		const { data } = (await first.json()) as {
			data: { replies: { items: { id: string; excerpt: string }[]; nextCursor: string } };
		};
		expect(data.replies.items).toHaveLength(10);
		expect(data.replies.items[0].excerpt.length).toBeLessThan(300);
		expect(Object.keys(data.replies.items[0]).toSorted()).toEqual([
			"authorName",
			"createdAt",
			"excerpt",
			"id",
			"status",
		]);
		const last = await getComment(
			context("?replies=1&cursor=" + encodeURIComponent(data.replies.nextCursor), root.id),
		);
		const { data: next } = (await last.json()) as { data: typeof data };
		expect(next.replies.items).toHaveLength(1);
		expect(next.replies.nextCursor).toBeUndefined();
		expect(new Set([...data.replies.items, ...next.replies.items].map((r) => r.id)).size).toBe(11);
		expect((await getComment(context("?replies=1&cursor=broken", root.id))).status).toBe(400);
		expect(await (await getComment(context("", root.id))).json()).not.toHaveProperty(
			"data.replies",
		);
	});

	it("upgrades existing replies and can retry the index migration", async () => {
		await down(ctx.db);
		const root = await comment();
		const reply = await comment({ parentId: root.id, status: "approved" });
		const repo = new CommentRepository(ctx.db);
		const before = await repo.findReplyPreviews(root);
		expect(before.items.map((item) => item.id)).toEqual([reply.id]);
		await up(ctx.db);
		await up(ctx.db);
		expect(await repo.findReplyPreviews(root)).toEqual(before);
	});

	it("requires moderator access for the inbox and reply previews", async () => {
		const root = await comment();
		expect((await getInbox(context("", undefined, Role.SUBSCRIBER))).status).toBe(403);
		expect((await getComment(context("?replies=1", root.id, Role.SUBSCRIBER))).status).toBe(403);
	});
});

it("batches a full inbox page within D1's compound SELECT and parameter limits", async () => {
	const { db, statements } = await setupTestDatabaseWithCompoundSelectLimit();
	try {
		const registry = new SchemaRegistry(db);
		const comments = new CommentRepository(db);
		const content = new ContentRepository(db);
		for (let i = 0; i < 6; i++) {
			const slug = "section_" + i;
			await registry.createCollection({ slug, label: "Sections", labelSingular: "Section" });
			await content.create({
				type: slug,
				id: "shared",
				slug: "part-" + i,
				status: "published",
				data: {},
			});
		}
		statements.length = 0;
		expect(await handleCommentInbox(db, { includeEntries: true })).toMatchObject({
			data: { items: [] },
		});
		expect(statements).toHaveLength(1);
		for (let i = 0; i < 100; i++)
			await comments.create({ ...input, collection: "section_" + (i % 6) });
		statements.length = 0;
		const result = await handleCommentInbox(db, { includeEntries: true });
		expect(result.success && result.data.items).toHaveLength(50);
		if (!result.success) return;
		for (const item of result.data.items)
			expect(item.entry?.title).toBe("part-" + item.collection.slice(-1));
		expect(statements).toHaveLength(4);
		statements.length = 0;
		const full = await handleCommentInbox(db, { includeEntries: true, limit: 100 });
		expect(full.success && full.data.items).toHaveLength(100);
		expect(statements).toHaveLength(4);
		for (const statement of statements)
			expect(statement.split("?").length - 1).toBeLessThanOrEqual(100);
	} finally {
		await teardownTestDatabase(db);
	}
});
