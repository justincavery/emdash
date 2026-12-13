---
"emdash": minor
"@emdash-cms/admin": minor
---

Shows the linked entry title, reply context and number of web links in the Comments inbox. Open a comment to read the parent or browse direct replies across moderation statuses. For published entries, the title opens the site. Drafts and entries without a public route open in the editor.

The admin comments list now includes `entry`, `parent` and `hasReplies`. Request `GET /_emdash/api/admin/comments/{id}?replies=1` for a page of reply previews. The public comments API is unchanged. The database migration adds an index on replies so opening a long thread can read one page at a time.
