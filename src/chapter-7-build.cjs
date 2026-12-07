const fs = require('node:fs');
const path = require('node:path');
const katex = require('./vendor/katex.cjs');

module.exports = function buildChapter7(source, output) {
  const read = name => fs.readFileSync(path.join(source, name), 'utf8');
  const formulas = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
  const detail = read('chapter-7-detail.html').split(/<!-- section: ([a-z0-9-]+) -->/);
  const sections = new Map();
  for (let i = 1; i < detail.length; i += 2) sections.set(detail[i], detail[i + 1].trim());
  const html = read('chapter-7.html')
    .replace(/<!-- expanded: ([a-z0-9-]+) -->/g, (_, name) => {
      const section = sections.get(name);
      if (!section) throw Error('Missing expanded Chapter 7 section: ' + name);
      sections.delete(name);
      return section;
    })
    .replace(formulas, (_, inline, display) => {
      const math = (inline ?? display).trim().replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
      const rendered = katex.renderToString(math, {
        displayMode: display !== undefined, output: 'mathml', throwOnError: true, trust: false
      });
      return display === undefined ? rendered : '<div class="equation" tabindex="0">' + rendered + '</div>';
    })
    .replace('<!-- chapter styles -->', () => '<style>\n' + read('chapter-7.css') + '\n</style>')
    .replace('<!-- chapter interactions -->', () => '<script>\n' + read('study-reader.js') + '\n'
      + read('chapter-7-study.js') + '\n' + read('chapter-7.js') + '\n</script>');
  if (sections.size) throw Error('Unused expanded Chapter 7 sections: ' + [...sections.keys()].join(', '));
  const dir = path.join(output, 'chapter-7');
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  if (path.resolve(source) !== path.resolve(output, 'src')) {
    for (const name of ['chapter-7-build.cjs', 'chapter-7.html', 'chapter-7-detail.html', 'chapter-7.css',
      'chapter-7.js', 'chapter-7-study.js', 'study-reader.js']) {
      fs.copyFileSync(path.join(source, name), path.join(output, 'src', name));
    }
  }
};
