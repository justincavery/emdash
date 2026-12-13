# Comment moderation in context

[Feature plan](https://github.com/justincavery/emdash/blob/design/comment-moderation-context/proposals/comment-moderation-context.md) · [Prototype code](https://github.com/justincavery/emdash/compare/main...feat/comment-moderation-context) · [Running cost and replay](./cost.md)

A suggestion about redirects makes sense below a question about moving a blog. The moderator can now read the question, check the post and decide whether to approve the reply in one place.

These examples use fictional comments on the EmDash simple demo. Both versions use the same entries, comments, viewport and theme.

## Pending comments

The title opens the entry in a new tab. Samira's row identifies Morgan as the person she answered. Casey's comment contains a link beyond the visible excerpt. The count makes that link visible without making it clickable or labelling the comment as spam.

| Before                                                                          | After                                                                                                                          |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ![The Content column repeats posts on every row.](./images/before-en-inbox.png) | ![Each row links to the specific post. Samira is replying to Morgan and Casey included one link.](./images/after-en-inbox.png) |

## Reading a pending reply

Morgan's approved question appears above Samira's pending reply. The action buttons still apply to Samira's comment. IDs remain available in the expandable section.

| Before                                                                                         | After                                                                                                                            |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| ![The old detail panel identifies the post and parent with IDs.](./images/before-en-reply.png) | ![The panel links to Building for the Long Term and shows Morgan’s question above Samira’s answer.](./images/after-en-reply.png) |

## Reading the conversation

The approved parent shows both replies, including the pending one. **View comment** targets the selected comment on the public page when the theme uses the standard anchor. The title always links to the entry separately.

| Before                                                                                   | After                                                                                                    |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![The approved question appears alone with the content ID.](./images/before-en-root.png) | ![Morgan’s question has two indented replies, one approved and one pending.](./images/after-en-root.png) |

<details>
<summary>Approved comments and permanent deletion</summary>

The inbox marks the parent. Deleting it permanently also deletes its replies, even if a status filter hides them. Both confirmations warn about that consequence. The screenshots were taken before cancelling each dialog.

| Before                                                                                     | After                                                                                                      |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| ![Two approved comments appear without any relationship.](./images/before-en-approved.png) | ![Clara’s row identifies Morgan, whose own row shows that it has replies.](./images/after-en-approved.png) |

| Before                                                                                 | After                                                                                                 |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ![The confirmation refers to deleting one comment.](./images/before-delete-parent.png) | ![The confirmation includes the replies that will also be deleted.](./images/after-delete-parent.png) |

| Before                                                                                        | After                                                                               |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![The bulk confirmation mentions only the selected comment.](./images/before-delete-bulk.png) | ![The bulk confirmation also mentions the replies.](./images/after-delete-bulk.png) |

</details>

<details>
<summary>Phone layout at 390 × 844</summary>

| Before                                                                                 | After                                                                                                |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![The narrow inbox lists collection names and dates.](./images/before-phone-inbox.png) | ![Linked entry titles and reply context sit below the comment text.](./images/after-phone-inbox.png) |

| Before                                                                                              | After                                                                                                                  |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ![On a phone, the reply panel shows a content ID and a parent ID.](./images/before-phone-reply.png) | ![Morgan’s question appears above the indented reply, with the title link at the top.](./images/after-phone-reply.png) |

| Before                                                                                     | After                                                                                          |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| ![On a phone, the approved comment has no visible thread.](./images/before-phone-root.png) | ![Both replies and statuses appear below the approved comment.](./images/after-phone-root.png) |

</details>

<details>
<summary>Right-to-left layout in Arabic</summary>

Existing Arabic messages come from the project catalog. Newly introduced strings use the English fallback until the project's translation workflow runs.

| Before                                                                                             | After                                                                                           |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| ![The Arabic inbox repeats the collection slug beside each comment.](./images/before-ar-inbox.png) | ![The Arabic inbox has title links and mirrored reply indicators.](./images/after-ar-inbox.png) |

| Before                                                                       | After                                                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| ![The left-hand panel contains the parent ID.](./images/before-ar-reply.png) | ![The left-hand panel shows the parent excerpt and indents the reply from the right.](./images/after-ar-reply.png) |

| Before                                                                               | After                                                                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| ![The left-hand panel only shows the selected comment.](./images/before-ar-root.png) | ![Both replies are indented from the right, with their own status badges.](./images/after-ar-root.png) |

</details>

## Verification

On 13 December 2026, the [updated prototype at af826b0](https://github.com/justincavery/emdash/tree/af826b0e4dd436fb0e6ea6e6088223604639290e) passed the tests below against [upstream main at a956460](https://github.com/emdash-cms/emdash/commit/a956460a14c09ddf8bdd2f33c51629acd06419bb). The root build, package type checks, quick and type-aware lint, formatting checks and documentation build passed.

The screenshots show [5b8f9f8](https://github.com/emdash-cms/emdash/commit/5b8f9f80e3ca4e55094514aacc9abfcb13b6877e) before the change and [615b7a5](https://github.com/justincavery/emdash/commit/615b7a57e7376e7553a6ea7a5647d096d8f35af0) after it. The [full feature diff](https://github.com/justincavery/emdash/compare/main...feat/comment-moderation-context) remained byte-for-byte identical after the upstream update.

| Coverage                                                                                                  | Result                                                                                                                   |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| SQLite and PostgreSQL 17, including the inbox, permissions, import, OpenAPI, calendar and migration tests | 435 passed. One SQLite-specific test skipped on PostgreSQL.                                                              |
| Cloudflare workerd with local D1                                                                          | 4 passed, including fetching page 101 of a 2,000-reply thread with tied timestamps, with and without database statistics |
| Headless Chromium component and layout tests                                                              | 28 passed, including 272-pixel containers in both directions, retry, keyboard focus and deletion warnings                |
| End-to-end moderation in headless Chromium                                                                | 5 passed on Node and 5 passed on Cloudflare                                                                              |
| Documentation tests                                                                                       | 21 passed                                                                                                                |

In an additional headless demo check, the published page returned HTTP 200 and contained the linked comment anchor. A simulated draft response produced a locale-aware admin editor URL. No live site or visitor data was used for these tests or screenshots.
