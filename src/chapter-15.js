(() => {
  const byId = id => document.getElementById(id);
  const number = id => Number(byId(id).value);
  const show = (id, value) => { byId(id).textContent = value; };
  const display = (x, digits = 3) => Number(x.toFixed(digits)).toString();
  const choose = (n, k) => {
    let count = 1;
    for (let i = 1; i <= k; i++) count = count * (n - i + 1) / i;
    return Math.round(count);
  };
  const entropy = p => p === 0 || p === 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
  const vector = values => '(' + values.join(', ') + ')';
  const sign = x => x > 0 ? '+1' : '−1';

  function element(tag, label, className) {
    const node = document.createElement(tag);
    node.textContent = label;
    if (className) node.className = className;
    return node;
  }

  function metrics(id, entries) {
    byId(id).replaceChildren(...entries.map(([label, value]) => {
      const card = element('div', '');
      card.append(element('span', label), element('strong', value));
      return card;
    }));
  }

  function watch(ids, render) {
    ids.forEach(id => byId(id).addEventListener('input', render));
    render();
  }

  function tile(label, description, active, onClick) {
    const button = element('button', label, 'bit-button');
    button.type = 'button';
    button.setAttribute('aria-label', description);
    button.setAttribute('aria-pressed', String(active));
    button.addEventListener('click', onClick);
    return button;
  }

  watch(['channel-p', 'channel-count'], () => {
    const p = number('channel-p') / 100;
    const copies = number('channel-count');
    let error = 0;
    for (let k = (copies + 1) / 2; k <= copies; k++) {
      error += choose(copies, k) * p ** k * (1 - p) ** (copies - k);
    }
    show('channel-p-value', display(p));
    show('channel-count-value', copies);
    metrics('channel-result', [
      ['Repetition rate', display(1 / copies)],
      ['Majority-vote error', error > 0 && error < 0.0001 ? error.toExponential(2) : display(error, 6)],
      ['Channel capacity', display(1 - entropy(p))]
    ]);
  });

  watch(['liar-q', 'liar-total', 'liar-selected'], () => {
    const q = number('liar-q');
    const total = number('liar-total');
    byId('liar-selected').max = total;
    const selected = number('liar-selected');
    const yes = q * selected + total - selected;
    const no = q * (total - selected) + selected;
    const capacity = 2 ** (q - 1);
    show('liar-q-value', q);
    show('liar-total-value', total);
    show('liar-selected-value', selected);
    metrics('liar-result', [
      ['Initial weight', display(total * (q + 1) / (2 * capacity))],
      ['Yes branch', yes + ' / ' + capacity],
      ['No branch', no + ' / ' + capacity]
    ]);
    const overloaded = Math.max(yes, no) > capacity;
    show('liar-message', overloaded
      ? 'Carole can choose ' + (yes >= no ? 'Yes' : 'No') + ' and force at least two labels to share a leaf.'
      : 'Both branches pass the counting test. A winning strategy still needs feasible splits in later rounds.');
  });

  {
    const presets = {split: [2, 2, 2, 2], under: [2, 2, 2], mixed: [1, 3, 3, 3, 3, 3, 3]};
    let chips = [];
    let points = 0;
    function render(focusId) {
      const weight = [0, 0];
      const groups = [[], []];
      for (const chip of chips) {
        weight[chip.group] += 2 ** -chip.level;
        const label = chip.group === 0 ? 'A' : 'B';
        const button = tile('Level ' + chip.level, 'Chip ' + chip.id + ', level ' + chip.level + ', group ' + label + '. Move to other group.',
          chip.group === 1, () => { chip.group = 1 - chip.group; render(chip.id); });
        button.id = 'tenure-chip-' + chip.id;
        groups[chip.group].push(button);
      }
      byId('tenure-a').replaceChildren(...groups[0]);
      byId('tenure-b').replaceChildren(...groups[1]);
      metrics('tenure-result', [
        ['Current total', display(points + weight[0] + weight[1])],
        ['If A promoted', display(points + 2 * weight[0])],
        ['If B promoted', display(points + 2 * weight[1])],
        ['Tenured', points]
      ]);
      for (const id of ['tenure-promote-a', 'tenure-promote-b']) byId(id).disabled = chips.length === 0;
      if (focusId) byId('tenure-chip-' + focusId).focus();
    }
    function reset() {
      chips = presets[byId('tenure-start').value].map((level, index) => ({id: index + 1, level, group: index % 2}));
      points = 0;
      show('tenure-message', 'Choose a partition and compare the two totals.');
      render();
    }
    function promote(group) {
      const removed = chips.filter(chip => chip.group !== group).length;
      const promoted = chips.filter(chip => chip.group === group);
      points += promoted.filter(chip => chip.level === 1).length;
      chips = promoted.filter(chip => chip.level > 1)
        .map((chip, index) => ({...chip, level: chip.level - 1, group: index % 2}));
      show('tenure-message', 'Group ' + (group === 0 ? 'A' : 'B') + ' advanced. ' + removed + ' removed. '
        + (chips.length ? 'Split the remaining chips.' : 'Game over. Total tenured: ' + points + '.'));
      render();
    }
    byId('tenure-start').addEventListener('change', reset);
    byId('tenure-reset').addEventListener('click', reset);
    byId('tenure-promote-a').addEventListener('click', () => promote(0));
    byId('tenure-promote-b').addEventListener('click', () => promote(1));
    reset();
  }

  {
    const length = 6;
    let position, move, round;
    const w = (x, remaining) => {
      let count = 0;
      for (let k = 0; k <= remaining; k++) {
        if (Math.abs(x + 2 * k - remaining) > number('balancing-alpha')) count += choose(remaining, k);
      }
      return count / 2 ** remaining;
    };
    const forecast = (p, remaining) => p.reduce((total, x) => total + w(x, remaining), 0);
    const branch = side => position.map((x, i) => x + side * move[i]);
    function render(focusIndex) {
      const done = round === length;
      show('balancing-alpha-value', number('balancing-alpha'));
      byId('balancing-vector').replaceChildren(...move.map((x, index) => {
        const button = tile(sign(x), 'Vector coordinate ' + (index + 1) + ', ' + sign(x), x === 1, () => {
          move[index] *= -1;
          render(index);
        });
        button.disabled = done;
        return button;
      }));
      metrics('balancing-result', [
        ['Round and position', round + ' / ' + length + ' · ' + vector(position)],
        ['Current potential', display(forecast(position, length - round))],
        ['Forecast with +v', done ? '—' : display(forecast(branch(1), length - round - 1))],
        ['Forecast with −v', done ? '—' : display(forecast(branch(-1), length - round - 1))]
      ]);
      for (const id of ['balancing-greedy', 'balancing-plus', 'balancing-minus']) byId(id).disabled = done;
      if (focusIndex !== undefined) byId('balancing-vector').children[focusIndex].focus();
    }
    function reset() {
      position = Array(length).fill(0);
      move = Array(length).fill(1);
      round = 0;
      show('balancing-message', 'At each round the current potential is the average of both forecasts.');
      render();
    }
    function apply(side) {
      position = branch(side);
      round++;
      show('balancing-message', round === length
        ? 'Final discrepancy ' + Math.max(...position.map(Math.abs)) + '. The potential counts the coordinates exceeding the threshold.'
        : 'You used ' + (side === 1 ? '+v' : '−v') + '. Select the next vector.');
      render();
    }
    byId('balancing-greedy').addEventListener('click', () => {
      let sum = 0;
      move = position.map(x => {
        const difference = w(x + 1, length - round - 1) - w(x - 1, length - round - 1);
        const choice = sum * difference > 0 ? -1 : 1;
        sum += choice * difference;
        return choice;
      });
      show('balancing-message', 'Greedy balancing gives a forecast gap of ' + display(Math.abs(sum)) + '.');
      render();
    });
    byId('balancing-alpha').addEventListener('input', () => {
      show('balancing-message', 'Forecasts recomputed for the new threshold.');
      render();
    });
    byId('balancing-plus').addEventListener('click', () => apply(1));
    byId('balancing-minus').addEventListener('click', () => apply(-1));
    byId('balancing-reset').addEventListener('click', reset);
    reset();
  }

  {
    const columns = [[1, 0, 1], [0, 1, 1], [1, 1, 0], [1, 0, 0]];
    const optimum = Math.min(...Array.from({length: 2 ** columns.length}, (_, mask) => {
      const rowSums = [0, 0, 0];
      columns.forEach((column, i) => column.forEach((x, j) => { rowSums[j] += (mask & (1 << i) ? 1 : -1) * x; }));
      return Math.max(...rowSums.map(Math.abs));
    }));
    let history, position;
    function render() {
      const done = history.length === columns.length;
      metrics('online-result', [
        ['Current element', done ? 'All four colored' : (history.length + 1) + ' / ' + columns.length],
        ['Revealed column', done ? '—' : vector(columns[history.length])],
        ['Current discrepancies', vector(position)]
      ]);
      byId('online-history').replaceChildren(...history.map(([column, color, current], i) => {
        const row = element('tr', '');
        row.append(...[i + 1, vector(column), sign(color), vector(current)].map(value => element('td', value)));
        return row;
      }));
      byId('online-plus').disabled = done;
      byId('online-minus').disabled = done;
      show('online-message', done
        ? 'Your final discrepancy is ' + Math.max(...position.map(Math.abs)) + '. The offline optimum for these columns is ' + optimum + '.'
        : 'Future columns are revealed after you sign this one.');
    }
    function add(color) {
      const column = columns[history.length];
      position = position.map((x, j) => x + color * column[j]);
      history.push([column, color, position]);
      render();
    }
    byId('online-reset').addEventListener('click', () => { history = []; position = [0, 0, 0]; render(); });
    byId('online-plus').addEventListener('click', () => add(1));
    byId('online-minus').addEventListener('click', () => add(-1));
    history = [];
    position = [0, 0, 0];
    render();
  }

  {
    const word = ['N', 'Y', 'Y', 'N'];
    const flip = letter => letter === 'Y' ? 'N' : 'Y';
    function render(focusIndex) {
      byId('half-word').replaceChildren(...word.map((letter, i) => tile(letter,
        'Truthful answer ' + (i + 1) + ', ' + (letter === 'Y' ? 'Yes' : 'No'), letter === 'Y', () => {
          word[i] = flip(word[i]);
          render(i);
        })));
      const variants = word.map((letter, i) => ({
        letter, result: word.map((answer, j) => j === i ? flip(answer) : answer).join('')
      }));
      const half = variants.filter(item => item.letter === 'N');
      for (const [id, items] of [['half-one-sided', half], ['half-two-sided', variants]]) {
        const words = [word.join(''), ...items.map(item => item.result)];
        byId(id).replaceChildren(...words.map(value => element('code', value)));
      }
      metrics('half-result', [['Eligible No answers', half.length], ['Half liar transcripts', half.length + 1], ['Symmetric transcripts', variants.length + 1]]);
      if (focusIndex !== undefined) byId('half-word').children[focusIndex].focus();
    }
    render();
  }

  watch(['entropy-p'], () => {
    const p = number('entropy-p') / 100;
    show('entropy-p-value', display(p));
    for (const pair of ['00', '11']) show('entropy-' + pair, display((1 - p) / 2));
    for (const pair of ['01', '10']) show('entropy-' + pair, display(p / 2));
    const conditional = entropy(p);
    metrics('entropy-result', [
      ['H(X), H(Y)', '1, 1 bit'], ['H(Y | X)', display(conditional) + ' bits'],
      ['H(X,Y)', display(1 + conditional) + ' bits'], ['Mutual information', display(1 - conditional) + ' bits']
    ]);
  });

  {
    const lines = [];
    const key = points => points.join('-');
    for (let a = 1; a < 8; a++) {
      for (let b = a + 1; b < 8; b++) {
        const line = [a, b, a ^ b].sort((x, y) => x - y);
        if (!lines.some(existing => key(existing) === key(line))) lines.push(line);
      }
    }
    const label = point => point.toString(2).padStart(3, '0');
    const pointLabels = Array.from({length: 7}, (_, i) => i + 1);
    const columns = element('tr', '');
    for (const name of ['Line', ...pointLabels.map(label)]) {
      const th = element('th', name);
      th.scope = 'col';
      columns.append(th);
    }
    byId('fano-columns').append(columns);
    const first = byId('fano-first'), second = byId('fano-second');
    const toggle = byId('fano-extra');
    let extra = false;
    function render(changed) {
      if (first.selectedIndex === second.selectedIndex) {
        const other = changed === first ? second : first;
        other.selectedIndex = (changed.selectedIndex + 1) % lines.length;
      }
      const incidences = lines.map((line, i) => extra && i === 0 ? [...line, 4] : line);
      const points = incidences[first.selectedIndex].filter(point => incidences[second.selectedIndex].includes(point));
      byId('fano-matrix').replaceChildren(...incidences.map((line, i) => {
        const row = element('tr', '');
        const header = element('th', 'L' + (i + 1));
        header.scope = 'row';
        row.dataset.selected = String(i === first.selectedIndex || i === second.selectedIndex);
        row.append(header, ...pointLabels.map(point => {
          const present = line.includes(point);
          const cell = element('td', present ? '●' : '·');
          cell.dataset.common = String(row.dataset.selected === 'true' && points.includes(point));
          cell.setAttribute('aria-label', present ? 'Incident' : 'No incidence');
          return cell;
        }));
        return row;
      }));
      const witnessCount = incidences.reduce((count, row, i) => count + incidences.slice(i + 1)
        .reduce((sum, other) => sum + choose(row.filter(point => other.includes(point)).length, 2), 0), 0);
      toggle.setAttribute('aria-pressed', String(extra));
      toggle.textContent = extra ? 'Remove extra incidence' : 'Add extra incidence';
      metrics('fano-result', [['Common points of selected lines', points.map(label).join(', ')],
        ['Incidences', extra ? '22' : '21'], ['Four-cycles in graph', witnessCount]]);
      show('fano-message', points.length >= 2
        ? 'The two selected line vertices and their two common point vertices give a four-cycle.'
        : 'These two lines have one common point, so they give no four-cycle.');
    }
    for (const select of [first, second]) {
      select.replaceChildren(...lines.map((line, i) => element('option', 'L' + (i + 1) + ' · ' + line.map(label).join(', '))));
      select.addEventListener('change', () => render(select));
    }
    first.selectedIndex = 0;
    second.selectedIndex = 1;
    toggle.addEventListener('click', () => {
      extra = !extra;
      if (extra) { first.selectedIndex = 0; second.selectedIndex = 1; }
      render();
    });
    render();
  }

  mountStudyReader({
    codes: ['After conditioning on the sent codeword and the noise in the random codebook proof, which object is still uniform?',
      ['The received word', 'The competing codeword', 'The noise vector'], 1,
      'The received word and noise are already fixed. A competing message has an independently sampled uniform image.'],
    liar: ['Paul has five labels, five questions, and one lie. The initial weight is below one. What else does he need?',
      ['One question with both successor weights at most one', 'A question whose larger successor is above one', 'Only a smaller starting weight'],
      0, 'Carole chooses the branch. Both must fit their available leaves, which no integer first split achieves here.'],
    tenure: ['When Carole promotes a part with weight 1/2, what is the promoted weight?',
      ['1/4', '1/2', '1'], 2, 'Moving a chip one level closer to tenure doubles its dyadic weight.'],
    balancing: ['Pusher makes a move with current potential 2.4 and a forecast gap of 0.2. What is the smaller forecast?',
      ['2.2', '2.3', '2.4'], 1, 'The forecasts average to 2.4, and each is half the gap from the average.'],
    nonadaptive: ['Which step uses the information restriction in the online model?',
      ['Fixing a color before seeing future columns', 'Counting the size of every set', 'Using a bipartite graph'], 0,
      'The color must be chosen immediately with the current and earlier columns available. Offline coloring sees all columns.'],
    'half-liar': ['Why does the one-lie upper bound count No symbols along the truthful path?',
      ['No answers cannot be changed', 'The prefix before the first lie follows the truthful path', 'Every transcript has exactly half No answers'], 1,
      'The only lie must occur at an eligible No node reached by honest play up to that round. Later queries may change.'],
    entropy: ['Every coordinate occurs in three projections. Which multiplicity enters Shearer’s inequality?',
      ['One', 'Two', 'Three'], 2, 'Every term of the full chain expansion is counted at least three times.'],
    practice: ['In Exercise 15.8.2, why can Carole’s next gain never exceed Paul’s preceding decrease?',
      ['Paul chose a vertex of maximum current score', 'Carole always plays randomly', 'All target sets have equal size'], 0,
      'Paul removed all targets touching his chosen vertex. The scores of the other unused vertices can only decrease before Carole moves.'],
    extremal: ['What is the graph consequence of two vertices on one side sharing two neighbors?',
      ['An extra point only', 'A triangle', 'A four-cycle'], 2,
      'The two original vertices and the two common neighbors alternate around a four-cycle.']
  });
})();
