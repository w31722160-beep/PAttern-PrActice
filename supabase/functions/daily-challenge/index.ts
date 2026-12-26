import { createClient, type User } from "https://esm.sh/@supabase/supabase-js@2";

type Tile = { shape: string; color: string; count?: number };
type Choice = Tile | string | number;
type Question = {
  id: string;
  category: string;
  type: "sequence" | "matrix" | "number" | "analogy" | "spatial";
  prompt: string;
  items?: Array<Tile | number | string>;
  choices: Choice[];
  answer: number;
  explanation: string;
  visual?: string;
};

const colors = {
  green: "#397554",
  orange: "#df905e",
  blue: "#61809b",
  purple: "#87739d"
};
const tile = (shape: string, color = colors.green, count = 1): Tile => ({ shape, color, count });

const legacyQuestionBank: Question[] = [
  {
    id: "seq-01", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the sequence?",
    items: [tile("circle", colors.green, 1), tile("circle", colors.green, 2), tile("circle", colors.green, 4), tile("circle", colors.green, 7)],
    choices: [tile("circle", colors.green, 11), tile("circle", colors.green, 10), tile("circle", colors.green, 12), tile("circle", colors.green, 9)],
    answer: 0, explanation: "The count increases by 1, then 2, then 3. Add 4 to 7 to get 11."
  },
  {
    id: "seq-02", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the sequence?",
    items: [tile("circle", colors.green), tile("square", colors.orange), tile("triangle", colors.green), tile("diamond", colors.orange)],
    choices: [tile("circle", colors.green), tile("circle", colors.orange), tile("square", colors.green), tile("triangle", colors.orange)],
    answer: 0, explanation: "The four shapes cycle back to a circle, while colors alternate green and orange. The next tile is a green circle."
  },
  {
    id: "seq-03", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the sequence?",
    items: [tile("circle", colors.purple, 1), tile("square", colors.purple, 3), tile("circle", colors.purple, 5), tile("square", colors.purple, 7)],
    choices: [tile("circle", colors.purple, 9), tile("square", colors.purple, 9), tile("circle", colors.purple, 8), tile("triangle", colors.purple, 9)],
    answer: 0, explanation: "The shape alternates, and the number of symbols increases by two. The next tile has nine circles."
  },
  {
    id: "seq-04", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the sequence?",
    items: [tile("circle", colors.green, 1), tile("circle", colors.orange, 2), tile("circle", colors.blue, 1), tile("circle", colors.green, 2)],
    choices: [tile("circle", colors.orange, 1), tile("circle", colors.orange, 2), tile("circle", colors.blue, 1), tile("circle", colors.green, 1)],
    answer: 0, explanation: "Colors cycle green, orange, blue; the count alternates between one and two. Next is one orange circle."
  },
  {
    id: "mat-01", category: "Visual matrix", type: "matrix",
    prompt: "Complete the 3 × 3 matrix. Each row shifts the shape cycle one place forward.",
    items: [
      tile("circle"), tile("square"), tile("triangle"),
      tile("square"), tile("triangle"), tile("diamond"),
      tile("triangle"), tile("diamond")
    ],
    choices: [tile("circle"), tile("square"), tile("diamond"), tile("triangle")],
    answer: 0, explanation: "Read each row as a shifting cycle: circle-square-triangle, square-triangle-diamond, triangle-diamond-circle."
  },
  {
    id: "mat-02", category: "Visual matrix", type: "matrix",
    prompt: "Choose the missing tile. Counts increase across each row.",
    items: [
      tile("circle", colors.blue, 1), tile("circle", colors.blue, 2), tile("circle", colors.blue, 3),
      tile("square", colors.blue, 1), tile("square", colors.blue, 2), tile("square", colors.blue, 3),
      tile("triangle", colors.blue, 1), tile("triangle", colors.blue, 2)
    ],
    choices: [tile("triangle", colors.blue, 3), tile("triangle", colors.blue, 2), tile("square", colors.blue, 3), tile("triangle", colors.orange, 3)],
    answer: 0, explanation: "Each row keeps its shape and adds one symbol from left to right. The last row needs three triangles."
  },
  {
    id: "mat-03", category: "Visual matrix", type: "matrix",
    prompt: "Which tile belongs in the empty cell?",
    items: [
      tile("circle", colors.green), tile("square", colors.orange), tile("triangle", colors.blue),
      tile("square", colors.green), tile("triangle", colors.orange), tile("diamond", colors.blue),
      tile("triangle", colors.green), tile("diamond", colors.orange)
    ],
    choices: [tile("circle", colors.blue), tile("circle", colors.orange), tile("square", colors.blue), tile("diamond", colors.green)],
    answer: 0, explanation: "Across each row, shapes advance through the cycle; down each column, color stays fixed. The last column is blue, and the missing shape is a circle."
  },
  {
    id: "mat-04", category: "Visual matrix", type: "matrix",
    prompt: "Find the missing tile. Both shape and color follow a row-to-row cycle.",
    items: [
      tile("circle", colors.green), tile("square", colors.orange), tile("triangle", colors.purple),
      tile("square", colors.orange), tile("triangle", colors.purple), tile("diamond", colors.green),
      tile("triangle", colors.purple), tile("diamond", colors.green)
    ],
    choices: [tile("circle", colors.orange), tile("circle", colors.green), tile("square", colors.orange), tile("circle", colors.purple)],
    answer: 0, explanation: "Each row shifts both cycles forward one place. The final row continues triangle-purple, diamond-green, circle-orange."
  },
  {
    id: "num-01", category: "Number pattern", type: "number",
    prompt: "What number comes next?",
    items: [1, 2, 4, 7],
    choices: [11, 10, 12, 9],
    answer: 0, explanation: "The differences are +1, +2, +3, so the next difference is +4. The answer is 11."
  },
  {
    id: "num-02", category: "Number pattern", type: "number",
    prompt: "What number completes the sequence?",
    items: [1, 1, 2, 3],
    choices: [4, 5, 6, 7],
    answer: 1, explanation: "Each number is the sum of the two before it: 1 + 1 = 2, 1 + 2 = 3, then 2 + 3 = 5."
  },
  {
    id: "num-03", category: "Number pattern", type: "number",
    prompt: "Find the next number.",
    items: [2, 6, 12, 20],
    choices: [28, 30, 32, 24],
    answer: 1, explanation: "The terms are 1×2, 2×3, 3×4, and 4×5. The next is 5×6 = 30."
  },
  {
    id: "num-04", category: "Number pattern", type: "number",
    prompt: "Which number comes next?",
    items: [96, 48, 24, 12],
    choices: [8, 6, 4, 3],
    answer: 1, explanation: "Each term is half the previous one, so 12 ÷ 2 = 6."
  },
  {
    id: "ana-01", category: "Analogy", type: "analogy",
    prompt: "Complete the relationship.",
    visual: "Hand : glove  ::  foot : ?",
    choices: ["sock", "shoe", "toe", "heel"],
    answer: 1, explanation: "A glove is worn on a hand; a shoe is worn on a foot."
  },
  {
    id: "ana-02", category: "Analogy", type: "analogy",
    prompt: "Choose the word that best completes the analogy.",
    visual: "Seed : plant  ::  egg : ?",
    choices: ["nest", "bird", "shell", "feather"],
    answer: 1, explanation: "A seed can develop into a plant; an egg can develop into a bird."
  },
  {
    id: "ana-03", category: "Analogy", type: "analogy",
    prompt: "Complete the measurement relationship.",
    visual: "Thermometer : temperature  ::  scale : ?",
    choices: ["height", "distance", "weight", "speed"],
    answer: 2, explanation: "A thermometer measures temperature; a scale measures weight."
  },
  {
    id: "ana-04", category: "Analogy", type: "analogy",
    prompt: "Choose the matching part-to-whole relationship.",
    visual: "Book : chapter  ::  song : ?",
    choices: ["note", "verse", "sound", "singer"],
    answer: 1, explanation: "A chapter is a section of a book; a verse is a section of a song."
  },
  {
    id: "spa-01", category: "Spatial reasoning", type: "spatial",
    prompt: "The arrow turns 90° clockwise each step. What comes next?",
    items: ["↑", "→", "↓", "←"],
    choices: ["↑", "→", "↙", "↓"],
    answer: 0, explanation: "A 90° clockwise turn moves up, right, down, left, then back up."
  },
  {
    id: "spa-02", category: "Spatial reasoning", type: "spatial",
    prompt: "The arrow rotates one quarter-turn clockwise each time. What is next?",
    items: ["↖", "↗", "↘", "↙"],
    choices: ["↖", "↘", "↙", "↗"],
    answer: 0, explanation: "The diagonal arrow rotates clockwise: upper-left, upper-right, lower-right, lower-left, then upper-left."
  },
  {
    id: "spa-03", category: "Spatial reasoning", type: "spatial",
    prompt: "The filled triangle rotates 90° clockwise each step. Which symbol is next?",
    items: ["▲", "▶", "▼", "◀"],
    choices: ["▲", "▶", "▼", "◀"],
    answer: 0, explanation: "The triangle rotates clockwise through up, right, down, left, then up again."
  },
  {
    id: "spa-04", category: "Spatial reasoning", type: "spatial",
    prompt: "A vertical mirror reflects the arrow. Which direction does its reflection point?",
    visual: "↗  reflected across a vertical line",
    choices: ["↖", "↘", "↙", "↗"],
    answer: 0, explanation: "A vertical reflection reverses left and right while preserving up and down, so ↗ becomes ↖."
  }
];

