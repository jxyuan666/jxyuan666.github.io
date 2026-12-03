# Yuan Jinxuan — Personal Knowledge Base

Website: https://jxyuan666.github.io/

A minimal, typography-first personal knowledge site built with Hugo and hosted on GitHub Pages.

## Knowledge areas

The homepage is organized into five fixed knowledge areas:

- **VASP** — first-principles calculations, structure relaxation, DOS/PDOS, Bader charge analysis.
- **Python** — research programming, data processing, automation and visualization.
- **Linux** — shell, servers, command-line tools and HPC workflows.
- **Physics** — physical theory, condensed matter and electronic structure.
- **Mathematics** — mathematical foundations and numerical methods.

Use one of these exact category names when publishing. The publisher creates the matching Hugo category metadata automatically.

## Publish notes with the Windows app

The recommended workflow is **Typora + Yuan Jinxuan Publisher**. You do not need to clone the repository, install Git, or install Hugo on your Windows computer.

### 1. Download the publisher

Download the Windows 11 x64 executable from the Releases page:

https://github.com/jxyuan666/jxyuan666.github.io/releases/tag/publisher-v0.1.0

The first build is marked as a prerelease while the publisher is being tested.

### 2. Create a restricted GitHub Token (first use only)

The publisher needs permission to add Markdown notes and images to this repository.

1. Open https://github.com/settings/personal-access-tokens/new
2. Choose **Fine-grained token**.
3. Set the resource owner to the account that owns this repository.
4. Under **Repository access**, choose **Only select repositories**.
5. Select **jxyuan666.github.io**.
6. Under **Repository permissions**, set **Contents** to **Read and write**. Keep **Metadata** at its default read-only setting.
7. Generate the token and copy it immediately.
8. Open Yuan Jinxuan Publisher, paste the token, and click **连接 GitHub**.

The app validates access to this repository. It stores the token encrypted with Windows DPAPI for the current Windows user. The token is not added to the repository or to published notes. Do not share it.

### 3. Write a note in Typora

Write and save a Markdown file (.md) in Typora. You can write the article body normally; the publisher adds the Hugo metadata.

The title is detected from an existing YAML title, the first Markdown H1 heading, or the filename. You can edit it in the publisher.

For images, keep local image files beside the Markdown file or in a subfolder and use relative Markdown paths, for example:

    ![Relaxed structure](images/structure.png)

### 4. Adapt the note to the site

1. Open Yuan Jinxuan Publisher.
2. Click **选择 .md** and select your Typora note.
3. Check or edit the title.
4. Choose one of the five knowledge areas.
5. The date defaults to today; change it if needed.
6. Add optional comma-separated tags.
7. Click **适配主题 / 生成预览**.

The app generates Hugo front matter, sets the note to published, removes a duplicate H1 title when appropriate, copies local Markdown images into the article folder, and rewrites their paths. Review the preview and any image warnings before publishing.

### 5. Publish

1. Click **上传并发布**.
2. Confirm the target title, category and date.
3. The app creates a Git commit on the repository's main branch.
4. GitHub Actions automatically builds and deploys the site.
5. Follow the build at https://github.com/jxyuan666/jxyuan666.github.io/actions

When the deployment succeeds, the note appears under its category on the homepage. Newer dates are listed first.

## How notes are stored

The app creates a Hugo page bundle:

    content/
      notes/
        vasp/
          your-note-slug/
            index.md
            images/
              structure.png

The five category folders are vasp, python, linux, physics and mathematics. Each note contains generated title, date, category, optional tags and draft metadata.

## Local development

The site is built with Hugo Extended. GitHub Actions handles the production build and GitHub Pages deployment on every push to main.

To preview locally, install Hugo Extended and run:

    hugo server -D

## Publisher source

The Windows application source and build instructions are in publisher/. The GitHub Actions workflow builds a self-contained win-x64 single-file executable and publishes it as a prerelease asset.
