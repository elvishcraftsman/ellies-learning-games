// Player avatars: Microsoft Fluent Emoji (flat style), MIT licence. Files are in app/avatars/.
export const AVATARS = [
  ['dog_face', 'Dog'], ['cat_face', 'Cat'], ['rabbit_face', 'Bunny'], ['fox', 'Fox'], ['bear', 'Bear'],
  ['panda', 'Panda'], ['koala', 'Koala'], ['tiger_face', 'Tiger'], ['lion', 'Lion'], ['cow_face', 'Cow'],
  ['pig_face', 'Pig'], ['frog', 'Frog'], ['monkey_face', 'Monkey'], ['mouse_face', 'Mouse'], ['hamster', 'Hamster'],
  ['penguin', 'Penguin'], ['owl', 'Owl'], ['unicorn', 'Unicorn'], ['baby_chick', 'Chick'], ['polar_bear', 'Polar bear'],
  ['raccoon', 'Raccoon'], ['wolf', 'Wolf'], ['hedgehog', 'Hedgehog'], ['sloth', 'Sloth'], ['otter', 'Otter'],
  ['elephant', 'Elephant'], ['turtle', 'Turtle'], ['dolphin', 'Dolphin'], ['spouting_whale', 'Whale'], ['octopus', 'Octopus'],
  ['horse_face', 'Horse'], ['dragon_face', 'Dragon'], ['butterfly', 'Butterfly'],
];
const KEYS = new Set(AVATARS.map(a => a[0]));
export const avatarKey = k => KEYS.has(k) ? k : 'dog_face';
export const avatarSrc = k => `avatars/${avatarKey(k)}.svg`;
