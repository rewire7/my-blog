/* Minimal markdown -> HTML parser. Supports headings, paragraphs, bold/italic,
   links, images, flat lists, fenced/inline code, blockquotes, horizontal rules.
   Unsupported syntax falls back to escaped plain text instead of throwing. */
var parseMarkdown = (function () {
  var CB_OPEN = "@@CB";
  var CB_CLOSE = "@@";
  var CS_OPEN = "@@CS";
  var CS_CLOSE = "@@";

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function extractCodeBlocks(markdown) {
    var blocks = [];
    var text = markdown.replace(/```([\w-]*)\r?\n([\s\S]*?)```/g, function (match, lang, code) {
      var index = blocks.length;
      blocks.push({ lang: lang, code: code.replace(/\n$/, "") });
      return CB_OPEN + index + CB_CLOSE;
    });
    return { text: text, blocks: blocks };
  }

  function parseBlocks(text) {
    var codeLineRe = /^@@CB(\d+)@@$/;
    var lines = text.split(/\r?\n/);
    var blocks = [];
    var i = 0;
    var n = lines.length;

    function isBlank(line) {
      return line.trim() === "";
    }

    function startsNewBlock(line) {
      var trimmed = line.trim();
      return (
        codeLineRe.test(trimmed) ||
        /^#{1,6}\s+/.test(line) ||
        /^(-{3,}|\*{3,}|_{3,})\s*$/.test(trimmed) ||
        /^>\s?/.test(line) ||
        /^[-*+]\s+/.test(line) ||
        /^\d+\.\s+/.test(line)
      );
    }

    while (i < n) {
      var line = lines[i];

      if (isBlank(line)) {
        i++;
        continue;
      }

      var codeMatch = line.trim().match(codeLineRe);
      if (codeMatch) {
        blocks.push({ type: "code", index: parseInt(codeMatch[1], 10) });
        i++;
        continue;
      }

      var headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        blocks.push({ type: "heading", level: headingMatch[1].length, text: headingMatch[2].trim() });
        i++;
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
        blocks.push({ type: "hr" });
        i++;
        continue;
      }

      if (/^>\s?/.test(line)) {
        var quoteLines = [];
        while (i < n && /^>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^>\s?/, ""));
          i++;
        }
        blocks.push({ type: "blockquote", text: quoteLines.join(" ") });
        continue;
      }

      if (/^[-*+]\s+/.test(line)) {
        var items = [];
        while (i < n && /^[-*+]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^[-*+]\s+/, ""));
          i++;
        }
        blocks.push({ type: "ul", items: items });
        continue;
      }

      if (/^\d+\.\s+/.test(line)) {
        var oitems = [];
        while (i < n && /^\d+\.\s+/.test(lines[i])) {
          oitems.push(lines[i].replace(/^\d+\.\s+/, ""));
          i++;
        }
        blocks.push({ type: "ol", items: oitems });
        continue;
      }

      var paraLines = [];
      while (i < n && !isBlank(lines[i]) && !startsNewBlock(lines[i])) {
        paraLines.push(lines[i]);
        i++;
      }
      if (paraLines.length) {
        blocks.push({ type: "p", text: paraLines.join(" ") });
      } else {
        i++;
      }
    }

    return blocks;
  }

  function parseInline(text) {
    var out = escapeHtml(text);

    var codeSpans = [];
    out = out.replace(/`([^`]+)`/g, function (match, code) {
      var idx = codeSpans.length;
      codeSpans.push(code);
      return CS_OPEN + idx + CS_CLOSE;
    });

    out = out.replace(
      /!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([\s\S]*?)&quot;)?\)/g,
      function (match, alt, url, title) {
        var titleAttr = title ? ' title="' + title + '"' : "";
        return '<img src="' + url + '" alt="' + alt + '"' + titleAttr + ">";
      }
    );

    out = out.replace(
      /\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([\s\S]*?)&quot;)?\)/g,
      function (match, label, url, title) {
        var titleAttr = title ? ' title="' + title + '"' : "";
        return '<a href="' + url + '"' + titleAttr + ' rel="noopener noreferrer">' + label + "</a>";
      }
    );

    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    out = out.replace(/_([^_]+)_/g, "<em>$1</em>");

    out = out.replace(/@@CS(\d+)@@/g, function (match, idx) {
      return "<code>" + codeSpans[parseInt(idx, 10)] + "</code>";
    });

    return out;
  }

  function renderBlock(block, codeBlocks) {
    switch (block.type) {
      case "heading":
        return "<h" + block.level + ">" + parseInline(block.text) + "</h" + block.level + ">";
      case "hr":
        return "<hr>";
      case "blockquote":
        return "<blockquote><p>" + parseInline(block.text) + "</p></blockquote>";
      case "ul":
        return (
          "<ul>" +
          block.items.map(function (item) { return "<li>" + parseInline(item) + "</li>"; }).join("") +
          "</ul>"
        );
      case "ol":
        return (
          "<ol>" +
          block.items.map(function (item) { return "<li>" + parseInline(item) + "</li>"; }).join("") +
          "</ol>"
        );
      case "p":
        return "<p>" + parseInline(block.text) + "</p>";
      case "code":
        var cb = codeBlocks[block.index] || { lang: "", code: "" };
        var langClass = cb.lang ? ' class="language-' + escapeHtml(cb.lang) + '"' : "";
        return "<pre><code" + langClass + ">" + escapeHtml(cb.code) + "</code></pre>";
      default:
        return "";
    }
  }

  function parseMarkdown(markdown) {
    if (typeof markdown !== "string" || markdown.length === 0) return "";
    var extracted = extractCodeBlocks(markdown);
    var blocks = parseBlocks(extracted.text);
    return blocks.map(function (block) { return renderBlock(block, extracted.blocks); }).join("\n");
  }

  return parseMarkdown;
})();