const questionBank: Question[] = [
  {
    id: "v2-sym-01", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the pattern?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 2), tile("triangle", colors.blue, 4), tile("diamond", colors.purple, 7)],
    choices: [tile("circle", colors.green, 11), tile("circle", colors.orange, 11), tile("square", colors.green, 11), tile("circle", colors.green, 10)],
    answer: 0, explanation: "Shapes and colors each cycle. The counts rise by 1, 2, then 3, so the next count is 11."
  },
  {
    id: "v2-sym-02", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the pattern?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 1), tile("triangle", colors.blue, 2), tile("diamond", colors.purple, 2), tile("circle", colors.green, 3), tile("square", colors.orange, 3)],
    choices: [tile("triangle", colors.orange, 4), tile("triangle", colors.blue, 4), tile("diamond", colors.blue, 4), tile("triangle", colors.blue, 3)],
    answer: 1, explanation: "The shape and color cycles continue, while each shape pair shares a count that increases by one."
  },
  {
    id: "v2-sym-03", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the pattern?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 3), tile("circle", colors.blue, 5), tile("square", colors.green, 7), tile("circle", colors.orange, 9)],
    choices: [tile("square", colors.blue, 11), tile("circle", colors.blue, 11), tile("square", colors.blue, 10), tile("square", colors.purple, 11)],
    answer: 0, explanation: "Shapes alternate, colors cycle through three, and the count increases by two."
  },
  {
    id: "v2-sym-04", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile comes next?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 2), tile("triangle", colors.blue, 3), tile("diamond", colors.purple, 1), tile("circle", colors.green, 2), tile("square", colors.orange, 3)],
    choices: [tile("triangle", colors.blue, 1), tile("triangle", colors.orange, 1), tile("diamond", colors.blue, 1), tile("triangle", colors.blue, 2)],
    answer: 0, explanation: "The four-shape cycle, four-color cycle, and three-count cycle each continue independently."
  },
  {
    id: "v2-sym-05", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the pattern?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 1), tile("triangle", colors.green, 2), tile("diamond", colors.orange, 2), tile("diamond", colors.green, 3), tile("circle", colors.orange, 3), tile("circle", colors.green, 4), tile("triangle", colors.orange, 4)],
    choices: [tile("triangle", colors.blue, 5), tile("triangle", colors.green, 5), tile("diamond", colors.green, 5), tile("circle", colors.green, 5)],
    answer: 1, explanation: "Read odd and even positions as separate sequences. Odd-position shapes cycle circle, triangle, diamond; their counts rise from one to five. Odd positions are green."
  },
  {
    id: "v2-sym-06", category: "Symbol sequence", type: "sequence",
    prompt: "Which tile completes the pattern?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 2), tile("triangle", colors.blue, 3), tile("diamond", colors.purple, 4), tile("triangle", colors.blue, 5), tile("square", colors.orange, 6)],
    choices: [tile("circle", colors.green, 7), tile("circle", colors.orange, 7), tile("diamond", colors.green, 7), tile("circle", colors.green, 6)],
    answer: 0, explanation: "The shape path moves forward to a diamond, then reverses. Colors follow the same path, while the count increases by one."
  },
  {
    id: "v2-mat-01", category: "Visual matrix", type: "matrix",
    prompt: "Find the tile that completes the grid.",
    items: [
      tile("circle", colors.green, 1), tile("square", colors.orange, 2), tile("triangle", colors.blue, 3),
      tile("square", colors.green, 2), tile("triangle", colors.orange, 3), tile("diamond", colors.blue, 4),
      tile("triangle", colors.green, 3), tile("diamond", colors.orange, 4)
    ],
    choices: [tile("circle", colors.blue, 5), tile("circle", colors.orange, 5), tile("diamond", colors.blue, 5), tile("circle", colors.blue, 4)],
    answer: 0, explanation: "Shape advances one step across and down the grid, color is fixed by column, and count is row position plus column position plus one."
  },
  {
    id: "v2-mat-02", category: "Visual matrix", type: "matrix",
    prompt: "Which tile belongs in the empty cell?",
    items: [
      tile("circle", colors.green, 1), tile("triangle", colors.green, 2), tile("diamond", colors.green, 3),
      tile("square", colors.orange, 1), tile("diamond", colors.orange, 2), tile("square", colors.orange, 3),
      tile("triangle", colors.blue, 1), tile("circle", colors.blue, 2)
    ],
    choices: [tile("triangle", colors.blue, 3), tile("circle", colors.blue, 3), tile("triangle", colors.orange, 3), tile("diamond", colors.blue, 3)],
    answer: 0, explanation: "Each row has one color and counts increase across it. Shapes move forward by two places across a row and one place down a column."
  },
  {
    id: "v2-mat-03", category: "Visual matrix", type: "matrix",
    prompt: "Complete the matrix using its row and column rules.",
    items: [
      tile("circle", colors.green, 2), tile("circle", colors.orange, 5), tile("circle", colors.blue, 8),
      tile("square", colors.green, 4), tile("square", colors.orange, 7), tile("square", colors.blue, 10),
      tile("triangle", colors.green, 6), tile("triangle", colors.orange, 9)
    ],
    choices: [tile("triangle", colors.blue, 12), tile("triangle", colors.blue, 11), tile("square", colors.blue, 12), tile("triangle", colors.orange, 12)],
    answer: 0, explanation: "Shape identifies the row and color identifies the column. Counts rise by three across each row and by two down each column."
  },
  {
    id: "v2-mat-04", category: "Visual matrix", type: "matrix",
    prompt: "Which tile completes the grid?",
    items: [
      tile("circle", colors.green, 1), tile("square", colors.orange, 2), tile("triangle", colors.blue, 3),
      tile("square", colors.orange, 2), tile("triangle", colors.blue, 4), tile("diamond", colors.green, 6),
      tile("triangle", colors.blue, 3), tile("diamond", colors.green, 6)
    ],
    choices: [tile("circle", colors.orange, 9), tile("circle", colors.blue, 9), tile("diamond", colors.orange, 9), tile("circle", colors.orange, 8)],
    answer: 0, explanation: "Shape and color advance diagonally through their cycles. The count is the row number multiplied by the column number, using one-based positions."
  },
  {
    id: "v2-mat-05", category: "Visual matrix", type: "matrix",
    prompt: "Find the missing tile.",
    items: [
      tile("circle", colors.green, 1), tile("triangle", colors.orange, 2), tile("diamond", colors.blue, 3),
      tile("square", colors.green, 2), tile("diamond", colors.orange, 3), tile("square", colors.blue, 4),
      tile("triangle", colors.green, 3), tile("circle", colors.orange, 4)
    ],
    choices: [tile("triangle", colors.blue, 5), tile("square", colors.blue, 5), tile("triangle", colors.orange, 5), tile("triangle", colors.blue, 4)],
    answer: 0, explanation: "Shape advances by two places across each row and one place down. Color is fixed by column, and counts increase by one across and down."
  },
  {
    id: "v2-mat-06", category: "Visual matrix", type: "matrix",
    prompt: "Which tile completes all three patterns in the grid?",
    items: [
      tile("circle", colors.green, 1), tile("diamond", colors.orange, 2), tile("triangle", colors.blue, 3),
      tile("square", colors.orange, 2), tile("circle", colors.blue, 1), tile("diamond", colors.green, 2),
      tile("triangle", colors.blue, 3), tile("square", colors.green, 2)
    ],
    choices: [tile("circle", colors.orange, 1), tile("circle", colors.blue, 1), tile("triangle", colors.orange, 1), tile("circle", colors.orange, 2)],
    answer: 0, explanation: "Shape advances by three places across and one down, color cycles with row plus column, and count is the absolute row-column difference plus one."
  },
  {
    id: "v2-num-01", category: "Number pattern", type: "number",
    prompt: "What number comes next?",
    items: [2, 6, 15, 31, 56],
    choices: [92, 91, 93, 96],
    answer: 0, explanation: "The differences are 4, 9, 16, and 25: consecutive squares. Add 36 to 56."
  },
  {
    id: "v2-num-02", category: "Number pattern", type: "number",
    prompt: "Find the next number.",
    items: [4, 10, 22, 46, 94],
    choices: [188, 190, 192, 186],
    answer: 1, explanation: "Each term is the previous term doubled, then increased by two. So 94 × 2 + 2 = 190."
  },
  {
    id: "v2-num-03", category: "Number pattern", type: "number",
    prompt: "Which number completes the sequence?",
    items: [2, 9, 4, 27, 8, 81],
    choices: [16, 12, 243, 20],
    answer: 0, explanation: "There are two interleaved sequences: 2, 4, 8, 16 doubles; 9, 27, 81 multiplies by three."
  },
  {
    id: "v2-num-04", category: "Number pattern", type: "number",
    prompt: "What is the next term?",
    items: [5, 8, 14, 26, 50],
    choices: [98, 96, 100, 94],
    answer: 0, explanation: "The differences double: +3, +6, +12, +24. The next difference is +48."
  },
  {
    id: "v2-num-05", category: "Number pattern", type: "number",
    prompt: "Choose the next number.",
    items: [4, 7, 14, 17, 34, 37],
    choices: [70, 74, 40, 77],
    answer: 1, explanation: "The operations alternate: add three, then multiply by two. After 37, double it."
  },
  {
    id: "v2-num-06", category: "Number pattern", type: "number",
    prompt: "What number continues the pattern?",
    items: [1, 2, 6, 21, 88],
    choices: [440, 445, 356, 448],
    answer: 1, explanation: "Multiply by 1, then add 1; multiply by 2, then add 2; continue with 3, 4, and then 5. The next term is 88 × 5 + 5."
  },
  {
    id: "v2-spa-01", category: "Spatial pattern", type: "spatial",
    prompt: "Which direction completes the rotation pattern?",
    items: ["↑", "↗", "↘", "←", "→"],
    choices: ["↖", "↓", "↗", "←"],
    answer: 0, explanation: "Clockwise turns increase by 45 degrees each time: 45, 90, 135, 180, then 225 degrees."
  },
  {
    id: "v2-spa-02", category: "Spatial pattern", type: "spatial",
    prompt: "Which direction comes next?",
    items: ["↑", "→", "↙", "↗", "←"],
    choices: ["↙", "↓", "↑", "↘"],
    answer: 1, explanation: "The clockwise turn increases by 45 degrees each step: 90, 135, 180, 225, then 270 degrees."
  },
  {
    id: "v2-spa-03", category: "Spatial pattern", type: "spatial",
    prompt: "Choose the next arrow in the sequence.",
    items: ["↑", "↗", "→", "↘", "↓", "↙"],
    choices: ["←", "↑", "↖", "→"],
    answer: 0, explanation: "Two sequences are interleaved. The cardinal arrows turn clockwise by 90 degrees; the diagonal arrows do the same."
  },
  {
    id: "v2-spa-04", category: "Spatial pattern", type: "spatial",
    prompt: "Which direction completes the pattern?",
    items: ["↑", "→", "↙", "↖", "→"],
    choices: ["↓", "←", "↗", "↘"],
    answer: 0, explanation: "The arrow alternates clockwise turns of 90 and 135 degrees."
  },
  {
    id: "v2-spa-05", category: "Spatial pattern", type: "spatial",
    prompt: "Where does the arrow point next?",
    items: ["↑", "↘", "←", "↗", "↓"],
    choices: ["↖", "↗", "↙", "←"],
    answer: 0, explanation: "Each arrow turns clockwise by 135 degrees."
  },
  {
    id: "v2-spa-06", category: "Spatial pattern", type: "spatial",
    prompt: "Which arrow continues the changing-turn pattern?",
    items: ["↑", "↗", "↖", "→", "←"],
    choices: ["↘", "↗", "↓", "↙"],
    answer: 0, explanation: "Turn clockwise by 45, counterclockwise by 90, clockwise by 135, counterclockwise by 180, then clockwise by 225 degrees."
  },
  {
    id: "v2-com-01", category: "Combined pattern", type: "sequence",
    prompt: "Which tile completes the pattern?",
    items: [tile("circle", colors.green, 1), tile("triangle", colors.blue, 2), tile("circle", colors.purple, 3), tile("triangle", colors.orange, 4), tile("circle", colors.green, 5), tile("triangle", colors.blue, 6)],
    choices: [tile("circle", colors.purple, 7), tile("square", colors.purple, 7), tile("circle", colors.blue, 7), tile("circle", colors.purple, 6)],
    answer: 0, explanation: "Shapes alternate, colors cycle through four, and the symbol count rises by one."
  },
  {
    id: "v2-com-02", category: "Combined pattern", type: "sequence",
    prompt: "Which tile comes next?",
    items: [tile("circle", colors.blue, 1), tile("triangle", colors.orange, 2), tile("square", colors.blue, 3), tile("circle", colors.orange, 2), tile("diamond", colors.blue, 5), tile("square", colors.orange, 2), tile("triangle", colors.blue, 7), tile("diamond", colors.orange, 2)],
    choices: [tile("circle", colors.blue, 9), tile("circle", colors.orange, 9), tile("square", colors.blue, 9), tile("circle", colors.blue, 8)],
    answer: 0, explanation: "Odd and even positions form separate shape sequences. Odd-position counts rise by two; even positions stay at two. Colors alternate between blue and orange."
  },
  {
    id: "v2-com-03", category: "Combined pattern", type: "sequence",
    prompt: "Which tile completes the alternating count pattern?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 2), tile("triangle", colors.blue, 4), tile("diamond", colors.purple, 5), tile("circle", colors.green, 7), tile("square", colors.orange, 8)],
    choices: [tile("triangle", colors.blue, 10), tile("triangle", colors.blue, 9), tile("diamond", colors.blue, 10), tile("triangle", colors.green, 10)],
    answer: 0, explanation: "Shapes and colors cycle independently. Counts alternate increases of one and two: +1, +2, +1, +2, +1, then +2."
  },
  {
    id: "v2-com-04", category: "Combined pattern", type: "matrix",
    prompt: "Find the tile that completes the matrix.",
    items: [
      tile("circle", colors.green, 1), tile("square", colors.green, 2), tile("triangle", colors.green, 3),
      tile("square", colors.orange, 3), tile("triangle", colors.orange, 4), tile("diamond", colors.orange, 5),
      tile("triangle", colors.blue, 5), tile("diamond", colors.blue, 6)
    ],
    choices: [tile("circle", colors.blue, 7), tile("circle", colors.orange, 7), tile("square", colors.blue, 7), tile("circle", colors.blue, 6)],
    answer: 0, explanation: "Each row has its own color, while shape cycles one step across and down. Counts rise by one across and by two down."
  },
  {
    id: "v2-com-05", category: "Combined pattern", type: "number",
    prompt: "Which number belongs next?",
    items: [3, 4, 9, 8, 27, 16, 81],
    choices: [24, 32, 64, 30],
    answer: 1, explanation: "Two sequences are interleaved: 3, 9, 27, 81 multiplies by three; 4, 8, 16, 32 doubles."
  },
  {
    id: "v2-com-06", category: "Combined pattern", type: "sequence",
    prompt: "Which tile completes both repeating patterns?",
    items: [tile("circle", colors.green, 1), tile("square", colors.orange, 3), tile("triangle", colors.blue, 2), tile("diamond", colors.green, 4), tile("circle", colors.orange, 3), tile("square", colors.blue, 5)],
    choices: [tile("triangle", colors.green, 4), tile("triangle", colors.blue, 4), tile("diamond", colors.green, 4), tile("square", colors.green, 4)],
    answer: 0, explanation: "Shapes cycle through four. Odd-position counts rise 1, 2, 3, 4; even-position counts rise 3, 4, 5. Colors cycle through three."
  }
];

