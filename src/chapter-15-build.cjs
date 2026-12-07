const fs = require('node:fs');
const path = require('node:path');
const katex = require('./vendor/katex.cjs');

const chapters = [
  ['codes', '15.1', 'Codes', '273–275'],
  ['liar', '15.2', 'Liar game', '276–278'],
  ['tenure', '15.3', 'Tenure game', '278–279'],
  ['balancing', '15.4', 'Balancing vector game', '279–281'],
  ['nonadaptive', '15.5', 'Nonadaptive algorithms', '281–282'],
  ['half-liar', '15.6', 'Half liar game', '282–284'],
  ['entropy', '15.7', 'Entropy', '284–289'],
  ['practice', '15.8', 'Exercises and solutions', '289–290'],
  ['extremal', 'Lens', 'An extremal graph', '291–292'],
];
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function sections(source) {
  const tokens = source.split(/^%% SECTION ([a-z-]+)\s*$/m);
  const result = new Map();
  for (let i = 1; i < tokens.length; i += 2) {
    if (result.has(tokens[i])) throw Error('Duplicate chapter section ' + tokens[i]);
    result.set(tokens[i], tokens[i + 1].trim());
  }
  if (result.size !== chapters.length || chapters.some(([id]) => !result.has(id))) {
    throw Error('Chapter 15 source must cover all nine sections');
  }
  return result;
}

function mathHtml(text) {
  return text.replace(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g, (_, inline, display) => {
    const formula = (inline ?? display).trim()
      .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
    const html = katex.renderToString(formula, {displayMode: display !== undefined, output: 'mathml', throwOnError: true, trust: false});
    return display === undefined ? html : '<div class="equation" tabindex="0">' + html + '</div>';
  });
}

function paragraphs(tex) {
  return tex.split(/\n\s*\n/).flatMap(block => block.trim().split(/(\\\[[\s\S]*?\\\])/))
    .map(piece => piece.trim()).filter(Boolean).map(piece => {
      const safe = escape(piece);
      return safe.startsWith('\\[') ? safe : '<p>' + safe.replaceAll('\n', ' ') + '</p>';
    }).join('\n');
}

function htmlNotes(tex, exercise, lab) {
  const groups = tex.split(/^\\subsection\*\{([^}]+)\}\s*$/m);
  if (groups[0].trim()) throw Error('Text before subheading');
  const html = [];
  for (let i = 1; i < groups.length; i += 2) {
    const title = groups[i].replaceAll('--', '–');
    let body = groups[i + 1].trim();
    if (exercise) {
      const taskAndHint = body.match(/^\\task\{(.+)\}\s*\n\\hint\{(.+)\}\s*\n/);
      if (!taskAndHint) throw Error('Missing exercise prompt or hint for ' + title);
      body = body.slice(taskAndHint[0].length);
      html.push('<h3>' + escape(title) + '</h3><p>' + escape(taskAndHint[1])
        + '</p><details class="check"><summary>Hint</summary><p>' + escape(taskAndHint[2])
        + '</p></details><details class="proof exercise-solution"><summary>Worked solution</summary>'
        + paragraphs(body) + '</details>');
    } else {
      html.push('<h3>' + escape(title) + '</h3>' + paragraphs(body));
      if (i === 1 && lab) html.push(lab);
    }
  }
  return html.join('\n');
}

function buildChapter15(source, output) {
  const read = name => fs.readFileSync(path.join(source, name), 'utf8');
  const notes = sections(read('chapter-15-notes.tex'));
  const labTokens = read('chapter-15-labs.html').split(/<!-- lab: ([a-z-]+) -->/);
  const labs = new Map();
  for (let i = 1; i < labTokens.length; i += 2) labs.set(labTokens[i], labTokens[i + 1].trim());
  const nav = chapters.map(([id, label, title]) =>
    '<a href="#' + id + '"><span>' + label + '</span> ' + title + '</a>').join('\n');
  const lessons = chapters.map(([id, label, title, pages]) =>
    '<section class="lesson" id="' + id + '">\n<p class="eyebrow">' + (label === 'Lens' ? 'Probabilistic lens' : '§' + label)
    + ' · Book pp. ' + pages + '</p>\n<h2>' + title + '</h2>\n'
    + htmlNotes(notes.get(id), id === 'practice', labs.get(id)) + '\n</section>').join('\n');
  const html = mathHtml(read('chapter-15.html').replace('<!-- chapter nav -->', nav).replace('<!-- chapter lessons -->', lessons))
    .replace('<!-- chapter styles -->', () => '<style>\n' + read('chapter-7.css') + '\n' + read('chapter-15.css') + '\n</style>')
    .replace('<!-- chapter scripts -->', () => '<script>\n' + read('study-reader.js') + '\n' + read('chapter-15.js') + '\n</script>');
  const dir = path.join(output, 'chapter-15');
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  if (path.resolve(source) !== path.resolve(output, 'src')) {
    for (const name of ['chapter-15-build.cjs', 'chapter-15.html', 'chapter-15-notes.tex', 'chapter-15-print.tex',
      'chapter-15-labs.html', 'chapter-15.css', 'chapter-15.js']) {
      fs.copyFileSync(path.join(source, name), path.join(output, 'src', name));
    }
  }
}

function buildPdfSource(source, output) {
  const read = name => fs.readFileSync(path.join(source, name), 'utf8');
  const notes = sections(read('chapter-15-notes.tex'));
  const body = chapters.map(([id, label, title, pages]) => {
    const header = label === 'Lens'
      ? '\\section*{Probabilistic lens. ' + title + '}\n\\addcontentsline{toc}{section}{Probabilistic lens. ' + title + '}'
      : '\\section{' + title + '}';
    return '\\chaptersectionspace\n' + header + '\n\\bookpages{' + pages.replace('–', '--') + '}\n\n' + notes.get(id);
  }).join('\n\n');
  fs.writeFileSync(output, read('chapter-15-print.tex').replace('% CHAPTER CONTENT', () => body));
}

module.exports = buildChapter15;
module.exports.buildPdfSource = buildPdfSource;
