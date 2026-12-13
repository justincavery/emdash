/**
 * Comment detail slide-over panel.
 *
 * Shows full comment body, author details, moderation metadata,
 * and status change buttons.
 */

import { Badge, Button } from "@cloudflare/kumo";
import { Dialog } from "@cloudflare/kumo/primitives";
import { useLingui } from "@lingui/react/macro";
import { X, Check, Trash, Warning, ArrowSquareOut } from "@phosphor-icons/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";

import {
	fetchCommentReplies,
	type AdminComment,
	type CommentPreview,
	type CommentStatus,
} from "../../lib/api/comments.js";
import { cn, formatDate } from "../../lib/utils.js";
import { CommentEntry } from "./CommentEntry.js";

export interface CommentDetailProps {
	comment: AdminComment;
	entryUrl?: string;
	onClose: () => void;
	onStatusChange: (id: string, status: CommentStatus) => void;
	onDelete: (id: string) => void;
	isAdmin: boolean;
	isStatusPending: boolean;
}

export function CommentDetail({
	comment,
	entryUrl,
	onClose,
	onStatusChange,
	onDelete,
	isAdmin,
	isStatusPending,
}: CommentDetailProps) {
	const { t, i18n } = useLingui();

	const publicComment =
		entryUrl &&
		comment.status === "approved" &&
		(!comment.parentId || comment.parent?.status === "approved");

	return (
		<Dialog.Root
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<Dialog.Portal>
				<Dialog.Backdrop className="fixed inset-0 z-40 bg-kumo-recessed opacity-80" />
				<Dialog.Popup className="fixed inset-y-0 end-0 z-50 flex w-full max-w-lg flex-col overflow-y-auto bg-kumo-base border-s shadow-lg outline-none">
					<div className="flex shrink-0 items-center justify-between border-b px-5 py-4">
						<Dialog.Title className="text-lg font-semibold">{t`Comment Detail`}</Dialog.Title>
						<Dialog.Close
							render={
								<Button
									variant="ghost"
									shape="square"
									aria-label={t`Close`}
									icon={<X aria-hidden="true" />}
								/>
							}
						/>
					</div>
					<div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
						<div className="space-y-1">
							<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-kumo-subtle">
								<bdi className="wrap-anywhere">{comment.collection}</bdi>
								{publicComment && (
									<a
										className="inline-flex items-center gap-1 text-kumo-link hover:underline"
										target="_blank"
										rel="noreferrer"
										href={`${entryUrl}#comment-${encodeURIComponent(comment.id)}`}
									>
										{t`View comment`}{" "}
										<ArrowSquareOut className="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
									</a>
								)}
							</div>
							<div className="text-base">
								<CommentEntry comment={comment} url={entryUrl} detail />
							</div>
							{!comment.entry && (
								<code dir="ltr" className="text-xs wrap-anywhere">
									{comment.contentId}
								</code>
							)}
						</div>

						<div className="space-y-3">
							{comment.parentId && (
								<div className="space-y-2 text-sm text-kumo-subtle">
									{comment.parent ? (
										<>
											<h3 className="font-medium">{t`In reply to`}</h3>
											<ThreadPreview preview={comment.parent} />
										</>
									) : (
										<p>{t`Original comment unavailable`}</p>
									)}
								</div>
							)}
							<div
								className={cn(
									"rounded-lg border border-kumo-line p-4 space-y-3",
									comment.parentId && "ms-4",
								)}
							>
								<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-kumo-subtle">
									<CommentStatusBadge status={comment.status} />
									<bdi>
										{formatDate(new Date(comment.createdAt), i18n.locale, {
											dateStyle: "medium",
											timeStyle: "short",
										})}
									</bdi>
								</div>
								<div>
									<div className="flex flex-wrap items-center gap-2">
										<bdi className="font-medium wrap-anywhere">{comment.authorName}</bdi>
										{comment.authorUserId && (
											<Badge variant="secondary">{t`Registered user`}</Badge>
										)}
									</div>
									<bdi dir="ltr" className="text-sm text-kumo-subtle wrap-anywhere">
										{comment.authorEmail}
									</bdi>
								</div>
								<p dir="auto" className="text-sm whitespace-pre-wrap wrap-anywhere">
									{comment.body}
								</p>
							</div>
							{comment.hasReplies && <ReplyList id={comment.id} />}
						</div>

						<details className="text-xs text-kumo-subtle">
							<summary className="cursor-pointer">{t`Comment IDs`}</summary>
							<dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
								<dt>{t`Comment ID`}</dt>
								<dd dir="ltr" className="font-mono wrap-anywhere">
									{comment.id}
								</dd>
								{comment.entry && (
									<>
										<dt>{t`Content ID`}</dt>
										<dd dir="ltr" className="font-mono wrap-anywhere">
											{comment.contentId}
										</dd>
									</>
								)}
								{comment.parentId && (
									<>
										<dt>{t`Parent ID`}</dt>
										<dd dir="ltr" className="font-mono wrap-anywhere">
											{comment.parentId}
										</dd>
									</>
								)}
							</dl>
						</details>

						{/* Moderation metadata */}
						{comment.moderationMetadata && Object.keys(comment.moderationMetadata).length > 0 && (
							<div className="rounded-lg border bg-kumo-base p-4 space-y-3">
								<h3 className="text-sm font-semibold text-kumo-subtle uppercase tracking-wider">
									{t`Moderation Signals`}
								</h3>
								<pre dir="ltr" className="text-xs bg-kumo-tint rounded p-3 overflow-x-auto">
									{JSON.stringify(comment.moderationMetadata, null, 2)}
								</pre>
							</div>
						)}
					</div>

					{/* Footer actions */}
					<div className="shrink-0 border-t px-5 py-4 space-y-3">
						<div className="flex flex-wrap gap-2">
							{comment.status !== "approved" && (
								<Button
									icon={<Check />}
									onClick={() => onStatusChange(comment.id, "approved")}
									disabled={isStatusPending}
									className="min-w-fit flex-1"
								>
									{t`Approve`}
								</Button>
							)}
							{comment.status !== "spam" && (
								<Button
									variant="outline"
									icon={<Warning />}
									onClick={() => onStatusChange(comment.id, "spam")}
									disabled={isStatusPending}
									className="min-w-fit flex-1"
								>
									{t`Spam`}
								</Button>
							)}
							{comment.status !== "trash" && (
								<Button
									variant="outline"
									icon={<Trash />}
									onClick={() => onStatusChange(comment.id, "trash")}
									disabled={isStatusPending}
									className="min-w-fit flex-1"
								>
									{t`Trash`}
								</Button>
							)}
						</div>
						{isAdmin && (
							<Button
								variant="destructive"
								icon={<Trash />}
								onClick={() => onDelete(comment.id)}
								disabled={isStatusPending}
								className="w-full"
							>
								{t`Delete Permanently`}
							</Button>
						)}
					</div>
				</Dialog.Popup>
			</Dialog.Portal>
		</Dialog.Root>
	);
}

