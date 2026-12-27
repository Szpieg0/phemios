const releases = "https://github.com/craft-and-code/phemios/releases";
const latest = releases + "/latest";
const platforms = [
  ["macos", "macOS", "Apple Silicon", "macOS-AppleSilicon.dmg", ".dmg"],
  ["windows", "Windows", "x64", "Windows-x64.msi", ".msi"],
  ["linux", "Linux", "x86_64", "Linux-x86_64.AppImage", ".AppImage"],
];

/** Render platform options from actual installers in the uploaded stable release. */
export function downloadButton(language, release) {
  const french = language === "fr";
  const prefix = french ? "" : "../";
  const label = french ? "Télécharger Phémios" : "Download Phémios";
  const choose = french ? "Choisir un système" : "Choose an operating system";
  const all = french ? "Toutes les versions sur GitHub" : "All releases on GitHub";
  const valid =
    typeof release?.tag_name === "string" &&
    /^v\d+\.\d+\.\d+$/.test(release.tag_name) &&
    release.draft === false &&
    release.prerelease === false &&
    Array.isArray(release.assets);
  const files = new Set(
    valid
      ? release.assets.filter((asset) => asset?.state === "uploaded").map((asset) => asset.name)
      : [],
  );
  const options = platforms
    .map(([id, name, architecture, suffix, format]) => {
      const file = valid ? `phemios-App-${release.tag_name.slice(1)}-${suffix}` : "";
      const direct = files.has(file);
      const href = direct ? `${releases}/download/${release.tag_name}/${file}` : latest;
      const target = direct
        ? ` data-installer="${id}" aria-label="${label} ${french ? "pour" : "for"} ${name} · ${architecture}"`
        : "";
      return `<a href="${href}"${target}>
      <img class="download-os-icon" src="${prefix}assets/download-${id}.svg" alt="" width="16" height="16">
      <span>${name}<small>${architecture} · ${format}</small></span>
    </a>`;
    })
    .join("\n");
  return `<div class="download-control" id="telechargement">
    <a class="primary download-main" href="${latest}">${label}</a>
    <details class="download-options" name="download-options">
      <summary aria-label="${choose}" title="${choose}"><span class="download-chevron" aria-hidden="true"></span></summary>
      <div class="download-menu">
        ${options}
        <a class="download-releases" href="${releases}">${all}</a>
      </div>
    </details>
  </div>`;
}
