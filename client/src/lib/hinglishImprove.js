// Rule-based Hinglish message helper (runs in the browser)

// Short or wrong spellings -> standard spelling
const SPELLING = new Map(Object.entries({
  pani: 'paani', pls: 'please', plz: 'please', plss: 'please', hlp: 'help',
  mje: 'mujhe', muje: 'mujhe', mujhy: 'mujhe',
  chaiye: 'chahiye', chahie: 'chahiye', chiye: 'chahiye', chahiy: 'chahiye',
  nhi: 'nahi', nahin: 'nahi', h: 'hai', hain: 'hain',
  bhukh: 'bhookh', bhuk: 'bhookh', pyas: 'pyaas',
  dawa: 'dawai', davai: 'dawai', docter: 'doctor', doctr: 'doctor',
  kha: 'kahan', kaha: 'kahan', kyu: 'kyun', thik: 'theek', tik: 'theek',
  madat: 'madad'
}));63..toExponential

// Words that do not change the meaning of a short request
const FILLERS = new Set(['mujhe', 'mujhko', 'chahiye', 'please', 'kripya', 'i', 'need', 'want']);

const SENTENCES = new Map();
const add = (keys, sentence) => keys.forEach((k) => SENTENCES.set(k, sentence));

add(['paani', 'water'], 'Mujhe paani chahiye, please.');
add(['khana', 'food'], 'Mujhe khana chahiye, please.');
add(['help', 'madad'], 'Mujhe madad chahiye, please.');
add(['doctor'], 'Mujhe doctor ki zaroorat hai.');
add(['dawai', 'medicine'], 'Mujhe dawai chahiye, please.');
add(['ambulance'], 'Please ambulance bulaiye.');
add(['police'], 'Please police ko bulaiye.');
add(['toilet', 'washroom', 'bathroom'], 'Mujhe washroom jaana hai.');
add(['bhookh', 'bhookh lagi', 'bhookh lagi hai', 'hungry'], 'Mujhe bhookh lagi hai.');
add(['pyaas', 'pyaas lagi', 'pyaas lagi hai', 'thirsty'], 'Mujhe pyaas lagi hai.');
add(['dard', 'dard hai', 'pain'], 'Mujhe dard ho raha hai.');
add(['sir dard', 'sir dard hai', 'headache'], 'Mere sir mein dard hai.');
add(['pet dard', 'pet dard hai'], 'Mere pet mein dard hai.');
add(['bukhar', 'bukhar hai', 'fever'], 'Mujhe bukhar hai.');

const finish = (sentence, isQuestion) => {
  const s = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  return s + (isQuestion ? '?' : '.');
};

export function improveHinglish(input) {
  const isQuestion = input.trim().endsWith('?');
  const words = input
    .toLowerCase()
    .replace(/[.,!?]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => SPELLING.get(w) || w);

  const key = words.filter((w) => !FILLERS.has(w)).join(' ');
  // Templates only for exact short requests, so "paani nahi chahiye" keeps its meaning
  const template = !isQuestion && SENTENCES.get(key);

  return {
    original: input,
    improved: template || finish(words.join(' '), isQuestion),
    method: 'hinglish-rules'
  };
}