const legacyCategories = ["Symbol sequence", "Visual matrix", "Number pattern", "Analogy", "Spatial reasoning"];
const categories = ["Symbol sequence", "Visual matrix", "Number pattern", "Spatial pattern", "Combined pattern"];
const newBankStartDate = "2026-12-27";
const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffled<T>(items: T[], seed: number): T[] {
  const result = [...items];
  const random = seededRandom(seed);
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function dailyQuestions(date: string): Question[] {
  const seed = Array.from(date).reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 7);
  const selected: Question[] = [];
  const useNewBank = date >= newBankStartDate;
  const bank = useNewBank ? questionBank : legacyQuestionBank;
  const activeCategories = useNewBank ? categories : legacyCategories;
  activeCategories.forEach((category, index) => {
    const group = bank.filter(question => question.category === category);
    selected.push(...shuffled(group, seed + index * 7919).slice(0, 2));
  });
  return shuffled(selected, seed ^ 0x5f3759df).map((question, index) => {
    const questionSeed = Array.from(question.id).reduce(
      (value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0,
      seed ^ Math.imul(index + 1, 7919)
    );
    const options = shuffled(
      question.choices.map((choice, originalIndex) => ({ choice, originalIndex })),
      questionSeed
    );
    return {
      ...question,
      choices: options.map(option => option.choice),
      answer: options.findIndex(option => option.originalIndex === question.answer)
    };
  });
}

function publicQuestions(questions: Question[]) {
  return questions.map(({ answer: _answer, explanation: _explanation, ...question }) => question);
}

function buildResult(questions: Question[], picks: number[], score: number, alreadyCompleted: boolean) {
  return {
    score,
    total: questions.length,
    alreadyCompleted,
    review: questions.map((question, index) => ({
      id: question.id,
      selectedIndex: picks[index],
      correctIndex: question.answer,
      correct: picks[index] === question.answer,
      explanation: question.explanation
    }))
  };
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}

async function authenticatedUser(request: Request, url: string, anonKey: string): Promise<User> {
  const authorization = request.headers.get("Authorization");
  if (!authorization) throw new Error("Sign in to use the daily challenge.");
  const authClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } }
  });
  const { data, error } = await authClient.auth.getUser();
  if (error || !data.user) throw new Error("Your session is invalid or expired. Sign in again.");
  return data.user;
}

