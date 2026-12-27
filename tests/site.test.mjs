import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateSite, renderMarkdown } from "../scripts/site-content.mjs";
import { checkSite } from "../scripts/check-site.mjs";
import { homeLanguage } from "../site/language.js";
import { downloadButton, releaseBadge } from "../scripts/site-downloads.mjs";
const root = path.resolve(import.meta.dirname, "..");
const published = {
  tag_name: "v1.2.3",
  draft: false,
  prerelease: false,
  assets: [
    { name: "phemios-App-1.2.3-macOS-AppleSilicon.dmg", state: "uploaded" },
    { name: "phemios-App-1.2.3-Windows-x64.msi", state: "uploaded" },
    { name: "phemios-App-1.2.3-Linux-x86_64.AppImage", state: "new" },
  ],
};

test("the homepage follows French and keeps an explicit language choice", () => {
  assert.equal(homeLanguage("fr-CA"), "fr");
  assert.equal(homeLanguage("en-GB"), "en");
  assert.equal(homeLanguage("pl-PL"), "en");
  assert.equal(homeLanguage(undefined), "en");
  assert.equal(homeLanguage("pl-PL", "fr"), "fr");
  assert.equal(homeLanguage("fr-FR", "en"), "en");
});

for (const language of ["fr", "en"]) {
  test(`website ${language}: the complete manual has valid navigation, assets and explicit ecosystem links`, async () => {
    const out = await mkdtemp(path.join(tmpdir(), "phemios-site-"));
    try {
      const pages = await generateSite(root, out, published);
      await checkSite(out, { technical: false });
      const badge = await readFile(path.join(out, "assets/release-badge.svg"), "utf8");
      assert.ok(badge.includes(">download: v1.2.3</title>"));
      const home = await readFile(
        path.join(out, language === "fr" ? "index.html" : "en/index.html"),
        "utf8",
      );
      assert.match(home, new RegExp(`<html lang="${language}"`));
      assert.match(home, /<script type="module" src="(?:\.\.\/)?language\.js"><\/script>/);
      assert.match(home, /[?]lang=fr" lang="fr"/);
      assert.match(home, /[?]lang=en" lang="en"/);
      assert.match(
        home,
        /\/releases\/download\/v1\.2\.3\/phemios-App-1\.2\.3-macOS-AppleSilicon\.dmg/,
      );
      assert.match(home, /data-installer="windows"/);
      assert.doesNotMatch(home, /data-installer="linux"|<!-- DOWNLOAD_BUTTON -->/);
      assert.match(
        home,
        /class="primary download-main" href="https:\/\/github\.com\/craft-and-code\/phemios\/releases\/latest"/,
      );
      assert.doesNotMatch(home, /href="[^" ]*demo\//);
      assert.match(home, /href="https:\/\/craft-and-code\.github\.io\/aede\/"/);
      assert.match(home, /href="https:\/\/craft-and-code\.github\.io\/FlacCompagnon\/"/);
      assert.doesNotMatch(home, /<iframe|<form|https?:\/\/[^" ]+\.(?:js|css|png|woff)/);
      assert.equal(pages.length, 12);
      assert.match(home, /mcp\/(fr|en)\/index\.html/);
      for (const slug of ["index", "configuration", "commands"]) {
        const document = await readFile(path.join(out, "mcp", language, slug + ".html"), "utf8");
        assert.ok(document.includes(`../${language === "fr" ? "en" : "fr"}/${slug}.html`));
        assert.match(document, /phemios_application|phemios-player/);
        assert.match(document, /class="manual-content"/);
      }

      assert.ok(pages.some((page) => page.slug === "project-statistics"));
      const snapshot = JSON.parse(
        await readFile(path.join(out, "project-statistics.json"), "utf8"),
      );
      const statistics = await readFile(
        path.join(out, "docs", language, "project-statistics.html"),
        "utf8",
      );
      assert.ok(
        statistics.includes(snapshot.revision),
        "the page retains the measured HEAD revision",
      );
      assert.match(statistics, /href="\.\.\/\.\.\/project-statistics.json"/);
      assert.ok(snapshot.source.physical_lines > snapshot.source.nonblank_lines);
      assert.ok(snapshot.source_roots.includes("tests"));
      for (const page of pages) {
        const text = await readFile(path.join(out, "docs", language, page.slug + ".html"), "utf8");
        assert.ok(text.includes(`../${language === "fr" ? "en" : "fr"}/${page.slug}.html`));
        assert.ok(text.includes(`href="${page.slug}.html" data-search=`));
        assert.match(text, /class="manual-toc"/);
        assert.match(text, /rust\/phemios_core\/index.html/);
        assert.match(text, /components\/index.html/);
      }
      await assert.rejects(checkSite(out), /missing target|ENOENT/);
      for (const name of [
        "components/index.html",
        "components/index.json",
        "rust/phemios_core/index.html",
        "typescript/index.html",
      ]) {
        await mkdir(path.dirname(path.join(out, name)), { recursive: true });
        await writeFile(path.join(out, name), "test-only technical output");
      }
      await checkSite(out);
    } finally {
      await rm(out, { recursive: true, force: true });
    }
  });
}
test("unpublished or malformed releases only offer GitHub fallback links", () => {
  for (const release of [
    undefined,
    { ...published, draft: true },
    { ...published, prerelease: true },
    { ...published, tag_name: "v1/unsafe" },
  ]) {
    const button = downloadButton("en", release);
    assert.doesNotMatch(button, /data-installer|\/releases\/download\//);
    assert.match(button, /Choose an operating system/);
    assert.ok(releaseBadge(release).includes(">download: latest release</title>"));
  }
});
test("manual rendering keeps literal text and code, rewrites chapter links and refuses executable links", () => {
  const result = renderMarkdown(
    "# Title\n\n## Same title\n\n<script>alert(1)</script> [Next](playback.md) **Read**\n\n## Same title\n\n```\n<a>\n```",
  );
  assert.match(result.html, /&lt;script&gt;/);
  assert.match(result.html, /href="playback.html"/);
  assert.match(result.html, /<code>&lt;a&gt;<\/code>/);
  assert.deepEqual(
    result.headings.map((h) => h.id),
    ["same-title", "same-title-2"],
  );
  assert.throws(() => renderMarkdown("[Bad](javascript:alert)"), /Unsupported/);
  assert.throws(() => renderMarkdown("```\nnot closed"), /Unclosed/);
});
