# Syllabook starter

A phone study app that holds all of your classes. Each class gets **lessons** (learn first), **checked practice**, flashcards, a **teach-it** mode and a **plan** built from your syllabus. You add a class by giving Claude your syllabus and textbook.

It is a plain website (no accounts, no servers). It works offline and saves your progress **on your phone only**. Your copy is completely separate from anyone else's.

## Set it up (about 10 minutes, once)

1. **Make your own copy.** On this repository's page tap **Use this template**, then **Create a new repository**. Name it anything, and choose **Public** (GitHub Pages needs that on a free account). It will not contain any textbook text.
2. **Turn on the website.** In your new repository go to **Settings**, then **Pages**. Set **Source** to *Deploy from a branch*, **Branch** to `main`, **Folder** to `/ (root)`, and **Save**. In a minute or two it shows your address, like `https://your-name.github.io/your-repo/`.
3. **Add your first class.** You need Claude with a coding workspace (Claude Code on the web, connected to GitHub). Open your new repository there, upload your **syllabus** and **textbook PDF** for one class, and say:
   > Add this class to Syllabook. Read CLAUDE.md first.

   Claude reads the schedule and the book, scaffolds the class, writes lessons and practice, checks everything against the book, builds the site and pushes it. It will ask you about anything in the syllabus that looks wrong.
4. **Put it on your phone.** Open your address in **Safari** on iPhone, tap **Share**, then **Add to Home Screen**. Open it from the icon every time. (Progress saved in a Safari tab does not carry over to the icon.)
5. **Repeat step 3 for each class.** Each class is added as its own card, with its own progress.

## Good to know

- **Your textbook stays private.** Only page numbers are published, never the book's text.
- **Back up your progress** now and then: on the first screen open *Back up or restore my progress* and keep the text in Notes.
- **Accuracy:** Claude is asked to leave out anything it cannot verify, and to say plainly what was and was not checked. It is still worth glancing at the page cited for anything that surprises you.
- **Switching off:** to take your site offline, make the repository private or unpublish Pages. Your progress stays on your phone.

## What is in here

`src/_template/` the class app Claude copies for each new class · `src/shared/` the lesson system · `tools/` scaffolding, build and verification scripts · `CLAUDE.md` the instructions Claude follows · `courses.json` your list of classes (empty at first).
