import { sql, type Kysely, type RawBuilder } from "kysely";

import { compoundSelectLimit } from "../../database/dialect-helpers.js";
import type { InboxComment } from "../../database/repositories/comment.js";
import type { Database } from "../../database/types.js";
import { getI18nConfig, resolveConfiguredLocale } from "../../i18n/config.js";
import { chunks, SQL_BATCH_SIZE } from "../../utils/chunks.js";
import { isMissingColumnError, isMissingTableError } from "../../utils/db-errors.js";
import { entryTitleExpressions } from "./entry-titles.js";

interface EntrySummary {
	title: string;
	slug: string | null;
	status: string;
	locale: string;
	publishedAt: string | null;
}

export type ModerationComment = InboxComment & { entry: EntrySummary | null };

interface EntryRow extends Omit<EntrySummary, "publishedAt"> {
	collection: string;
	id: string;
	published_at: string | null;
}

async function readEntries(
	db: Kysely<Database>,
	branches: RawBuilder<unknown>[],
): Promise<EntryRow[]> {
	try {
		const result = await sql<EntryRow>`${sql.join(branches, sql` UNION ALL `)}`.execute(db);
		return result.rows;
	} catch (error) {
		// A collection or title field can disappear between the schema and entry reads.
		if (!isMissingColumnError(error) && !isMissingTableError(error)) throw error;
		if (branches.length === 1) return [];
		return (await Promise.all(branches.map((branch) => readEntries(db, [branch])))).flat();
	}
}

export async function attachCommentEntries(
	db: Kysely<Database>,
	comments: InboxComment[],
): Promise<ModerationComment[]> {
	const entries = new Map<string, Map<string, EntrySummary | null>>();
	const unique: InboxComment[] = [];
	for (const comment of comments) {
		const { collection, contentId } = comment;
		const group = entries.get(collection) ?? new Map<string, EntrySummary | null>();
		if (group.has(contentId)) continue;
		unique.push(comment);
		group.set(contentId, null);
		entries.set(collection, group);
	}

	// Each row needs at most two parameters: a collection slug and an entry ID.
	// D1 also limits the number of SELECTs that can share a UNION ALL.
	const config = getI18nConfig();
	const limit = compoundSelectLimit(db) ?? SQL_BATCH_SIZE;
	for (const page of chunks(unique, SQL_BATCH_SIZE)) {
		const ids = new Map<string, string[]>();
		for (const { collection, contentId } of page) {
			const group = ids.get(collection) ?? [];
			group.push(contentId);
			ids.set(collection, group);
		}
		const titles = await entryTitleExpressions(db, [...ids.keys()]);
		const branches = Array.from(
			titles,
			([collection, title]) => sql`
			SELECT ${collection} AS collection, id, ${title} AS title, slug, locale, status, published_at
			FROM ${sql.ref(`ec_${collection}`)}
			WHERE deleted_at IS NULL AND id IN (${sql.join(ids.get(collection)!)})`,
		);
		const batches = await Promise.all(
			chunks(branches, limit).map((batch) => readEntries(db, batch)),
		);
		for (const { collection, id, published_at, ...entry } of batches.flat()) {
			// Comment targets are row IDs, so each lookup identifies one translation.
			const locale = resolveConfiguredLocale(entry.locale, config);
			if (config && !config.locales.includes(locale)) continue;
			entries.get(collection)!.set(id, { ...entry, locale, publishedAt: published_at });
		}
	}

	return comments.map((comment) => ({
		...comment,
		entry: entries.get(comment.collection)?.get(comment.contentId) ?? null,
	}));
}
