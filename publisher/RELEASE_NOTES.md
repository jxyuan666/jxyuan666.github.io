# Yuan Jinxuan Publisher v0.2.1

- Fixed hard-coded publishing categories: the publisher now reads the website's live category configuration, refreshes after content management, and validates again before upload.
- Fixed article moves, category renames and category deletions so that only the intended YAML metadata changes. Existing article bodies, images, tags, dates and URLs remain intact.
- Both publishing entry points support newly added categories and avoid overwriting existing article bundles.
- Added regression tests for category CRUD, publishing, moving articles, Unicode titles, and Markdown preservation.
- Improved content manager feedback and selection after operations.
