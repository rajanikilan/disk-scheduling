const requestCountInput = document.getElementById('requestCount');
const requestSequenceInput = document.getElementById('requestSequence');
const initialHeadInput = document.getElementById('initialHead');
const directionInput = document.getElementById('direction');
const diskSizeInput = document.getElementById('diskSize');
const resultsContainer = document.getElementById('results');
const track = document.getElementById('track');
const head = document.getElementById('head');
const maxLabel = document.getElementById('maxLabel');
const buttons = document.querySelectorAll('button[data-algo]');
const runAllButton = document.getElementById('runAll');

let animationInProgress = false;
const animationDelay = 350;

function parseInput() {
  const count = Number(requestCountInput.value);
  const rawSequence = requestSequenceInput.value.trim();
  const requests = rawSequence
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((n) => !Number.isNaN(n));
  const headPos = Number(initialHeadInput.value);
  const direction = directionInput.value;
  const diskSize = Number(diskSizeInput.value);

  return { count, requests, headPos, direction, diskSize };
}

function validateInput({ count, requests, headPos, diskSize }) {
  if (!requests.length || requests.length !== count) {
    return 'Request sequence must contain exactly the number of requests.';
  }
  if (headPos < 0 || headPos >= diskSize) {
    return 'Initial head position must be within disk bounds.';
  }
  if (diskSize <= 0) {
    return 'Disk size must be a positive integer.';
  }
  if (requests.some((req) => req < 0 || req >= diskSize)) {
    return 'All requests must be within disk bounds.';
  }
  return '';
}

function moveDistance(a, b) {
  return Math.abs(a - b);
}

function fcfs(requests, headPos) {
  const order = [headPos, ...requests];
  const movement = requests.reduce((sum, request, idx) => {
    const source = idx === 0 ? headPos : requests[idx - 1];
    return sum + moveDistance(source, request);
  }, 0);
  return { order, movement };
}

function sstf(requests, headPos) {
  const pending = [...requests];
  const order = [headPos];
  let current = headPos;
  let movement = 0;

  while (pending.length > 0) {
    let closestIndex = 0;
    let closestDistance = Math.abs(pending[0] - current);
    for (let i = 1; i < pending.length; i += 1) {
      const distance = Math.abs(pending[i] - current);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = i;
      }
    }
    const next = pending.splice(closestIndex, 1)[0];
    movement += closestDistance;
    current = next;
    order.push(next);
  }
  return { order, movement };
}

function scan(requests, headPos, diskSize, direction) {
  const sorted = [...requests].sort((a, b) => a - b);
  const order = [headPos];
  let movement = 0;
  let current = headPos;

  const left = sorted.filter((r) => r < headPos).reverse();
  const right = sorted.filter((r) => r >= headPos);

  if (direction === 'left') {
    const visit = [...left, 0, ...right];
    visit.forEach((next) => {
      movement += moveDistance(current, next);
      current = next;
      order.push(next);
    });
  } else {
    const visit = [...right, diskSize - 1, ...left];
    visit.forEach((next) => {
      movement += moveDistance(current, next);
      current = next;
      order.push(next);
    });
  }

  return { order, movement };
}

function cscan(requests, headPos, diskSize, direction) {
  const sorted = [...requests].sort((a, b) => a - b);
  const order = [headPos];
  let movement = 0;
  let current = headPos;

  const left = sorted.filter((r) => r < headPos);
  const right = sorted.filter((r) => r >= headPos);

  if (direction === 'left') {
    const visit = [...left.reverse(), 0, diskSize - 1, ...right.reverse()];
    visit.forEach((next) => {
      movement += moveDistance(current, next);
      current = next;
      order.push(next);
    });
  } else {
    const visit = [...right, diskSize - 1, 0, ...left];
    visit.forEach((next) => {
      movement += moveDistance(current, next);
      current = next;
      order.push(next);
    });
  }

  return { order, movement };
}

function look(requests, headPos, direction) {
  const sorted = [...requests].sort((a, b) => a - b);
  const order = [headPos];
  let movement = 0;
  let current = headPos;

  const left = sorted.filter((r) => r < headPos).reverse();
  const right = sorted.filter((r) => r >= headPos);

  const visit = direction === 'left' ? [...left, ...right] : [...right, ...left];
  visit.forEach((next) => {
    movement += moveDistance(current, next);
    current = next;
    order.push(next);
  });

  return { order, movement };
}

