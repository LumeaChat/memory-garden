/* Capture the candidate's exact free Tree of Life puzzles for Python validation. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../preview-500/launch-candidate/treasures.html'), 'utf8');
const generator = source.slice(source.indexOf('let puzzleSeed = 1;'), source.indexOf('function start(){'))
  .replace(/^let moveLimit=0;.*$/m, '');
const context = vm.createContext({});
const boards = vm.runInContext(`
  const names = Array(10).fill('');
  const clone = value => JSON.parse(JSON.stringify(value));
  ${generator}
  Object.fromEntries(Object.entries(settings).map(([mode, config]) => [mode,
    Array.from({length: 100}, (_, index) => {
      const level = index + 1;
      puzzleSeed = Math.imul(level, 2654435761) ^ ({easy:17, medium:23, hard:47})[mode];
      const total = Math.min(30, config.base + Math.floor(index / 2));
      const {shelves, solution} = generatePuzzle(total, config);
      const moveLimit = solution.length + Math.ceil(solution.length * config.extra);
      return {total, moveLimit, shelves${process.argv.includes('--solutions') ? ', solution' : ''}};
    })
  ]))
`, context);
process.stdout.write(JSON.stringify(boards) + '\n');
