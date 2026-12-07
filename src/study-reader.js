function mountStudyReader(questions) {
  const links = [...document.querySelectorAll('.contents nav a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const selector = document.getElementById('chapter-selector');
  const pager = document.getElementById('chapter-pager');
  const sectionButton = document.getElementById('section-view');
  const wholeButton = document.getElementById('whole-view');
  let sectionView = true;
  let current = 0;

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function checkpoint(section, question) {
    if (!question) return;
    const [prompt, choices, answer, explanation] = question;
    const activity = node('section', '', 'proof-check');
    activity.id = section.id + '-check';
    const title = node('h3', 'Check the proof step');
    const label = node('p', prompt);
    label.id = activity.id + '-prompt';
    const options = node('div', '', 'check-options');
    options.setAttribute('role', 'group');
    options.setAttribute('aria-labelledby', label.id);
    const result = node('p', '', 'proof-feedback');
    result.setAttribute('role', 'status');
    result.hidden = true;
    const buttons = choices.map((choice, index) => {
      const button = node('button', choice);
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
        const correct = index === answer;
        result.textContent = (correct ? 'Correct. ' : 'Try again. ') + explanation;
        result.dataset.correct = String(correct);
        result.hidden = false;
      });
      return button;
    });
    options.append(...buttons);
    activity.append(title, label, options, result);
    section.append(activity);
  }

  function headingText(heading) {
    const copy = heading.cloneNode(true);
    for (const math of copy.querySelectorAll('.katex')) {
      const label = math.querySelector('annotation')?.textContent ?? '';
      math.replaceWith(document.createTextNode(label.replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '')));
    }
    return copy.textContent.trim();
  }

  function addOutline(section) {
    const outline = node('details', '', 'section-outline');
    const nav = node('nav');
    nav.setAttribute('aria-label', 'Topics in this section');
    const headings = [...section.querySelectorAll(':scope > h3, :scope > .lab > h3, :scope > .proof-check > h3')];
    headings.forEach((heading, i) => {
      const target = heading.closest('.lab, .proof-check') ?? heading;
      if (!target.id) target.id = section.id + '-topic-' + (i + 1);
      const anchor = node('a', headingText(heading));
      anchor.href = '#' + target.id;
      nav.append(anchor);
    });
    outline.append(node('summary', 'In this section'), nav);
    section.querySelector('h2').after(outline);
  }

  links.forEach((link, index) => {
    const section = sections[index];
    const option = node('option', link.textContent.trim());
    option.value = section.id;
    selector.append(option);
    section.querySelector('h2').tabIndex = -1;
    checkpoint(section, questions[section.id]);
    addOutline(section);
  });

  function setCurrent(index) {
    current = index;
    selector.value = sections[index].id;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function render() {
    setCurrent(current);
    sections.forEach((section, index) => { section.hidden = sectionView && index !== current; });
    sectionButton.setAttribute('aria-pressed', String(sectionView));
    wholeButton.setAttribute('aria-pressed', String(!sectionView));
    pager.hidden = !sectionView;
    const neighbors = [[current - 1, 'Previous section', 'previous'], [current + 1, 'Next section', 'next']];
    pager.replaceChildren(...neighbors.filter(([index]) => sections[index]).map(([index, label, direction]) => {
      const anchor = node('a');
      anchor.href = '#' + sections[index].id;
      anchor.dataset.direction = direction;
      anchor.append(node('small', label), links[index].textContent.trim());
      return anchor;
    }));
  }
  function revealHash(focus) {
    const target = document.getElementById(location.hash.slice(1));
    const index = sections.indexOf(target?.closest('.lesson'));
    if (index >= 0) setCurrent(index);
    render();
    if (index >= 0) requestAnimationFrame(() => {
      target.scrollIntoView({block: 'start'});
      if (!focus) return;
      const heading = target === sections[index] ? target.querySelector('h2')
        : target.matches('h3,h4') ? target : target.querySelector('h3,h4');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({preventScroll: true});
      }
    });
  }
  function setView(single) {
    if (sectionView === single) return;
    sectionView = single;
    const section = sections[current];
    render();
    section.scrollIntoView({block: 'start'});
  }
  sectionButton.addEventListener('click', () => setView(true));
  wholeButton.addEventListener('click', () => setView(false));
  selector.addEventListener('change', () => {
    const hash = '#' + selector.value;
    if (hash === location.hash) revealHash(true);
    else location.hash = hash;
  });
  window.addEventListener('hashchange', () => revealHash(true));
  document.documentElement.classList.add('reader-ready');
  document.getElementById('reader-tools').hidden = false;
  revealHash(false);

  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      if (sectionView) return;
      const visible = entries.find(entry => entry.isIntersecting);
      if (visible) setCurrent(sections.indexOf(visible.target));
    }, {rootMargin: '0px 0px -70% 0px'});
    sections.forEach(section => watcher.observe(section));
  }
  let closedDetails = [];
  window.addEventListener('beforeprint', () => {
    closedDetails = [...document.querySelectorAll('details:not([open])')];
    closedDetails.forEach(detail => { detail.open = true; });
  });
  window.addEventListener('afterprint', () => closedDetails.forEach(detail => { detail.open = false; }));
  document.getElementById('print-guide').addEventListener('click', () => window.print());
}
