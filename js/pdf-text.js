// =====================================================================
//  Reads the text of a ready-made PDF and turns it into headings,
//  paragraphs and lists for the guide editor (admin area only).
//  Layout, colours and pictures are not copied: the PDF itself stays
//  available as the "original design" download.
// =====================================================================
(function () {
  const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/";

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // items: [{ str, x, y, w, h }] of one page  ->  lines, top to bottom
  function linesOf(items) {
    const its = items.filter((i) => i.str && i.str.trim() !== "")
      .sort((a, b) => (b.y - a.y) || (a.x - b.x));
    const lines = [];
    its.forEach((it) => {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - it.y) <= 0.5 * Math.max(last.h, it.h)) {
        const gap = it.x - last.endX;
        last.text += (gap > 0.15 * it.h && !/\s$/.test(last.text) && !/^\s/.test(it.str) ? " " : "") + it.str;
        last.endX = it.x + it.w; last.h = Math.max(last.h, it.h);
      } else {
        lines.push({ text: it.str, y: it.y, h: it.h, endX: it.x + it.w });
      }
    });
    lines.forEach((l) => { l.text = l.text.replace(/\s+/g, " ").trim(); });
    return lines.filter((l) => l.text);
  }

  function toHtml(pages) {
    const all = pages.map(linesOf);
    // Lines repeated on most pages (running headers, footers, page numbers) are dropped
    const freq = {};
    all.forEach((ls) => new Set(ls.map((l) => l.text)).forEach((t) => { freq[t] = (freq[t] || 0) + 1; }));
    const many = pages.length > 2;
    const keep = all.map((ls) => ls.filter((l) =>
      !(many && freq[l.text] >= Math.ceil(pages.length * 0.6)) && !/^(page\s*)?\d{1,3}$/i.test(l.text)));

    // The most common text size is the body size
    const weight = {};
    keep.forEach((ls) => ls.forEach((l) => { const k = Math.round(l.h); weight[k] = (weight[k] || 0) + l.text.length; }));
    const body = Number(Object.keys(weight).sort((a, b) => weight[b] - weight[a])[0]) || 12;

    const out = [];
    let para = [], list = null;
    const flushPara = () => { if (para.length) out.push("<p>" + esc(para.join(" ")) + "</p>"); para = []; };
    const flushList = () => { if (list) out.push(`<${list.tag}>` + list.items.map((i) => "<li>" + esc(i) + "</li>").join("") + `</${list.tag}>`); list = null; };
    const flush = () => { flushPara(); flushList(); };

    keep.forEach((ls) => {
      flush();
      let prev = null;
      ls.forEach((l) => {
        const ratio = l.h / body;
        const bullet = /^([\u2022\u00b7\u25cf\u25aa\u2013\-*]|\d{1,2}[.)])\s+/.exec(l.text);
        if (ratio >= 1.45 && l.text.length < 140) { flush(); out.push("<h2>" + esc(l.text) + "</h2>"); }
        else if (ratio >= 1.18 && l.text.length < 140) { flush(); out.push("<h3>" + esc(l.text) + "</h3>"); }
        else if (bullet) {
          flushPara();
          const tag = /\d/.test(bullet[1]) ? "ol" : "ul";
          if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
          list.items.push(l.text.slice(bullet[0].length));
        } else {
          if (list && prev && prev.y - l.y < 1.6 * l.h && l.text[0] === l.text[0].toLowerCase()) {
            list.items[list.items.length - 1] += " " + l.text;    // a wrapped list line
          } else {
            flushList();
            if (para.length && prev && prev.y - l.y > 1.7 * l.h) flushPara();
            para.push(l.text);
          }
        }
        prev = l;
      });
    });
    flush();
    return out.join("\n");
  }

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = PDFJS + "pdf.min.js";
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js"; resolve(window.pdfjsLib); };
      s.onerror = () => reject(new Error("Could not load the PDF reader."));
      document.head.appendChild(s);
    });
  }

  async function extract(arrayBuffer) {
    const lib = await loadPdfJs();
    const pdf = await lib.getDocument({ data: arrayBuffer }).promise;
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const tc = await (await pdf.getPage(n)).getTextContent();
      pages.push(tc.items.map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height })));
    }
    return toHtml(pages);
  }

  window.PdfText = { extract, toHtml };
})();
