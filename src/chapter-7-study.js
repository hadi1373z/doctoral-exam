function mountChapter7Labs({byId, range, pretty, showMetrics}) {
  function updateCliques(jump = false) {
    const n = range('clique-n');
    const input = byId('clique-j');
    input.max = Math.min(n, 60);
    const expectedLogs = [0];
    for (let j = 0; j < Number(input.max); j++) {
      expectedLogs.push(expectedLogs[j] + Math.log2(n - j) - Math.log2(j + 1) - j);
    }
    const threshold = expectedLogs.findIndex(value => value < 0);
    if (jump) input.value = threshold;
    const j = range('clique-j');
    const log = expectedLogs[j];
    const expected = 2 ** log;
    byId('clique-j-value').value = j;
    showMetrics('clique-result', [
      ['Expected number f(j)', expected > 1e5 ? expected.toExponential(3) : pretty(expected)],
      ['log₂ f(j)', pretty(log)],
      ['First crossing k₀', String(threshold)],
      ['Upper bound on chance', expected >= 1 ? '1 (trivial)' : pretty(expected)]
    ]);
  }
  byId('clique-n').addEventListener('change', () => updateCliques());
  byId('clique-j').addEventListener('input', () => updateCliques());
  byId('clique-crossing').addEventListener('click', () => updateCliques(true));
  updateCliques();

  let gateOpen = false;
  function updateGate() {
    const p = range('gate-p') / 100;
    const r = range('gate-r');
    const rootMean = p * r / 2;
    const childMean = gateOpen ? r / 2 : 0;
    const cost = p * (1 - p) * r * r;
    byId('gate-p-value').value = p.toFixed(2);
    byId('gate-r-value').value = r;
    byId('gate-zero').setAttribute('aria-pressed', String(!gateOpen));
    byId('gate-one').setAttribute('aria-pressed', String(gateOpen));
    byId('gate-branch').textContent = gateOpen
      ? 'The gate is open. The forecast becomes ' + pretty(childMean) + ', and all ' + r + ' remaining bits must be queried.'
      : 'The gate is closed. Y is zero, so the query process stops after one reveal.';
    showMetrics('gate-result', [
      ['Forecast before gate', pretty(rootMean)],
      ['Forecast change', pretty(childMean - rootMean)],
      ['Expected query count', pretty(1 + p * r)],
      ['Variance cost on this path', pretty(cost + (gateOpen ? r / 4 : 0))],
      ['Largest path budget', pretty(cost + r / 4)]
    ]);
  }
  byId('gate-zero').addEventListener('click', () => { gateOpen = false; updateGate(); });
  byId('gate-one').addEventListener('click', () => { gateOpen = true; updateGate(); });
  ['gate-p', 'gate-r'].forEach(id => byId(id).addEventListener('input', updateGate));
  updateGate();

  const startingBins = [0, 0, 1, 1, 2, 4];
  const binNames = ['A', 'B', 'C', 'D', 'E', 'F'];
  let placement = [...startingBins];
  const ballPicker = byId('balls-select');
  const binButtons = binNames.map((name, destination) => {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('strong');
    const number = document.createElement('span');
    label.textContent = 'Bin ' + name;
    button.append(label, number);
    button.addEventListener('click', () => {
      const ball = Number(ballPicker.value);
      const origin = placement[ball];
      if (origin === destination) return;
      const oldCounts = counts();
      const emptyBefore = oldCounts.filter(n => n === 0).length;
      placement[ball] = destination;
      const emptyAfter = counts().filter(n => n === 0).length;
      updateBins('Moved ball ' + (ball + 1) + ' from ' + binNames[origin] + ' to ' + name + '. '
        + (oldCounts[origin] === 1 ? 'The source emptied. ' : 'The source stayed occupied. ')
        + (oldCounts[destination] === 0 ? 'The destination filled. ' : 'The destination was already occupied. ')
        + 'Empty bins: ' + emptyBefore + ' → ' + emptyAfter + '.');
    });
    return {button, number};
  });
  byId('bin-grid').append(...binButtons.map(item => item.button));
  function counts() {
    return binNames.map((_, bin) => placement.filter(current => current === bin).length);
  }
  function updateBins(message, selected = Number(ballPicker.value || 4)) {
    ballPicker.replaceChildren(...placement.map((bin, i) => {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = 'Ball ' + (i + 1) + ' (bin ' + binNames[bin] + ')';
      return option;
    }));
    ballPicker.value = selected;
    counts().forEach((count, i) => {
      const {button, number} = binButtons[i];
      button.dataset.empty = String(count === 0);
      button.setAttribute('aria-label', 'Move ball ' + (selected + 1) + ' to bin ' + binNames[i] + ', ' + count + ' balls there');
      number.textContent = count === 0 ? 'Empty' : count + (count === 1 ? ' ball' : ' balls');
    });
    byId('bins-explanation').textContent = message;
  }
  ballPicker.addEventListener('change', () => updateBins('Select a destination for ball ' + (Number(ballPicker.value) + 1) + '.'));
  byId('bins-reset').addEventListener('click', () => {
    placement = [...startingBins];
    updateBins('Starting placement restored. Two bins are empty.', 4);
  });
  updateBins('There are two empty bins to start.', 4);

  const cubeStrings = Array.from({length: 16}, (_, i) => i.toString(2).padStart(4, '0'));
  function updateHamming() {
    const radius = range('hamming-radius');
    const prefix = byId('hamming-event').value === 'prefix';
    let targetSize = 0;
    let neighborhoodSize = 0;
    byId('hamming-radius-value').value = radius;
    const cells = cubeStrings.map(bits => {
      const relevant = prefix ? bits.slice(0, 2) : bits;
      const ones = [...relevant].filter(bit => bit === '1').length;
      const distance = prefix ? ones : Math.abs(ones - 2);
      const cell = document.createElement('div');
      const pattern = document.createElement('strong');
      const status = document.createElement('small');
      const inTarget = distance === 0;
      const included = distance <= radius;
      targetSize += Number(inTarget);
      neighborhoodSize += Number(included);
      cell.dataset.membership = inTarget ? 'target' : included ? 'near' : 'outside';
      pattern.textContent = bits;
      status.textContent = inTarget ? 'In A' : distance + (distance === 1 ? ' flip' : ' flips');
      cell.append(pattern, status);
      return cell;
    });
    byId('cube-grid').replaceChildren(...cells);
    byId('hamming-result').textContent = 'A contains ' + targetSize + '/16 strings. The radius-' + radius
      + ' neighborhood contains ' + neighborhoodSize + '/16 strings, including A.';
  }
  byId('hamming-event').addEventListener('change', updateHamming);
  byId('hamming-radius').addEventListener('input', updateHamming);
  updateHamming();

  let bits = [1, 1, 0, 0, 0, 0, 0, 0];
  const bitButtons = bits.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => { bits[index] ^= 1; updateCertificate(); });
    return button;
  });
  byId('certificate-bits').append(...bitButtons);
  function updateCertificate(message) {
    const b = range('certificate-b');
    byId('certificate-u').max = b;
    const u = range('certificate-u');
    const count = bits.reduce((sum, bit) => sum + bit, 0);
    const mismatches = bits.slice(0, b).filter(bit => bit === 0).length;
    byId('certificate-b-value').value = b;
    byId('certificate-u-value').value = u;
    bitButtons.forEach((button, i) => {
      button.dataset.witness = String(i < b);
      button.textContent = bits[i];
      button.setAttribute('aria-pressed', String(bits[i] === 1));
      button.setAttribute('aria-label', 'Bit ' + (i + 1) + (i < b ? ', certificate position' : ''));
    });
    showMetrics('certificate-result', [
      ['Ones in z', String(count)],
      ['Mismatches on I', String(mismatches)],
      ['After copying I', String(count + mismatches)],
      ['Cost with equal weights', pretty(mismatches / Math.sqrt(b))]
    ]);
    byId('certificate-message').textContent = message || (count <= b - u
      ? 'z is a low point. There are at least ' + u + ' mismatches in I, giving cost at least ' + pretty(u / Math.sqrt(b)) + '.'
      : 'z has more than ' + (b - u) + ' ones, so it lies outside the low event.');
  }
  ['certificate-b', 'certificate-u'].forEach(id => byId(id).addEventListener('input', () => updateCertificate()));
  byId('certificate-tight').addEventListener('click', () => {
    const keep = range('certificate-b') - range('certificate-u');
    bits = bits.map((_, i) => Number(i < keep));
    updateCertificate();
  });
  byId('certificate-repair').addEventListener('click', () => {
    const b = range('certificate-b');
    const changes = bits.slice(0, b).filter(bit => bit === 0).length;
    bits = bits.map((bit, i) => i < b ? 1 : bit);
    updateCertificate('Copied the certificate using ' + changes + ' bit changes. All of the first ' + b + ' bits are now 1.');
  });
  updateCertificate();
}

