const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// rows must be in their original order
export const pickQuestions = (rows, limit) => {
  const blocks = [];
  const open = {};

  for (const q of rows) {
    if (!q.passage_group) {
      blocks.push([q]);
      continue;
    }
    const key = `${q.year}-${q.passage_group}`;
    const block = open[key];
    const newPassage =
      block && q.passage && block[0].passage && q.passage !== block[0].passage;

    if (!block || newPassage) {
      open[key] = [q];
      blocks.push(open[key]);
    } else {
      block.push(q);
    }
  }

  let picked = [];
  const skipped = [];
  for (const block of shuffle(blocks)) {
    if (picked.length + block.length <= limit) picked = picked.concat(block);
    else skipped.push(block);
  }

  // Fill any remaining space
  for (const block of skipped) {
    picked = picked.concat(block.slice(0, limit - picked.length));
  }
  return picked;
};