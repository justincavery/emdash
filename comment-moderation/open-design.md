# Submit the comment moderation proposal

You can do this entirely on GitHub. [EmDash’s contribution policy](https://github.com/emdash-cms/emdash/blob/main/AI_POLICY.md#discussions-and-design-pull-requests) asks you to review, edit and submit the design yourself. People write all reviews, comments and replies on the design pull request.

## Open the design pull request

1. Sign in as **justincavery**. Read the [proposal](https://github.com/justincavery/emdash/blob/design/comment-moderation-context/proposals/comment-moderation-context.md) and check the [before and after screenshots](./README.md). [Edit the proposal on your fork](https://github.com/justincavery/emdash/edit/design/comment-moderation-context/proposals/comment-moderation-context.md). A good place to start is **Problem and user case**. Describe in your own words what you saw in Comments and why the ID wasn’t enough. Leave out real visitor details. Check your author credit and keep `status: proposed`.
2. Select **Commit changes** and commit directly to `design/comment-moderation-context`. This keeps your edits on the branch that GitHub will compare.
3. **[Open the prefilled design form](https://github.com/emdash-cms/emdash/compare/main...justincavery:emdash:design/comment-moderation-context?expand=1&template=design.md&title=design%3A+Show+the+entry+and+replies+in+comment+moderation&body=%3C%21--+design-pr+--%3E%0A%0A%23%23+Design+proposal%0A%0AProposal%3A+%5Bproposals%2Fcomment-moderation-context.md%5D%28https%3A%2F%2Fgithub.com%2Fjustincavery%2Femdash%2Fblob%2Fdesign%2Fcomment-moderation-context%2Fproposals%2Fcomment-moderation-context.md%29%0A%0AIn+my+EmDash+inbox+I+could+see+a+content+ID%2C+but+I+couldn%27t+tell+which+post+the+visitor+was+commenting+on.+A+linked+title+and+the+surrounding+conversation+would+help+me+judge+whether+the+comment+belongs+there.%0A%0A%23%23+Proposal+type%0A%0A-+%5Bx%5D+Feature+plan%0A-+%5B+%5D+RFC%0A-+%5B+%5D+Amendment%2C+supersession%2C+or+withdrawal%0A%0A%23%23+Related+work%0A%0ADiscussion%3A+None.%0A%0AThe+%5Bprototype%2C+screenshots+and+test+results%5D%28https%3A%2F%2Fgithub.com%2Fjustincavery%2Femdash%2Ftree%2Fevidence%2Fcomment-moderation-context%2Fcomment-moderation%29+show+a+pending+reply+alongside+its+approved+parent+on+desktop+and+mobile.%0A%0A%5BEditorial+comments%5D%28https%3A%2F%2Fgithub.com%2Femdash-cms%2Femdash%2Fblob%2Fmain%2Fproposals%2Feditorial-comments.md%29+covers+private+review+threads.+This+proposal+covers+comments+from+visitors.%0A%0A%23%23+Readiness%0A%0A-+%5Bx%5D+The+proposal+identifies+its+author+and%2C+for+an+RFC%2C+its+champion+and+Maintainer+sponsor%0A-+%5Bx%5D+The+proposal+describes+observable+behavior%2C+compatibility%2C+failure+handling%2C+and+verification+in+proportion+to+its+risk%0A-+%5B+%5D+Conflicting+accepted+or+pending+proposals+are+reconciled+in+this+pull+request%0A-+%5Bx%5D+This+pull+request+contains+no+implementation+code%0A-+%5B+%5D+The+proposal+status+is+%60accepted%60+%28check+only+when+ready+to+merge%29%0A%0A%23%23+AI+assistance%0A%0A-+%5Bx%5D+This+proposal+used+AI+assistance+%E2%80%94+model%2Ftool%3A+OpenAI+Codex+%28GPT-6.3+Astra%29)**. Check that the base is `emdash-cms/emdash` on `main` and the head is `justincavery/emdash` on `design/comment-moderation-context`. The diff should contain only `proposals/comment-moderation-context.md`.
4. If GitHub shows a blank form or the implementation template, use the [backup text](#backup-text). Read and edit the description in your own words. Keep the `design:` title prefix, the `<!-- design-pr -->` marker, the proposal link and the AI disclosure.
5. Check the [proposal index](https://github.com/emdash-cms/emdash/blob/main/proposals/README.md#proposal-index) and [open proposals about comments](https://github.com/emdash-cms/emdash/pulls?q=is%3Apr+is%3Aopen+in%3Atitle+comment) for overlaps. Tick the conflict item once you’ve verified there’s no unresolved conflict. Leave **accepted** unchecked.
6. Select **Create pull request**. Check **Notifications** in the sidebar to make sure you’re subscribed.

## Respond to review

Write your own replies on GitHub. To revise the plan, [edit the same file](https://github.com/justincavery/emdash/edit/design/comment-moderation-context/proposals/comment-moderation-context.md) and commit directly to the same design branch. GitHub updates the existing pull request automatically.

When the maintainers agree the plan is ready for final approval, set `status: accepted` and [edit the index on the design branch](https://github.com/justincavery/emdash/edit/design/comment-moderation-context/proposals/README.md). Insert this row in filename order, replacing both instances of `NUMBER` with your design PR number.

```md
| [Show the entry and replies in comment moderation](comment-moderation-context.md) | Feature plan | [#NUMBER](https://github.com/emdash-cms/emdash/pull/NUMBER) | |
```

Check the **accepted** box in the PR description. [The feature plan process](https://github.com/emdash-cms/emdash/blob/main/proposals/README.md#feature-plan) requires approval from one human maintainer other than the author.

## After the design merges

Bring the [prototype](https://github.com/justincavery/emdash/compare/main...feat/comment-moderation-context) up to date with the accepted plan, review the entire diff, run the tests and try the changed behavior yourself. Submit the code separately as a **Feature**, linking the merged design PR and including the [before and after screenshots](./README.md). The implementation that completes the work sets `status: implemented` and adds its own PR number to the index.

To refresh the fork later, open [your fork’s main branch](https://github.com/justincavery/emdash/tree/main) and choose **Sync fork** → **Update branch** if GitHub says it’s behind. This updates `main` only. Keep proposal edits on the design branch.

## Backup text

Use this starting point if GitHub loses the prefilled fields. Review and edit the text before posting.

### Title

```text
design: Show the entry and replies in comment moderation
```

### Body

```markdown
<!-- design-pr -->

## Design proposal

Proposal: [proposals/comment-moderation-context.md](https://github.com/justincavery/emdash/blob/design/comment-moderation-context/proposals/comment-moderation-context.md)

In my EmDash inbox I could see a content ID, but I couldn't tell which post the visitor was commenting on. A linked title and the surrounding conversation would help me judge whether the comment belongs there.

## Proposal type

- [x] Feature plan
- [ ] RFC
- [ ] Amendment, supersession, or withdrawal

## Related work

Discussion: None.

The [prototype, screenshots and test results](https://github.com/justincavery/emdash/tree/evidence/comment-moderation-context/comment-moderation) show a pending reply alongside its approved parent on desktop and mobile.

[Editorial comments](https://github.com/emdash-cms/emdash/blob/main/proposals/editorial-comments.md) covers private review threads. This proposal covers comments from visitors.

## Readiness

- [x] The proposal identifies its author and, for an RFC, its champion and Maintainer sponsor
- [x] The proposal describes observable behavior, compatibility, failure handling, and verification in proportion to its risk
- [ ] Conflicting accepted or pending proposals are reconciled in this pull request
- [x] This pull request contains no implementation code
- [ ] The proposal status is `accepted` (check only when ready to merge)

## AI assistance

- [x] This proposal used AI assistance — model/tool: OpenAI Codex (GPT-6.3 Astra)
```