function clook(requests, headPos, direction) {
  const sorted = [...requests].sort((a, b) => a - b);
  const order = [headPos];
  let movement = 0;
  let current = headPos;

  const left = sorted.filter((r) => r < headPos);
  const right = sorted.filter((r) => r >= headPos);

  if (direction === 'left') {
    const visit = [...left.reverse(), ...right.reverse()];
    visit.forEach((next) => {
      movement += moveDistance(current, next);
      current = next;
      order.push(next);
    });
  } else {
    const visit = [...right, ...left];
    visit.forEach((next) => {
      movement += moveDistance(current, next);
      current = next;
      order.push(next);
    });
  }

  return { order, movement };
}

function createCard(title, order, movement) {
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <h3>${title}</h3>
    <p><strong>Total head movement:</strong> ${movement}</p>
    <p class="sequence"><strong>Service order:</strong> ${order.join(' → ')}</p>
  `;
  return card;
}

function renderResults(results) {
  resultsContainer.innerHTML = '';
  results.forEach((result) => {
    const card = createCard(result.name, result.order, result.movement);
    resultsContainer.appendChild(card);
  });
}

function mapHeadToTrack(position, diskSize) {
  const trackRect = track.getBoundingClientRect();
  const leftEdge = 0;
  const rightEdge = trackRect.width;
  return leftEdge + (position / (diskSize - 1)) * rightEdge;
}

function animateOrder(order, diskSize) {
  return new Promise((resolve) => {
    const steps = order.slice();
    let index = 0;

    function animateStep() {
      if (index >= steps.length) {
        animationInProgress = false;
        return resolve();
      }
      const position = steps[index];
      head.style.left = `${mapHeadToTrack(position, diskSize)}px`;
      head.title = `Head position: ${position}`;
      index += 1;
      setTimeout(animateStep, animationDelay);
    }

    animateStep();
  });
}

async function runAlgorithm(name, algorithm) {
  if (animationInProgress) return;

  const input = parseInput();
  const error = validateInput(input);
  if (error) {
    alert(error);
    return;
  }

  animationInProgress = true;
  maxLabel.textContent = String(input.diskSize - 1);
  const result = algorithm(input.requests, input.headPos, input.diskSize, input.direction);
  renderResults([{ name, order: result.order, movement: result.movement }]);
  await animateOrder(result.order, input.diskSize);
}

async function runAllAlgorithms() {
  if (animationInProgress) return;

  const input = parseInput();
  const error = validateInput(input);
  if (error) {
    alert(error);
    return;
  }

  animationInProgress = true;
  maxLabel.textContent = String(input.diskSize - 1);

  const algorithms = [
    { name: 'FCFS', fn: fcfs },
    { name: 'SSTF', fn: sstf },
    { name: 'SCAN', fn: scan },
    { name: 'C-SCAN', fn: cscan },
    { name: 'LOOK', fn: look },
    { name: 'C-LOOK', fn: clook },
  ];

  const results = algorithms.map((algo) => ({
    name: algo.name,
    ...algo.fn(input.requests, input.headPos, input.diskSize, input.direction),
  }));

  renderResults(results);
  for (const item of results) {
    await animateOrder(item.order, input.diskSize);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  animationInProgress = false;
}

function setupInitialHeadPosition() {
  const input = parseInput();
  maxLabel.textContent = String(input.diskSize - 1);
  head.style.left = `${mapHeadToTrack(input.headPos, input.diskSize)}px`;
}

window.addEventListener('load', () => {
  setupInitialHeadPosition();
});

requestCountInput.addEventListener('change', () => {
  const input = parseInput();
  if (input.requests.length !== input.count) {
    requestSequenceInput.value = requestSequenceInput.value.split(',').slice(0, input.count).join(',');
  }
});

[requestSequenceInput, initialHeadInput, diskSizeInput].forEach((field) => {
  field.addEventListener('input', setupInitialHeadPosition);
});
directionInput.addEventListener('change', setupInitialHeadPosition);

buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const name = button.dataset.algo;
    const algorithmMap = {
      FCFS: fcfs,
      SSTF: sstf,
      SCAN: scan,
      'C-SCAN': cscan,
      LOOK: look,
      'C-LOOK': clook,
    };
    runAlgorithm(name, algorithmMap[name]);
  });
});

runAllButton.addEventListener('click', runAllAlgorithms);
