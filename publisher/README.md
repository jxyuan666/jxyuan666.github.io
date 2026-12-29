# Yuan Jinxuan Publisher v0.2.1

Windows 11 x64 desktop application for publishing and managing the Hugo knowledge site.

## Publishing
- Select a Typora Markdown file.
- Detect/edit title, date, category and tags. Categories are loaded from the site configuration on connection, refreshed after content management, and checked again before publishing.
- Generate Hugo front matter and preview.
- Bundle local Markdown images.
- Publish directly to the GitHub main branch.

## Content management
Open **内容管理** after connecting GitHub.

- Add categories.
- Rename categories and update affected note metadata.
- Delete categories by moving their notes into another category (no silent article loss).
- Browse all notes by category.
- Add notes from Typora Markdown.
- Rename notes (updates the displayed title).
- Move notes between categories by changing only the YAML category, keeping their existing URLs, body and images intact.
- Edit the Markdown source directly.
- Replace note content from a Markdown file.
- Delete notes and their associated page-bundle files after confirmation.

All content changes are committed to GitHub and trigger the existing GitHub Pages workflow. Deletions and renames are confirmed in the UI. Operations check the current branch head before committing to reduce accidental overwrites.

## First-time setup
1. Create a fine-grained token at https://github.com/settings/personal-access-tokens/new
2. Select only `jxyuan666.github.io`.
3. Grant **Contents: Read and write**; Metadata stays read-only.
4. Paste the token in the app and click **连接 GitHub**.
5. The token is encrypted locally with Windows DPAPI for the current Windows user.

Never share the token or store it in a note.

## Build
Requires .NET 8 SDK on Windows:

```powershell
dotnet publish publisher/YuanJinxuanPublisher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o publish
```
