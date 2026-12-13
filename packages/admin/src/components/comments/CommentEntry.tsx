import { useLingui } from "@lingui/react/macro";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import type { AdminManifest } from "../../lib/api/client.js";
import type { AdminComment } from "../../lib/api/comments.js";
import { contentUrl, sanitizeRedirectUrl } from "../../lib/url.js";
import { cn } from "../../lib/utils.js";

export type CommentCollection = Pick<
	AdminManifest["collections"][string],
	"label" | "urlPattern" | "routable"
>;

const UNRESOLVED_TOKEN = /\{[^}]+\}/;

export function commentEntryUrl(
	comment: AdminComment,
	collection: CommentCollection | undefined,
	i18n: AdminManifest["i18n"],
	basePath?: string,
): string | undefined {
	const { entry } = comment;
	if (!entry || entry.status !== "published" || !collection || collection.routable === false)
		return;
	if (
		!entry.slug &&
		(!collection.urlPattern?.includes("{id}") || collection.urlPattern.includes("{slug}"))
	)
		return;
	const path = contentUrl(comment.collection, entry.slug ?? "", collection.urlPattern, {
		id: comment.contentId,
		locale: entry.locale,
		date: entry.publishedAt,
		i18n,
		basePath,
	});
	if (sanitizeRedirectUrl(path) === path && !UNRESOLVED_TOKEN.test(path)) return path;
}

export function CommentEntry({
	comment,
	url,
	detail = false,
}: {
	comment: AdminComment;
	url?: string;
	detail?: boolean;
}) {
	const { t } = useLingui();
	const { entry } = comment;
	if (!entry) {
		return <span className="text-kumo-subtle wrap-anywhere">{t`Entry unavailable`}</span>;
	}

	const className = cn(
		"text-kumo-link hover:underline wrap-anywhere font-medium",
		!detail && "line-clamp-2",
	);
	if (!url) {
		return (
			<Link
				className={className}
				to="/content/$collection/$id"
				params={{ collection: comment.collection, id: comment.contentId }}
				search={{ locale: entry.locale }}
				target="_blank"
				rel="noreferrer"
			>
				<bdi>{entry.title}</bdi> <span className="text-xs">{t`Open in editor`}</span>
			</Link>
		);
	}
	return (
		<a href={url} className={className} target="_blank" rel="noreferrer">
			<bdi>{entry.title}</bdi>{" "}
			<ArrowSquareOut
				className="inline size-3.5 align-text-bottom rtl:-scale-x-100"
				aria-hidden="true"
			/>
			<span className="sr-only">{t`(opens in a new tab)`}</span>
		</a>
	);
}
