import { sql, type Kysely, type RawBuilder } from "kysely";

import type { Database } from "../../database/types.js";
import { validateIdentifier } from "../../database/validate.js";

const TITLE_FIELD_TYPES = ["string", "text", "slug"];

/**
 * Title columns follow the admin's rule: the collection's title field, then
 * `title`, then `name`, skipping empty values, then the slug and the id. A
 * `title_field` that names no text field is ignored.
 */
export async function entryTitleExpressions(
	db: Kysely<Database>,
	slugs?: string[],
): Promise<Map<string, RawBuilder<string>>> {
	let query = db
		.selectFrom("_emdash_collections as c")
		.leftJoin("_emdash_fields as f", (join) =>
			join
				.onRef("f.collection_id", "=", "c.id")
				.on("f.type", "in", TITLE_FIELD_TYPES)
				.on((eb) =>
					eb.or([
						eb("f.slug", "in", ["title", "name"]),
						eb("f.slug", "=", eb.ref("c.title_field")),
					]),
				),
		)
		.select(["c.slug as slug", "c.title_field as title_field", "f.slug as field"])
		.where("c.hidden", "=", 0);
	if (slugs) query = query.where("c.slug", "in", slugs);
	const rows = await query.execute();

	const collections = new Map<string, { titleField: string | null; fields: Set<string> }>();
	for (const row of rows) {
		const collection = collections.get(row.slug) ?? {
			titleField: row.title_field,
			fields: new Set<string>(),
		};
		if (row.field) collection.fields.add(row.field);
		collections.set(row.slug, collection);
	}

	const titles = new Map<string, RawBuilder<string>>();
	for (const [slug, { titleField, fields }] of collections) {
		validateIdentifier(slug, "collection slug");
		const columns = [...new Set([titleField, "title", "name"])].filter(
			(column): column is string => !!column && fields.has(column),
		);
		const title = sql<string>`COALESCE(${sql.join(
			[...columns, "slug"].map((column) => {
				validateIdentifier(column, "title column");
				return sql`NULLIF(${sql.ref(column)}, '')`;
			}),
		)}, id)`;
		titles.set(slug, title);
	}
	return titles;
}
