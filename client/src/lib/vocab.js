// Conversation vocabulary for the guided recorder. Labels are just names: YOU choose one clearly
// different hand shape (1 or 2 hands) for each word and record it. The model learns YOUR gestures.
export const IDLE_LABEL = 'NOTHING'; // resting hand: teaches the model "no word", so it does not guess

export const VOCAB_PACKS = {
  'Greetings & manners': ['HELLO', 'GOODBYE', 'THANK YOU', 'PLEASE', 'SORRY', 'WELCOME'],
  'Answers': ['YES', 'NO', 'OK', 'I DONT KNOW', 'UNDERSTAND', 'NOT UNDERSTAND', 'REPEAT', 'WAIT'],
  'Needs': ['WATER', 'FOOD', 'TOILET', 'HELP', 'DOCTOR', 'MEDICINE', 'MONEY', 'HOME'],
  'Questions': ['WHAT', 'WHERE', 'WHEN', 'WHY', 'HOW MUCH', 'WHO'],
  'Feelings': ['GOOD', 'BAD', 'HAPPY', 'PAIN', 'TIRED', 'HUNGRY'],
  'Numbers': ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  'People & actions': ['I', 'YOU', 'NAME', 'COME', 'GO', 'STOP', 'FRIEND', 'FAMILY']
};
