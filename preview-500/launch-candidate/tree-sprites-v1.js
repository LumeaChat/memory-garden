// Version 1 is immutable. New artwork orders need a new version for saved rounds.
window.TreeSprites = (() => {
  const sets = {
    memory: [
      '06-bluebird', '26-red-mushrooms', '40-hourglass', '41-fox', '17-acorns',
      '12-orchid', '32-diamond', '05-treehouse', '23-clover', '37-leaf-key',
      '45-owl', '25-purple-mushrooms', '36-coin-stack', '07-robin', '18-maple-leaves',
      '03-cherry-tree', '31-ruby', '44-hedgehog', '15-bluebells', '39-tree-potion',
      '48-butterfly', '27-golden-mushrooms', '34-closed-chest', '46-squirrel', '19-monstera',
      '10-hibiscus', '28-blue-crystals', '01-tree-emblem', '22-ginkgo', '47-badger',
    ],
    treasures: [
      '03-purple-crown', '21-books', '32-fox', '05-purple-crystal', '14-armillary',
      '09-leaf-key', '38-purple-mushrooms', '26-bluebird', '22-scroll', '40-waterfall',
      '04-blue-tiara', '13-hourglass', '30-squirrel', '07-amber-crystal', '15-purple-potion',
      '01-closed-chest', '29-dragonfly', '25-owl', '34-hibiscus', '36-acorns',
      '11-tree-heart', '23-feather', '27-hummingbird', '06-green-crystal', '24-tree-globe',
      '02-open-chest', '37-pinecone', '31-rabbit', '39-fairy-door', '20-tree-candle',
    ],
  };
  function get(game, version, level, value) {
    if (version !== 1) return null;
    // Replace one slot every two levels. The fourth set uses the original art.
    const steps = Math.floor((level - 1) / 2);
    const set = Math.floor((steps + 9 - value) / 10) % 4;
    if (!set) return null;
    const file = sets[game][(set - 1) * 10 + value];
    const label = file.slice(3).replaceAll('-', ' ');
    return {
      src: 'assets/tree-sprites/v1/' + game + '/' + file + '.png',
      name: label[0].toUpperCase() + label.slice(1)
    };
  }
  return {get};
})();