async function run(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return response({ error: "Use POST for this endpoint." }, 405);

  try {
    const url = requiredEnv("SUPABASE_URL");
    const anonKey = requiredEnv("SUPABASE_ANON_KEY");
    const serviceKey = requiredEnv("SUPABASE_SERVICE_ROLE_KEY");
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const body = await request.json();
    const action = body?.action;
    const date = new Date().toISOString().slice(0, 10);
    const questions = dailyQuestions(date);

    if (action === "leaderboard") {
      const { data, error } = await admin
        .from("daily_runs")
        .select("score,duration_seconds,completed_at,profiles!inner(display_name)")
        .eq("challenge_date", date)
        .not("completed_at", "is", null)
        .order("score", { ascending: false })
        .order("duration_seconds", { ascending: true })
        .order("completed_at", { ascending: true })
        .limit(50);
      if (error) throw new Error(`Could not load leaderboard: ${error.message}`);
      return response({
        date,
        entries: (data || []).map((entry, index) => ({
          rank: index + 1,
          display_name: entry.profiles.display_name,
          score: entry.score,
          duration_seconds: entry.duration_seconds
        }))
      });
    }

    if (action !== "start" && action !== "submit") {
      return response({ error: "Unknown action." }, 400);
    }

    const user = await authenticatedUser(request, url, anonKey);

    if (action === "start") {
      let { data: existing, error } = await admin
        .from("daily_runs")
        .select("started_at,completed_at,duration_seconds,score,answers")
        .eq("user_id", user.id)
        .eq("challenge_date", date)
        .maybeSingle();
      if (error) throw new Error(`Could not load your daily attempt: ${error.message}`);

      if (!existing) {
        const inserted = await admin
          .from("daily_runs")
          .insert({ user_id: user.id, challenge_date: date })
          .select("started_at,completed_at,duration_seconds,score,answers")
          .maybeSingle();
        if (inserted.error?.code === "23505") {
          const retried = await admin
            .from("daily_runs")
            .select("started_at,completed_at,duration_seconds,score,answers")
            .eq("user_id", user.id)
            .eq("challenge_date", date)
            .maybeSingle();
          existing = retried.data;
          error = retried.error;
        } else {
          existing = inserted.data;
          error = inserted.error;
        }
      }
      if (error) throw new Error(`Could not start your daily attempt: ${error.message}`);
      if (!existing) throw new Error("Could not create your daily attempt. Please try again.");

      const completed = Boolean(existing.completed_at);
      return response({
        date,
        questions: publicQuestions(questions),
        completed,
        result: completed
          ? buildResult(questions, existing.answers, existing.score, true)
          : null
      });
    }

    if (body.date !== date) {
      return response({ error: "The UTC day changed. Start today's challenge to play the new set." }, 409);
    }
    if (!Array.isArray(body.answers) || body.answers.length !== questions.length ||
        body.answers.some((answer: unknown, index: number) =>
          !Number.isInteger(answer) || (answer as number) < 0 || (answer as number) >= questions[index].choices.length)) {
      return response({ error: "Submit one valid answer for each of the ten questions." }, 400);
    }

    const { data: attempt, error: attemptError } = await admin
      .from("daily_runs")
      .select("started_at,completed_at,duration_seconds,score,answers")
      .eq("user_id", user.id)
      .eq("challenge_date", date)
      .maybeSingle();
    if (attemptError) throw new Error(`Could not load your daily attempt: ${attemptError.message}`);
    if (!attempt) return response({ error: "Start today's challenge before submitting answers." }, 409);
    if (attempt.completed_at) {
      return response({
        ...buildResult(questions, attempt.answers, attempt.score, true),
        date
      });
    }

    const score = questions.reduce((total, question, index) =>
      total + (body.answers[index] === question.answer ? 1 : 0), 0);
    const durationSeconds = Math.max(0, Math.min(
      86400,
      Math.round((Date.now() - new Date(attempt.started_at).getTime()) / 1000)
    ));
    const completedAt = new Date().toISOString();
    const { data: saved, error: saveError } = await admin
      .from("daily_runs")
      .update({
        answers: body.answers,
        score,
        duration_seconds: durationSeconds,
        completed_at: completedAt
      })
      .eq("user_id", user.id)
      .eq("challenge_date", date)
      .is("completed_at", null)
      .select("score,answers,duration_seconds")
      .maybeSingle();
    if (saveError) throw new Error(`Could not save your score: ${saveError.message}`);

    if (!saved) {
      const { data: completedAttempt, error: reloadError } = await admin
        .from("daily_runs")
        .select("score,answers,duration_seconds")
        .eq("user_id", user.id)
        .eq("challenge_date", date)
        .maybeSingle();
      if (reloadError || !completedAttempt) {
        throw new Error(`Could not confirm your saved score: ${reloadError?.message || "Attempt not found."}`);
      }
      return response({
        ...buildResult(questions, completedAttempt.answers, completedAttempt.score, true),
        date,
        duration_seconds: completedAttempt.duration_seconds
      });
    }

    return response({
      ...buildResult(questions, saved.answers, saved.score, false),
      date,
      duration_seconds: saved.duration_seconds
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The daily challenge request failed.";
    console.error(message);
    return response({ error: message }, message.startsWith("Sign in") || message.startsWith("Your session") ? 401 : 500);
  }
}

Deno.serve(run);
