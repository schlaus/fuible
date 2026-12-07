// Colour names and their reference colours, kept as plain data.
//
// PALETTE maps a shade level to a list of names. Level 1 is the eleven basic
// colour names. Levels 2 and 3 keep every name of the level below and add
// finer shades. The shade list and its values are a provisional draft: edit
// BASIC, LEVEL_2 and LEVEL_3 below to change them.
//
// "Silver" is deliberately left out: as a flat camera colour it cannot be
// distinguished from Light grey.
//
// Each name has one or more reference points (sRGB, 0 to 255). A colour is
// given the name of its nearest reference point, measured in OKLab. The values
// come from widely used colour sets (CSS named colours, Material Design,
// common chart and office palettes) so that the space between them is split
// the way people tend to name colours. The Material "100" values give the
// pale tints of Yellow, Green and Purple a reference of their own; without
// them a pale green or lilac that is clearly not neutral drifts to light blue.

const ref = (r, g, b, source) => ({ r, g, b, source });

const BASIC = [
    {
      name: 'White',
      refs: [
        ref(255, 255, 255, 'CSS white'),
        ref(245, 245, 245, 'CSS whitesmoke'),
        ref(255, 250, 250, 'CSS snow'),
        ref(255, 255, 240, 'CSS ivory'),
      ],
    },
    {
      name: 'Black',
      refs: [
        ref(0, 0, 0, 'CSS black'),
        ref(33, 33, 33, 'Material grey 900 (text black)'),
      ],
    },
    {
      name: 'Grey',
      refs: [
        ref(128, 128, 128, 'CSS grey'),
        ref(105, 105, 105, 'CSS dimgrey'),
        ref(169, 169, 169, 'CSS darkgrey'),
        ref(192, 192, 192, 'CSS silver'),
        ref(211, 211, 211, 'CSS lightgrey'),
      ],
    },
    {
      name: 'Yellow',
      refs: [
        ref(255, 255, 0, 'CSS yellow'),
        ref(255, 215, 0, 'CSS gold'),
        ref(255, 235, 59, 'Material yellow 500'),
        ref(255, 249, 196, 'Material yellow 100'),
      ],
    },
    {
      name: 'Red',
      refs: [
        ref(255, 0, 0, 'CSS red'),
        ref(220, 20, 60, 'CSS crimson'),
        ref(178, 34, 34, 'CSS firebrick'),
        ref(128, 0, 0, 'CSS maroon'),
        ref(244, 67, 54, 'Material red 500'),
      ],
    },
    {
      name: 'Blue',
      refs: [
        ref(0, 0, 255, 'CSS blue'),
        ref(0, 0, 205, 'CSS mediumblue'),
        ref(0, 0, 139, 'CSS darkblue'),
        ref(25, 25, 112, 'CSS midnightblue'),
        ref(65, 105, 225, 'CSS royalblue'),
        ref(30, 144, 255, 'CSS dodgerblue'),
        ref(100, 149, 237, 'CSS cornflowerblue'),
        ref(0, 191, 255, 'CSS deepskyblue'),
        ref(135, 206, 250, 'CSS lightskyblue'),
        ref(173, 216, 230, 'CSS lightblue'),
        ref(79, 129, 189, 'Office 2007 accent blue'),
        ref(31, 119, 180, 'Matplotlib tab:blue'),
      ],
    },
    {
      name: 'Green',
      refs: [
        ref(0, 128, 0, 'CSS green'),
        ref(0, 100, 0, 'CSS darkgreen'),
        ref(34, 139, 34, 'CSS forestgreen'),
        ref(50, 205, 50, 'CSS limegreen'),
        ref(0, 255, 0, 'CSS lime'),
        ref(46, 139, 87, 'CSS seagreen'),
        ref(44, 160, 44, 'Matplotlib tab:green'),
        ref(76, 175, 80, 'Material green 500'),
        ref(200, 230, 201, 'Material green 100'),
      ],
    },
    {
      name: 'Brown',
      refs: [
        ref(139, 69, 19, 'CSS saddlebrown'),
        ref(160, 82, 45, 'CSS sienna'),
        ref(150, 75, 0, 'Wikipedia brown'),
        ref(101, 67, 33, 'Wikipedia dark brown'),
        ref(121, 85, 72, 'Material brown 500'),
      ],
    },
    {
      name: 'Pink',
      refs: [
        ref(255, 192, 203, 'CSS pink'),
        ref(255, 182, 193, 'CSS lightpink'),
        ref(255, 105, 180, 'CSS hotpink'),
        ref(219, 112, 147, 'CSS palevioletred'),
      ],
    },
    {
      name: 'Orange',
      refs: [
        ref(255, 165, 0, 'CSS orange'),
        ref(255, 127, 0, 'Colour-wheel orange'),
        ref(255, 152, 0, 'Material orange 500'),
      ],
    },
    {
      name: 'Purple',
      refs: [
        ref(128, 0, 128, 'CSS purple'),
        ref(102, 51, 153, 'CSS rebeccapurple'),
        ref(148, 0, 211, 'CSS darkviolet'),
        ref(153, 50, 204, 'CSS darkorchid'),
        ref(75, 0, 130, 'CSS indigo'),
        ref(147, 112, 219, 'CSS mediumpurple'),
        ref(209, 196, 233, 'Material deep purple 100'),
      ],
    },
];

