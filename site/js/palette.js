// Colour names and their reference colours, kept as plain data.
//
// PALETTE maps a shade level to a list of names. Level 1 is the eleven basic
// colour names. Higher levels (more shades) can be added later as new keys
// without changing how naming.js is called.
//
// Each name has one or more reference points (sRGB, 0 to 255). A colour is
// given the name of its nearest reference point, measured in OKLab. The values
// come from widely used colour sets (CSS named colours, Material Design,
// common chart and office palettes) so that the space between them is split
// the way people tend to name colours.

const ref = (r, g, b, source) => ({ r, g, b, source });

export const PALETTE = {
  1: [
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
      ],
    },
  ],
};