const chapter7Questions = {
  exposure: ['Two of three coins have been revealed, one heads and one tails. What is the forecast for at least two heads?', ['0', '1/2', '1'], 1, 'The last toss decides the event, and it is a fair coin.'],
  azuma: ['Why can the earlier factors be pulled out of the conditional expectation in the Azuma proof?', ['They are determined by the revealed history.', 'All increments have to be independent.', 'Every earlier increment is zero.'], 0, 'At step i, the increments before i are measurable with respect to the history Fᵢ₋₁.'],
  chromatic: ['Two cliques meet in exactly one vertex. Does this give a conflict for Lemma 7.3.1?', ['Yes, since the sets intersect.', 'No, an edge conflict requires two common vertices.', 'Only when the two cliques have different sizes.'], 1, 'An edge is determined by two endpoints. The packing is edge-disjoint.'],
  settings: ['Which variance budget is used in the decision-tree argument?', ['Expected cost on a random path.', 'Cost of the shortest path.', 'An upper bound on the cost of every path.'], 2, 'The induction has to work after either answer, even on a rare branch.'],
  illustrations: ['A neighbor w has exactly one kept edge wu. What decides if w is matched by an isolated edge?', ['Whether u has another kept incident edge.', 'Whether a distant vertex has degree D.', 'Whether the edge wu was queried first.'], 0, 'Since w has no other kept edge, the isolation of wu depends on the other edges at u.'],
  talagrand: ['For a fixed signed vector α, can padding a mismatch mask with a 1 lower its cost?', ['Never.', 'Yes, in a coordinate with negative weight.', 'Only if the Euclidean norm changes.'], 1, 'A negative weight lowers the fixed cost. In the outer maximization we can take |α| of the same norm, which makes every padding cost nonnegative.'],
  certificates: ['To bound the upper tail at m+u using a median m, which outcomes provide certificates?', ['Those with X ≤ m.', 'Those with X ≥ m+u.', 'Only those with X = m.'], 1, 'Use the high threshold b=m+u. The low event X≤m has probability at least 1/2.'],
  'kim-vu': ['For triangles through x, what is the expected derivative after pinning one incident edge xu?', ['(n−2)p²', 'p³', 'n−2'], 0, 'There are n−2 possible third vertices and two independent edges still required per choice.'],
  practice: ['In Exercise 7.9.2, what is the useful block to expose?', ['A random edge.', 'One vertex at a time.', 'The sampled vertices in one fixed color class.'], 2, 'A whole color class is independent, so each reveal costs at most one even if the class is very large.'],
  bernstein: ['What makes the approximation bound valid uniformly in x?', ['The binomial has the same distribution for all x.', 'A common continuity scale and the bound x(1−x)≤1/4.', 'At every x the polynomial equals f(x) exactly.'], 1, 'Uniform continuity gives one δ for every pair of nearby inputs, and the variance bound uses the same n for every x.']
};