const shade = (name, ...refs) => ({ name, refs });

const LEVEL_2 = [
  shade('Navy',
    ref(0, 0, 128, 'CSS navy'),
    ref(0, 0, 139, 'CSS darkblue'),
    ref(25, 25, 112, 'CSS midnightblue')),
  shade('Sky blue',
    ref(135, 206, 235, 'CSS skyblue'),
    ref(135, 206, 250, 'CSS lightskyblue')),
  shade('Teal', ref(0, 128, 128, 'CSS teal')),
  shade('Turquoise', ref(64, 224, 208, 'CSS turquoise')),
  shade('Lime', ref(191, 255, 0, 'Wikipedia lime (colour wheel)')),
  shade('Olive', ref(128, 128, 0, 'CSS olive')),
  shade('Dark green', ref(0, 100, 0, 'CSS darkgreen')),
  shade('Maroon', ref(128, 0, 0, 'CSS maroon')),
  shade('Crimson', ref(220, 20, 60, 'CSS crimson')),
  shade('Salmon', ref(250, 128, 114, 'CSS salmon')),
  shade('Coral', ref(255, 127, 80, 'CSS coral')),
  shade('Magenta', ref(255, 0, 255, 'CSS magenta')),
  shade('Lavender', ref(181, 126, 220, 'Wikipedia lavender (floral)')),
  shade('Violet', ref(143, 0, 255, 'Wikipedia electric violet')),
  shade('Beige', ref(245, 245, 220, 'CSS beige')),
  shade('Tan', ref(210, 180, 140, 'CSS tan')),
  shade('Gold', ref(255, 215, 0, 'CSS gold')),
  shade('Light grey', ref(211, 211, 211, 'CSS lightgrey')),
  shade('Dark grey', ref(97, 97, 97, 'Material grey 700')),
];

const LEVEL_3 = [
  shade('Ivory', ref(255, 255, 240, 'CSS ivory')),
  shade('Mint', ref(152, 255, 152, 'Wikipedia mint green')),
  shade('Khaki', ref(189, 183, 107, 'CSS darkkhaki')),
  shade('Mustard', ref(255, 219, 88, 'Wikipedia mustard')),
  shade('Amber', ref(255, 191, 0, 'Wikipedia amber')),
  shade('Peach', ref(255, 229, 180, 'Wikipedia peach')),
  shade('Rust', ref(183, 65, 14, 'Wikipedia rust')),
  shade('Chocolate', ref(123, 63, 0, 'Wikipedia chocolate (traditional)')),
  shade('Burgundy', ref(128, 0, 32, 'Wikipedia burgundy')),
  shade('Plum', ref(142, 69, 133, 'Wikipedia plum')),
  shade('Lilac', ref(200, 162, 200, 'Wikipedia lilac')),
  shade('Indigo', ref(75, 0, 130, 'CSS indigo')),
  shade('Royal blue', ref(65, 105, 225, 'CSS royalblue')),
  shade('Cyan', ref(0, 255, 255, 'CSS cyan')),
  shade('Emerald', ref(80, 200, 120, 'Wikipedia emerald')),
  shade('Forest green', ref(34, 139, 34, 'CSS forestgreen')),
  shade('Charcoal', ref(54, 69, 79, 'Wikipedia charcoal')),
];

// Add shades to a level. A reference value that a new shade uses is taken away
// from the earlier name that had it, so the shade wins from its level upwards.
function addShades(lower, added) {
  const key = ({ r, g, b }) => `${r},${g},${b}`;
  const claimed = new Set(added.flatMap((entry) => entry.refs.map(key)));
  const kept = lower.map(({ name, refs }) => ({
    name,
    refs: refs.filter((point) => !claimed.has(key(point))),
  }));
  return [...kept, ...added];
}

const WITH_LEVEL_2 = addShades(BASIC, LEVEL_2);

export const PALETTE = {
  1: BASIC,
  2: WITH_LEVEL_2,
  3: addShades(WITH_LEVEL_2, LEVEL_3),
};
