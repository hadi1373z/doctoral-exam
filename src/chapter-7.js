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

  const links = [...document.querySelectorAll('.contents a')];
  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (!visible) return;
      for (const link of links) {
        if (link.hash === '#' + visible.target.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }, {rootMargin: '0px 0px -70% 0px'});
    document.querySelectorAll('.lesson').forEach(section => watcher.observe(section));
  }
  let closedDetails = [];
  window.addEventListener('beforeprint', () => {
    closedDetails = [...document.querySelectorAll('details:not([open])')];
    closedDetails.forEach(detail => { detail.open = true; });
  });
  window.addEventListener('afterprint', () => closedDetails.forEach(detail => { detail.open = false; }));
  byId('print-guide').addEventListener('click', () => window.print());
})();
