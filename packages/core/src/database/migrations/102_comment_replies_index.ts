import type { Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
	await db.schema
		.createIndex("idx_comments_replies")
		.ifNotExists()
		.on("_emdash_comments")
		.columns(["parent_id", "created_at", "id"])
		.where("parent_id", "is not", null)
		.execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
	await db.schema.dropIndex("idx_comments_replies").ifExists().execute();
}
