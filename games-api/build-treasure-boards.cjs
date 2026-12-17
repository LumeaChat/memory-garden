/* Capture the candidate's exact level 1–500 puzzles for Python validation. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

if (process.argv.includes('--cards')) {
  const filename = path.join(__dirname, '../preview-500/launch-candidate/art-v1.js');
  const context = {window:{}, MysticLaunch:{milestones:[25,75,150,250,375,500]}};
  vm.runInNewContext(fs.readFileSync(filename,'utf8'), context);
  const art = context.window.MysticArt;
  const orders = Object.fromEntries(Object.keys(art.sets).map(world => [world, Object.fromEntries(
    ['memory','treasures'].map(game => [game, art.cardOrder(game,world)]))]));
  process.stdout.write(JSON.stringify(orders,null,2) + '\n');
  process.exit(0);
}

const source = fs.readFileSync(path.join(__dirname, '../preview-500/launch-candidate/treasures.html'), 'utf8');
const generator = source.slice(source.indexOf('let puzzleSeed = 1;'), source.indexOf('function start(){'))
  .replace(/^let moveLimit=0;.*$/m, '');
const mode = process.argv.find(arg => arg.startsWith('--mode='))?.slice(7);
const requestedLevel = process.argv.find(arg => arg.startsWith('--level='))?.slice(8);
const level = requestedLevel === undefined ? undefined : Number(requestedLevel);
if (mode !== undefined && !['easy','medium','hard'].includes(mode)) throw Error('Invalid difficulty');
if (level !== undefined && (!Number.isInteger(level) || level < 1 || level > 500)) throw Error('Invalid level');
const context = vm.createContext({mode, level});
const boards = vm.runInContext(`
  const names = Array(10).fill('');
  const clone = value => JSON.parse(JSON.stringify(value));
  ${generator}
  Object.fromEntries(Object.entries(settings).filter(([id]) => !mode || id === mode).map(([mode, config]) => [mode,
    (level ? [level] : Array.from({length: 500}, (_, index) => index + 1)).map(level => {
      puzzleSeed = Math.imul(level, 2654435761) ^ ({easy:17, medium:23, hard:47})[mode];
      const total = Math.min(30, config.base + Math.floor((level - 1) / 2));
      const {shelves, solution} = generatePuzzle(total, config);
      const moveLimit = solution.length + Math.ceil(solution.length * config.extra);
      return {total, moveLimit, shelves${process.argv.includes('--solutions') ? ', solution' : ''}};
    })
  ]))
`, context);
process.stdout.write(JSON.stringify(boards) + '\n');