function ThreadPreview({ preview }: { preview: CommentPreview }) {
	const { i18n } = useLingui();
	return (
		<div className="space-y-1 border-s-2 border-kumo-line ps-3 text-sm text-kumo-subtle">
			<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
				<bdi className="font-medium text-kumo-default wrap-anywhere">{preview.authorName}</bdi>
				<CommentStatusBadge status={preview.status} />
				<bdi className="text-xs">{formatDate(new Date(preview.createdAt), i18n.locale)}</bdi>
			</div>
			<p dir="auto" className="wrap-anywhere">
				{preview.excerpt}
			</p>
		</div>
	);
}

function ReplyList({ id }: { id: string }) {
	const { t } = useLingui();
	const query = useInfiniteQuery({
		queryKey: ["commentReplies", id],
		queryFn: ({ pageParam, signal }) => fetchCommentReplies(id, pageParam, signal),
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (last) => last.nextCursor,
		retry: false,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		gcTime: 0,
	});
	const replies = query.data?.pages.flatMap((p) => p.items) ?? [];
	if (query.isSuccess && replies.length === 0) return null;
	return (
		<div className="ms-4 space-y-3">
			<h3 className="text-sm font-medium">{t`Replies`}</h3>
			{query.isLoading && <p role="status">{t`Loading replies…`}</p>}
			{replies.length > 0 && (
				<ol className="space-y-3">
					{replies.map((reply) => (
						<li key={reply.id}>
							<ThreadPreview preview={reply} />
						</li>
					))}
				</ol>
			)}
			{query.isError && (
				<p role="alert" className="text-sm text-kumo-danger">{t`Couldn't load replies.`}</p>
			)}
			{(query.hasNextPage || query.isError) && (
				<Button
					size="sm"
					variant="secondary"
					disabled={query.isFetching}
					onClick={() => {
						void (query.hasNextPage ? query.fetchNextPage() : query.refetch());
					}}
				>
					{query.isError ? t`Try again` : t`Show more replies`}
				</Button>
			)}
		</div>
	);
}

export function CommentStatusBadge({ status }: { status: CommentStatus }) {
	const { t } = useLingui();

	const labels: Record<CommentStatus, string> = {
		approved: t`approved`,
		pending: t`pending`,
		spam: t`spam`,
		trash: t`trash`,
	};

	const variants: Record<CommentStatus, ComponentProps<typeof Badge>["variant"]> = {
		approved: "success",
		pending: "warning",
		spam: "error",
		trash: "neutral",
	};

	return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}
