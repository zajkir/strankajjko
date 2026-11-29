const stone = '#c7b494';
const oak = '#b18a61';
const walnut = '#6c4835';
const brass = '#ad8a52';
const steel = '#a5a8a7';
const black = '#3b3937';
const ivory = '#e4dcd0';
const olive = '#737b60';
const taupe = '#a59787';
const wine = '#663b3e';
const navy = '#354c5f';

const option = (id, label, swatch) => ({ id, label, swatch });
const field = (key, label, options) => ({ key, label, options });
const group = (id, label, fields) => ({ id, label, fields });
const wood = [
  option('oak', 'Svetlý dub', oak),
  option('walnut', 'Orech', walnut),
];
const tap = [
  option('brass', 'Brúsená mosadz', brass),
  option('chrome', 'Chróm', steel),
  option('black', 'Matná čierna', black),
];
const fabrics = [
  option('ivory', 'Slonovinová', ivory),
  option('taupe', 'Sivobéžová', taupe),
  option('olive', 'Olivová', olive),
];
const tableStone = [
  option('limestone', 'Vápenec', stone),
  option('burgundy', 'Bordový mramor', wine),
  option('navy', 'Modrosivý mramor', navy),
];

export const detailGroups = [
  group('kitchen', 'Kuchyňa a jedáleň', [
    field('kitchenFronts', 'Dvierka kuchynskej linky', [
      ...wood, option('ivory', 'Krémový lak', ivory), option('sage', 'Šalviový lak', olive),
    ]),
    field('kitchenWorktop', 'Pracovná doska', [
      option('limestone', 'Béžový vápenec', stone), option('quartz', 'Svetlý kvarcit', '#e1ded1'),
      option('graphite', 'Grafitový kameň', '#565751'), option('walnut', 'Orech', walnut),
    ]),
    field('kitchenBacksplash', 'Zástena za linkou', [
      option('matching', 'Ako pracovná doska', 'linear-gradient(135deg, #e1d3bb, #91816c)'),
      option('ivory-tile', 'Krémová keramika', ivory),
      option('sage-tile', 'Šalviová keramika', olive), option('charcoal-tile', 'Grafitová keramika', black),
    ]),
    field('kitchenHandles', 'Úchytky', [
      option('brass', 'Brúsená mosadz', brass), option('nickel', 'Brúsený nikel', steel),
      option('black', 'Matná čierna', black),
    ]),
    field('kitchenFaucet', 'Drezová batéria', [
      option('brass', 'Brúsená mosadz', brass), option('nickel', 'Brúsený nikel', steel),
      option('black', 'Matná čierna', black),
    ]),
    field('kitchenSink', 'Materiál drezu', [
      option('steel', 'Brúsený nerez', steel), option('graphite', 'Grafitový kompozit', '#424440'),
      option('sand', 'Pieskový kompozit', stone),
    ]),
    field('kitchenAppliances', 'Povrch spotrebičov', [
      option('black', 'Čierne sklo', black), option('steel', 'Brúsený nerez', steel),
      option('ivory', 'Krémový smalt', ivory),
    ]),
    field('diningTop', 'Doska jedálenského stola', [...wood, ...tableStone]),
  ]),
  group('living', 'Obývačka', [
    field('sofaUpholstery', 'Poťah sedačky', [
      option('ivory', 'Slonovinový ľan', ivory), option('taupe', 'Sivobéžový ľan', taupe),
      option('olive', 'Olivový ľan', olive), option('charcoal', 'Antracitový ľan', black),
    ]),
    field('tvWall', 'Povrch TV steny', [
      ...wood, option('smoked', 'Dymový dub', '#8c6d52'), option('olive', 'Olivový lak', olive),
    ]),
    field('coffeeTop', 'Doska konferenčného stolíka', [...tableStone, ...wood]),
  ]),
  group('bedroom', 'Spálňa a šatník', [
    field('bedHeadboard', 'Povrch čela postele', [
      option('natural-oak', 'Prírodný dub', oak), option('ivory-linen', 'Svetlý ľan', ivory),
      option('tobacco', 'Tabakové čalúnenie', '#9a6e53'),
    ]),
    field('bedBedding', 'Posteľná bielizeň', fabrics),
  ]),
  group('bathroom', 'Kúpeľňa', [
    field('bathVanity', 'Skrinka pod umývadlom', [...wood, option('stone', 'Pieskový kameň', stone)]),
    field('bathMarble', 'Kamenná doska pod umývadlom', [
      option('sand', 'Pieskový kameň', stone), option('wine', 'Bordový mramor', wine),
      option('navy', 'Tmavomodrý kameň', navy),
    ]),
    field('bathFaucet', 'Batérie a kovanie', tap),
  ]),
  group('wc', 'Samostatné WC', [
    field('wcVanity', 'Skrinka pod umývadlom', [...wood, option('stone', 'Pieskový kameň', stone)]),
    field('wcMetal', 'Batéria a kovanie', tap),
  ]),
  group('hall', 'Vstupná hala', [
    field('hallCasework', 'Úložná zostava', [...wood, option('sand', 'Pieskový lak', stone)]),
    field('hallBench', 'Čalúnenie lavice', fabrics),
  ]),
  group('balcony', 'Balkón', [
    field('balconyDeck', 'Podlaha balkóna', [
      option('stone', 'Svetlý kameň', '#c9bfae'), option('teak', 'Teak', '#ae8260'), option('slate', 'Bridlica', '#777c7d'),
    ]),
    field('balconyRail', 'Rám zábradlia', [
      option('graphite', 'Grafit', '#393c36'), option('bronze', 'Bronz', '#71604b'), option('black', 'Čierna', '#282c2c'),
    ]),
  ]),
  group('surfaces', 'Steny a rámy', [
    field('wallPlaster', 'Omietka interiéru', [
      option('ivory', 'Slonovinová', '#efebe1'), option('greige', 'Sivobéžová', '#d5caba'), option('warm', 'Teplá piesková', '#e4d3bf'),
    ]),
    field('architecturalTrim', 'Okenné a dverné rámy', [
      option('ivory', 'Slonovinová', '#eae1ce'), option('taupe', 'Tlmená sivobéžová', '#a59480'), option('charcoal', 'Antracitová', '#484540'),
    ]),
  ]),
];

export function normalizeDetails(values) {
  const valid = {};
  for (const group of detailGroups) {
    for (const { key, options } of group.fields) {
      const id = values?.[key];
      if (options.some(option => option.id === id)) valid[key] = id;
    }
  }
  return valid;
}
