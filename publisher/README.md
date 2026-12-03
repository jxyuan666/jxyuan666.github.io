# Yuan Jinxuan Publisher

Windows 11 desktop publisher for https://jxyuan666.github.io/

## What it does

- Opens a Markdown file written in Typora.
- Detects the title from YAML front matter, the first H1 heading, or the filename.
- Lets you choose one of the five site categories: VASP, Python, Linux, Physics, Mathematics.
- Assigns today's date by default; the date remains editable.
- Adds Hugo front matter and sets draft to false.
- Removes a duplicate first-level heading when it matches the page title.
- Copies local Markdown images into the article bundle and rewrites their paths.
- Commits the note and images to the main branch through the GitHub Git Data API.
- GitHub Actions then builds and deploys the website.

The application does not need Git or Hugo installed locally.

## First-time setup

1. Download YuanJinxuanPublisher.exe from the repository Releases page.
2. Run it on Windows 11.
3. Create a fine-grained GitHub Personal Access Token at:
   https://github.com/settings/personal-access-tokens/new
4. Select the resource owner that owns jxyuan666.github.io.
5. Under Repository access, select Only select repositories and choose jxyuan666.github.io.
6. Grant Repository permissions: Contents = Read and write. Metadata remains Read-only.
7. Generate the token and copy it. Paste it into the publisher and click Connect GitHub.
8. The publisher stores the token encrypted with Windows DPAPI for the current Windows user. It is not written into the repository.

Do not share the token or paste it into a Markdown note.

## Publish a note

1. Write and save a Markdown file in Typora.
2. In the publisher, click Select .md and choose that file.
3. Check the detected title. Choose the category and publication date. Add optional comma-separated tags.
4. Click Adapt Theme / Generate Preview.
5. Review the generated front matter and image paths in the preview.
6. Click Publish and confirm.
7. The app writes a Git commit to main. Open the Actions page to follow the deployment:
   https://github.com/jxyuan666/jxyuan666.github.io/actions

The article URL is https://jxyuan666.github.io/notes/{slug}/.

## Image handling

Local Markdown image references are resolved relative to the selected Markdown file. Existing image files are copied into the article's images folder and the Markdown links are rewritten. Remote HTTP/HTTPS images remain remote. Missing local files are reported before publishing.

For predictable results, keep images beside the Markdown file or in a subfolder, and reference them with relative paths. For example:

    ![Structure](images/structure.png)

The first version handles Markdown image syntax. It does not yet import arbitrary attachments, PDF files, or HTML image tags.

## Security

- Fine-grained token should be limited to this one repository.
- Only Contents read/write is required for the publisher.
- Token is encrypted with DPAPI CurrentUser on this Windows installation.
- The token is sent to api.github.com over HTTPS and is never added to Git commits or files.
- Clear Saved Credentials removes the local encrypted token file.

## Build from source

Requires .NET 8 SDK on Windows:

    dotnet publish publisher/YuanJinxuanPublisher.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o publish

The repository workflow builds the Windows x64 single-file executable automatically.
