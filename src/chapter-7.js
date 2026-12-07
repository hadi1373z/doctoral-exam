(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const range = id => Number(byId(id).value);
  const pretty = value => value !== 0 && Math.abs(value) < .001
    ? value.toExponential(2)
    : new Intl.NumberFormat('en', {maximumFractionDigits: 4}).format(value);

  function showMetrics(id, pairs) {
    const cards = pairs.map(([label, amount]) => {
      const card = document.createElement('div');
      const title = document.createElement('span');
      const value = document.createElement('strong');
      title.textContent = label;
      value.textContent = amount;
      card.append(title, value);
      return card;
    });
    byId(id).replaceChildren(...cards);
  }

  const flips = [];
  function forecast(heads, remaining) {
    if (remaining === 0) return Number(heads >= 2);
    return (forecast(heads + 1, remaining - 1) + forecast(heads, remaining - 1)) / 2;
  }
  function updateForecast() {
    const heads = flips.filter(Boolean).length;
    const remaining = 3 - flips.length;
    const coins = Array.from({length: 3}, (_, i) => {
      const coin = document.createElement('span');
      coin.className = i < flips.length ? 'coin revealed' : 'coin';
      coin.textContent = i < flips.length ? (flips[i] ? 'H' : 'T') : '·';
      coin.setAttribute('aria-label', 'Coin ' + (i + 1) + ': ' + (i < flips.length ? (flips[i] ? 'heads' : 'tails') : 'unrevealed'));
      return coin;
    });
    byId('coin-line').replaceChildren(...coins);
    byId('coin-heads').disabled = byId('coin-tails').disabled = remaining === 0;
    showMetrics('forecast-result', remaining > 0
      ? [['Forecast now', pretty(forecast(heads, remaining))], ['If heads next', pretty(forecast(heads + 1, remaining - 1))], ['If tails next', pretty(forecast(heads, remaining - 1))]]
      : [['Final value of L', String(forecast(heads, 0))], ['Heads revealed', String(heads)]]);
  }
  byId('coin-heads').addEventListener('click', () => { if (flips.length < 3) flips.push(1); updateForecast(); });
  byId('coin-tails').addEventListener('click', () => { if (flips.length < 3) flips.push(0); updateForecast(); });
  byId('coin-reset').addEventListener('click', () => { flips.length = 0; updateForecast(); byId('coin-heads').focus(); });
  updateForecast();

  function updateAzuma() {
    const n = range('azuma-n');
    const u = range('azuma-u');
    byId('azuma-n-value').value = n;
    byId('azuma-u-value').value = u;
    const exposures = [['Vertex blocks', n - 1], ['Single edges', n * (n - 1) / 2]];
    showMetrics('azuma-result', exposures.map(([label, steps]) => {
      const bound = Math.min(1, 2 * Math.exp(-u * u / (2 * steps)));
      return [label + ' · ' + pretty(steps) + ' steps', bound === 1 ? '1 (trivial)' : pretty(bound)];
    }));
  }
  ['azuma-n', 'azuma-u'].forEach(id => byId(id).addEventListener('input', updateAzuma));
  updateAzuma();

  function updateSeries() {
    const alpha = range('series-alpha') / 100;
    const a = range('series-n');
    const epsilon = 1.5 * alpha - 1.25;
    const q = Math.pow(10, -a * epsilon);
    const first = q ** 4;
    byId('series-alpha-value').value = alpha.toFixed(2);
    byId('series-n-value').value = a;
    showMetrics('series-result', [['Successive ratio q', pretty(q)], ['First term q⁴', pretty(first)], ['Infinite bound q⁴/(1 − q)', pretty(first / (1 - q))]]);
  }
  ['series-alpha', 'series-n'].forEach(id => byId(id).addEventListener('input', updateSeries));
  updateSeries();

  const masks = ['100', '010', '110', '101', '011', '111'];
  const weightIds = ['mask-1', 'mask-2', 'mask-3'];
  const weightValues = () => weightIds.map(range);
  function updateMasks() {
    const raw = weightValues();
    const norm = Math.hypot(...raw);
    const weights = norm ? raw.map(w => w / norm) : [1, 1, 0].map(w => w / Math.SQRT2);
    raw.forEach((value, i) => { byId('mask-value-' + (i + 1)).value = value; });
    const costs = masks.map(mask => [...mask].reduce((cost, digit, i) => cost + Number(digit) * weights[i], 0));
    const exact = Math.min(...costs.slice(0, 2));
    const padded = Math.min(...costs);
    byId('mask-summary').textContent = (norm ? '' : 'All raw weights are zero, so the example uses the balanced weights. ')
      + 'Normalized weights (' + weights.map(pretty).join(', ') + '). Exact minimum '
      + pretty(exact) + '; minimum with padding ' + pretty(padded) + '.';
    const rows = masks.map((mask, i) => {
      const row = document.createElement('tr');
      const minimum = Math.abs(costs[i] - padded) < 1e-10;
      if (minimum) row.classList.add('cheapest');
      for (const value of [mask, i < 2 ? 'Exact' : 'Padded', pretty(costs[i]) + (minimum ? ' · minimum' : '')]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    });
    byId('mask-rows').replaceChildren(...rows);
  }
  function setWeights(values) {
    values.forEach((value, i) => { byId(weightIds[i]).value = value; });
    updateMasks();
  }
  weightIds.forEach(id => byId(id).addEventListener('input', updateMasks));
  byId('mask-negative').addEventListener('click', () => setWeights([1, 1, -2]));
  byId('mask-absolute').addEventListener('click', () => setWeights(weightValues().map(Math.abs)));
  byId('mask-balanced').addEventListener('click', () => setWeights([1, 1, 0]));
  updateMasks();

  function updateMix() {
    const weight = range('mix-weight') / 100;
    byId('mix-weight-value').value = weight.toFixed(2);
    const x = 37 + 150 * weight;
    const y = 30 + 150 * weight;
    byId('mix-point').setAttribute('cx', x);
    byId('mix-point').setAttribute('cy', y);
    byId('mix-ray').setAttribute('x2', x);
    byId('mix-ray').setAttribute('y2', y);
    showMetrics('mix-result', [
      ['Mixed mask', '(' + pretty(weight) + ', ' + pretty(1 - weight) + ')'],
      ['Squared distance', pretty(weight ** 2 + (1 - weight) ** 2)]
    ]);
  }
  byId('mix-weight').addEventListener('input', updateMix);
  byId('mix-midpoint').addEventListener('click', () => { byId('mix-weight').value = 50; updateMix(); });
  updateMix();

  const derivativeTerms = [
    {coefficient: 2, variables: [1, 2]},
    {coefficient: 3, variables: [1, 3]},
    {coefficient: 1, variables: [3, 4]}
  ];
  const pinControls = [...document.querySelectorAll('#derivative-lab input[type="checkbox"]')];
  function updateDerivative() {
    const pins = pinControls.filter(input => input.checked).map(input => Number(input.value));
    const p = range('derivative-p') / 100;
    byId('derivative-p-value').value = p.toFixed(2);
    const remaining = derivativeTerms
      .filter(term => pins.every(pin => term.variables.includes(pin)))
      .map(term => ({coefficient: term.coefficient, variables: term.variables.filter(variable => !pins.includes(variable))}));
    const polynomial = remaining.map(({coefficient, variables}) =>
      (coefficient === 1 && variables.length ? '' : String(coefficient)) +
      variables.map(variable => 't' + '₁₂₃₄'[variable - 1]).join('')).join(' + ') || '0';
    const mean = remaining.reduce((sum, term) => sum + term.coefficient * p ** term.variables.length, 0);
    showMetrics('derivative-result', [
      ['Derivative for {' + pins.join(', ') + '}', polynomial],
      ['Expected derivative', pretty(mean)]
    ]);
  }
  pinControls.forEach(input => input.addEventListener('change', updateDerivative));
  byId('derivative-p').addEventListener('input', updateDerivative);
  updateDerivative();

  const approximationFunctions = {
    corner: x => Math.abs(x - .5),
    square: x => x ** 2
  };
  function bernstein(f, n, x) {
    if (x === 0 || x === 1) return f(x);
    let probability = (1 - x) ** n;
    let value = probability * f(0);
    for (let j = 0; j < n; j++) {
      probability *= ((n - j) / (j + 1)) * (x / (1 - x));
      value += probability * f((j + 1) / n);
    }
    return value;
  }
  const chartX = x => 44 + 382 * x;
  const chartY = y => 195 - 160 * y;
  function updateBernstein() {
    const f = approximationFunctions[byId('bernstein-function').value];
    const n = range('bernstein-n');
    const x = range('bernstein-x') / 100;
    byId('bernstein-n-value').value = n;
    byId('bernstein-x-value').value = x.toFixed(2);
    const nodes = Array.from({length: 61}, (_, i) => i / 60);
    const points = fn => nodes.map(t => chartX(t) + ',' + chartY(fn(t))).join(' ');
    byId('bernstein-original').setAttribute('points', points(f));
    byId('bernstein-approximation').setAttribute('points', points(t => bernstein(f, n, t)));
    byId('bernstein-marker').setAttribute('x1', chartX(x));
    byId('bernstein-marker').setAttribute('x2', chartX(x));
    const exact = f(x);
    const approximation = bernstein(f, n, x);
    byId('bernstein-dot').setAttribute('cx', chartX(x));
    byId('bernstein-dot').setAttribute('cy', chartY(approximation));
    showMetrics('bernstein-result', [
      ['Original f(x)', pretty(exact)],
      ['Polynomial Pₙ(x)', pretty(approximation)],
      ['Absolute error', pretty(Math.abs(exact - approximation))]
    ]);
  }
  byId('bernstein-function').addEventListener('change', updateBernstein);
  ['bernstein-n', 'bernstein-x'].forEach(id => byId(id).addEventListener('input', updateBernstein));
  updateBernstein();

  const links = [...document.querySelectorAll('.contents nav a')];
  const sections = links.map(link => byId(link.hash.slice(1)));
  const selector = byId('chapter-selector');
  const pager = byId('chapter-pager');
  let sectionView = true;
  let current = 0;
  links.forEach((link, index) => {
    const option = document.createElement('option');
    option.value = sections[index].id;
    option.textContent = link.textContent.trim();
    selector.append(option);
    sections[index].querySelector('h2').tabIndex = -1;
  });

  function setCurrent(index) {
    current = index;
    selector.value = sections[index].id;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function renderReader() {
    setCurrent(current);
    sections.forEach((section, index) => { section.hidden = sectionView && index !== current; });
    byId('section-view').setAttribute('aria-pressed', String(sectionView));
    byId('whole-view').setAttribute('aria-pressed', String(!sectionView));
    pager.hidden = !sectionView;
    const targets = [[current - 1, 'Previous section', 'previous'], [current + 1, 'Next section', 'next']];
    pager.replaceChildren(...targets.filter(([index]) => sections[index]).map(([index, label, direction]) => {
      const link = document.createElement('a');
      const caption = document.createElement('small');
      caption.textContent = label;
      link.href = '#' + sections[index].id;
      link.dataset.direction = direction;
      link.append(caption, links[index].textContent.trim());
      return link;
    }));
  }

  function revealHash(focus) {
    const target = byId(location.hash.slice(1));
    const index = sections.indexOf(target?.closest('.lesson'));
    if (index >= 0) setCurrent(index);
    renderReader();
    if (index >= 0) {
      requestAnimationFrame(() => {
        target.scrollIntoView({block: 'start'});
        if (focus) sections[index].querySelector('h2').focus({preventScroll: true});
      });
    }
  }
  function setView(single) {
    if (sectionView === single) return;
    sectionView = single;
    const section = sections[current];
    renderReader();
    section.scrollIntoView({block: 'start'});
  }
  byId('section-view').addEventListener('click', () => setView(true));
  byId('whole-view').addEventListener('click', () => setView(false));
  selector.addEventListener('change', () => {
    const hash = '#' + selector.value;
    if (hash === location.hash) revealHash(true);
    else location.hash = hash;
  });
  window.addEventListener('hashchange', () => revealHash(true));
  document.documentElement.classList.add('reader-ready');
  byId('reader-tools').hidden = false;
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
  byId('print-guide').addEventListener('click', () => window.print());
})();
