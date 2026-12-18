// Thai Quest game data. Answers are stored as hashes so nobody can peek.
const XP = { D: 10, C: 25, B: 50, A: 100, S: 200 };

const SEASONS = [
  { n: 1, name: 'Temple City & Coral Island', start: '2026-12-22', end: '2026-12-28', fog: '2026-12-26' },
  { n: 2, name: 'Pearl of the South', start: '2026-12-28', end: '2027-01-08', fog: '2027-01-06' },
];

const CHAPTERS = [
  { id: 'sky', s: 1, name: 'Sky Road', open: '2026-12-22' },
  { id: 'tem', s: 1, name: 'Temple City', open: '2026-12-23' },
  { id: 'cor', s: 1, name: 'Coral Island', open: '2026-12-25' },
  { id: 'prl', s: 2, name: 'Pearl of the South', open: '2026-12-28' },
  { id: 'hom', s: 2, name: 'Homeward', open: '2027-01-07' },
];

// id, chapter, name, rank, type, task, proof, extra
// types: solo race counter puzzle guess vote
// proof: photo witness answer
const MISSIONS = [
  ['bd', 'sky', 'Birthday Ninja', 'D', 'solo', 'Sing or say happy birthday to the birthday boy before the first takeoff. Birthday boy: make a wish out loud.', 'witness'],
  ['gh', 'sky', 'Gate Hunter', 'D', 'race', 'First to find your Istanbul connection gate on a departures screen.', 'photo'],
  ['cw', 'sky', 'Cloud Walker', 'D', 'solo', 'Photo of clouds or a sunrise from the plane window.', 'photo'],
  ['tc', 'sky', 'Two Continents', 'C', 'puzzle', 'Istanbul sits on two continents. Name both.', 'answer', { h: 'p80il,uinkzl,gtmkrm,rrrqni' }],
  ['nf', 'sky', 'Night Flight', 'C', 'solo', 'Sleep at least 3 hours on the long flight.', 'witness'],
  ['fs', 'sky', 'First Sawasdee', 'D', 'solo', 'Say "sawasdee krap" (or "ka") to a Thai person on arrival day.', 'witness'],
  ['sg', 'sky', 'Seven Gate', 'D', 'race', 'First to spot a 7-Eleven in Thailand.', 'photo'],

  ['gf', 'tem', 'Giant Feet', 'C', 'solo', 'Photo with the feet of a reclining Buddha (Wat Pho, or any reclining Buddha).', 'photo'],
  ['mg', 'tem', 'Measure the Giant', 'B', 'guess', 'Guess before you see it: how long is the Reclining Buddha at Wat Pho, in metres?', 'answer', { g: 46, unit: 'm' }],
  ['hg', 'tem', 'Heavy Gold', 'C', 'guess', 'How many tonnes does the Golden Buddha at Wat Traimit weigh?', 'answer', { g: 5.5, unit: 't' }],
  ['ts', 'tem', 'Temple at Sunset', 'C', 'solo', 'Photo of any temple at sunset (Wat Arun is the plan).', 'photo'],
  ['bh', 'tem', 'Boat Hopper', 'C', 'counter', 'Ride 3 different kinds of boat in Bangkok (tourist boat, cross-river ferry, shuttle boat).', 'photo', { n: 3 }],
  ['rn', 'tem', 'Rail Ninja', 'C', 'solo', 'Buy your own BTS or MRT ticket from the machine and ride.', 'photo'],
  ['tt', 'tem', 'Tuk-tuk Spotter', 'D', 'race', 'First to spot a tuk-tuk.', 'photo'],
  ['gg', 'tem', 'Guardian Giant', 'C', 'race', 'First to spot a giant temple guardian statue (yaksha).', 'photo'],
  ['gd', 'tem', 'Golden Dragon', 'C', 'race', 'First to spot a dragon (statue, painting or sign) in Chinatown.', 'photo'],
  ['mr', 'tem', 'Monk Respect', 'D', 'solo', 'Greet a monk respectfully with a wai. No photo of the monk.', 'witness'],
  ['mm', 'tem', 'Mango Mission', 'C', 'solo', 'Eat mango sticky rice.', 'photo'],
  ['sf', 'tem', 'Street Food Scout', 'B', 'counter', 'Try 5 street foods you have never eaten before.', 'photo', { n: 5 }],
  ['tr', 'tem', 'Tao Rai?', 'B', 'solo', 'Ask a price in Thai ("tao rai?") at a market and buy something small.', 'witness'],
  ['ty', 'tem', 'Thank You Ten', 'B', 'counter', 'Say "khop khun krap/ka" with a wai to 10 different Thai people.', 'witness', { n: 10 }],
  ['sh', 'tem', 'Spirit House', 'D', 'race', 'First to spot a spirit house: a small shrine on a pole, often with flowers and drinks.', 'photo'],
  ['lf', 'tem', 'Lotus Finder', 'C', 'race', 'First to spot a real lotus flower.', 'photo'],

  ['rs', 'cor', 'Road to the Sea', 'C', 'guess', 'How many km is the drive from the Bangkok hotel to Bali Hai Pier?', 'answer', { g: 150, unit: 'km' }],
  ['il', 'cor', 'Island Landing', 'D', 'solo', 'Photo at the Na Baan Pier sign on Koh Larn.', 'photo'],
  ['sr', 'cor', 'Songthaew Rider', 'D', 'solo', 'Ride in the back of a songthaew.', 'photo'],
  ['cc', 'cor', 'Coconut Cracker', 'D', 'solo', 'Drink from a fresh coconut.', 'photo'],
  ['mw', 'cor', 'Monkey Watch', 'C', 'race', 'First to spot a wild monkey. Do not feed it.', 'photo'],
  ['hh', 'cor', 'Hermit Hunter', 'C', 'race', 'First to find a hermit crab. Put it back.', 'photo'],
  ['ff', 'cor', 'Fish Finder', 'B', 'counter', 'Spot 5 different kinds of fish in the sea.', 'witness', { n: 5 }],
  ['hi', 'cor', 'High Ground', 'C', 'solo', 'Reach the highest viewpoint you visit on the island (Windmill Viewpoint is the plan).', 'photo'],
  ['ic', 'cor', 'Ink Courage', 'B', 'solo', 'Eat a bite of black-ink squid, or another food that scares you a bit.', 'photo'],
  ['ss', 'cor', 'Sea Sunset', 'C', 'solo', 'Watch the sun go down into the sea.', 'photo'],
  ['bb', 'cor', 'Sand Sculptor', 'B', 'vote', 'Build a sand sculpture in 20 minutes. Then everyone votes for the best one that is not their own.', 'photo'],
  ['tn', 'cor', 'Thai Count', 'C', 'solo', 'Count from 1 to 10 in Thai out loud, no help.', 'witness'],
  ['dw', 'cor', 'Deep Water Ninja', 'A', 'solo', 'Snorkel or swim 10 minutes non-stop in the sea, with an adult watching.', 'witness'],
  ['pd', 'cor', 'Photo of the Day', 'C', 'vote', 'Everyone shows their best photo of 26 Dec. Vote for the best one that is not your own.', 'photo'],
  ['iw', 'cor', 'Boss: Iron Will', 'S', 'solo', 'A full day with zero complaints (heat, hunger, walking, tired). The other two judge at bedtime and both must agree.', 'witness'],

  ['gk', 'prl', 'Gecko Spotter', 'C', 'race', 'First to spot (or hear) a gecko.', 'photo'],
  ['lt', 'prl', 'Longtail Rider', 'C', 'solo', 'Ride a longtail boat.', 'photo'],
  ['sk', 'prl', 'Shell Keeper', 'C', 'solo', 'Find an empty shell (no animal inside) to keep as your trip souvenir.', 'photo'],
  ['cs', 'prl', 'Cape Sunset', 'C', 'solo', 'Watch a sunset from a cape or viewpoint (Promthep Cape is the plan).', 'photo'],
  ['bg', 'prl', 'Big Buddha Spotter', 'B', 'race', 'First to spot the Big Buddha on the hill, from anywhere.', 'photo'],
  ['ee', 'prl', 'Elephant Eye', 'C', 'race', 'First to spot an elephant: real, statue or painted.', 'photo'],
  ['mn', 'prl', 'Midnight Ninja', 'B', 'solo', "Be awake at midnight on New Year's Eve.", 'witness'],
  ['sp', 'prl', 'Sawasdee Pee Mai', 'C', 'counter', 'Say "Happy New Year" in Thai (sawasdee pee mai) to 5 Thai people.', 'witness', { n: 5 }],
  ['pb', 'prl', 'Thai Phrasebook', 'B', 'solo', 'Say 5 phrases from the Thai words page without looking, then use one with a Thai person.', 'witness'],
  ['ro', 'prl', 'Roti Rush', 'C', 'solo', 'Eat a roti pancake at a market or street stall.', 'photo'],
  ['wa', 'prl', 'Wall Art', 'C', 'race', 'First to photograph a street mural (Phuket Old Town is the plan).', 'photo'],
  ['fe', 'prl', 'Fruit Explorer', 'B', 'counter', 'Taste 5 tropical fruits you have never had (mangosteen, rambutan, longan, dragon fruit, durian...).', 'photo', { n: 5 }],
  ['du', 'prl', 'Durian Dare', 'B', 'solo', 'Eat a whole bite of durian.', 'photo'],
  ['ls', 'prl', 'Little Spicy', 'B', 'solo', 'Eat a dish ordered "phet nit noi" (a little spicy).', 'photo'],
  ['to', 'prl', 'Thai Order', 'B', 'solo', 'Order your own food in Thai words, ending with "khop khun".', 'witness'],
  ['me', 'prl', 'Mangrove Explorer', 'C', 'solo', 'See a mangrove forest.', 'photo'],
  ['rp', 'prl', 'Reef Patrol', 'B', 'counter', 'Spot 5 different kinds of fish in Phuket waters.', 'witness', { n: 5 }],
  ['sc', 'prl', 'Starfish or Crab', 'C', 'race', 'First to spot a starfish or a crab in the sea.', 'photo'],
  ['fy', 'prl', 'Funny Face', 'C', 'vote', 'Take the funniest selfie with a Thai statue or sign. Vote for the best one that is not your own.', 'photo'],
  ['sw', 'prl', 'Shadow Clone', 'D', 'solo', 'Photo of your shadow in a ninja pose on the beach.', 'photo'],
  ['fm', 'prl', 'Foot Massage', 'C', 'solo', 'Try a Thai foot massage, or give one to a family member for 10 minutes.', 'witness'],
  ['pc', 'prl', 'Postcard Ninja', 'C', 'solo', 'Write and send a postcard to someone at home.', 'photo'],
  ['km', 'prl', 'Kindness Mission', 'C', 'solo', 'Do something kind for a family member without being asked. They confirm.', 'witness'],
  ['sa', 'prl', 'Sand Fortress', 'B', 'vote', 'Build-off round 2: best sand castle in 20 minutes. Vote for the best one that is not your own.', 'photo'],
  ['js', 'prl', 'Journal Scroll', 'A', 'counter', 'Write one line in the journal on 7 different days. Counts by itself.', 'answer', { n: 7, auto: 'journal' }],
  ['tf', 'prl', 'Thailand Facts', 'C', 'puzzle', "What is Thailand's national animal?", 'answer', { h: '1rstqmc,vitt91,kg4qve' }],
  ['tv', 'prl', 'Time Traveller', 'C', 'puzzle', 'How many hours is Thailand ahead of Romania in winter?', 'answer', { h: 'dby8y8,1ch2k5x,1t1v7jj' }],
  ['tl', 'prl', 'Thai Letters', 'C', 'guess', 'How many consonants are in the Thai alphabet?', 'answer', { g: 44, unit: '' }],
  ['bk', 'prl', 'Baht Banker', 'C', 'puzzle', 'A coconut costs 60 baht. How many euros is that? Use the rate on the More page, 2 decimals.', 'answer', { calc: 60 }],
  ['lk', 'prl', 'Lizard King', 'B', 'race', 'First to spot a monitor lizard (from a safe distance).', 'photo'],
  ['p2', 'prl', 'Photo of the Day II', 'C', 'vote', 'Everyone shows their best photo of 2 Jan. Vote for the best one that is not your own.', 'photo'],
  ['fb', 'prl', 'Boss: Five Beaches', 'S', 'counter', 'Swim at 5 different beaches in Phuket.', 'photo', { n: 5 }],

  ['lw', 'hom', 'Last Swim', 'D', 'solo', 'One last swim on 7 Jan.', 'photo'],
  ['pm', 'hom', 'Pack Master', 'C', 'solo', 'Pack your own bag for the flight home, nothing forgotten.', 'witness'],
  ['ll', 'hom', 'Lucky Last Spot', 'C', 'race', 'At Phuket airport: first to spot a plane taking off through a window.', 'photo'],

  // Secret missions: hidden until their day
  ['x1', 'tem', 'Tropical Santa', 'C', 'race', 'SECRET: first to spot a Santa or a Christmas tree in Thailand.', 'photo', { secret: '2026-12-24' }],
  ['x2', 'cor', 'Ghost Crab', 'C', 'race', 'SECRET: first to spot a ghost crab on the sand at dusk.', 'photo', { secret: '2026-12-26' }],
  ['x3', 'cor', 'Make Them Laugh', 'C', 'solo', 'SECRET: make each other player laugh at dinner. They confirm.', 'witness', { secret: '2026-12-27' }],
  ['x4', 'prl', 'Coin Collector', 'C', 'solo', 'SECRET: collect one coin of each Thai value: 1, 2, 5 and 10 baht.', 'photo', { secret: '2026-12-30' }],
  ['x5', 'prl', 'First Light 2027', 'A', 'solo', 'SECRET: be awake before 7:00 on 1 Jan to see the first daylight of 2027.', 'photo', { secret: '2027-01-01' }],
  ['x6', 'prl', 'Market Detective', 'C', 'race', 'SECRET: first to find a stall selling something you have never seen before.', 'photo', { secret: '2027-01-03' }],
  ['x7', 'prl', 'Team Photo', 'C', 'solo', 'SECRET: ask a stranger to take a family photo, in English or Thai.', 'photo', { secret: '2027-01-05' }],
].map(([id, ch, name, r, type, task, proof, x]) => ({ id, ch, name, r, type, task, proof, ...(x || {}) }));

// One riddle per day. Answers hashed.
const SCROLLS = {
  '2026-12-22': ['Which country is our airline from today?', '16k0dlb,1pudcqj,1pjg0g2'],
  '2026-12-23': ['What is the capital of Thailand?', '1kd2jt6'],
  '2026-12-24': ['What does "aroy" mean in Thai? (Hint: Thai words page)', 'ey0l8m,174ba4o,dyg04'],
  '2026-12-25': ['How many wheels does a tuk-tuk have?', 'ezvv42,11vp0w3'],
  '2026-12-26': ['What colour are Thai monks\' robes?', 'jc9giz,sprsec,1let6x'],
  '2026-12-27': ['How do you say "water" in Thai?', 'cx2aef,15def6y'],
  '2026-12-28': ['What is Thai money called?', 'l9556w,1dojybt,1sypmvm'],
  '2026-12-29': ['Phuket sits in which sea?', '14gwnov,lahfdy,935m6s,mqpcqh'],
  '2026-12-30': ['Which fruit has a spiky shell and a giant smell?', 'vu97io'],
  '2026-12-31': ['How do you say "Happy New Year" in Thai?', 'bv9oin,886vuo,eoy7pr,1nni6vc'],
  '2027-01-01': ['Thailand counts years 543 ahead of us. Which year starts there today?', '9g4zmn'],
  '2027-01-02': ['How does a boy say "thank you" in Thai?', '12e19z1,18qit1r,4bjj6l,1dzm8rl,1nex463'],
  '2027-01-03': ['I am a lizard that shouts my own name at night: "to-kay!" What am I?', '1rsrptc,1ah87sn,7c6us6'],
  '2027-01-04': ['How many arms does a starfish usually have?', 'dby8y8,1ch2k5x'],
  '2027-01-05': ['What does "phet" mean in Thai?', '1ct6wvd,1yorp3o'],
  '2027-01-06': ['What is the Thai greeting with palms pressed together called?', 'cgcuc4'],
  '2027-01-07': ['What is "elephant" in Thai?', 'kg4qve,1rstqmc'],
  '2027-01-08': ['Which purple fruit is called the "queen of fruits"?', '1a4ohwa'],
};

const SHOP = [
  { id: 'sn', name: 'Snack or ice cream of your choice', cost: 10 },
  { id: 'dj', name: 'DJ: you choose the music for one ride', cost: 10 },
  { id: 'hn', name: 'Puzzle hint from another player', cost: 5 },
  { id: 'ch', name: 'Skip one chore (carrying a bag, tidying up)', cost: 15 },
  { id: 'sm', name: 'Smoke Bomb: hide your score for 24 hours', cost: 15 },
  { id: 'bt', name: '30 min later bedtime, or a 30 min sleep-in', cost: 20 },
  { id: 'di', name: "Choose tonight's dinner place", cost: 25 },
  { id: 'be', name: 'Choose the beach or activity for a free half-day', cost: 30 },
  { id: 've', name: 'Veto one plan item (max one per round)', cost: 50 },
];

const ORES = [
  { name: 'Rookie', xp: 0 },
  { name: 'Scout', xp: 200 },
  { name: 'Explorer', xp: 600 },
  { name: 'Adventurer', xp: 1100 },
  { name: 'Trailblazer', xp: 1700 },
  { name: 'Legend', xp: 2400 },
];

const PHRASES = [
  ['Hello', 'sawasdee krap (boys) / ka (girls)'],
  ['Thank you', 'khop khun krap / ka'],
  ['How much?', 'tao rai?'],
  ['Delicious', 'aroy'],
  ['Not spicy, please', 'mai phet'],
  ['A little spicy', 'phet nit noi'],
  ['Water', 'nam'],
  ['Elephant', 'chang'],
  ['No worries', 'mai pen rai'],
  ['Happy New Year', 'sawasdee pee mai'],
  ['Where is the toilet?', 'hong nam yoo tee nai?'],
  ['Yes / No', 'chai / mai chai'],
  ['1 to 5', 'nueng, song, sam, see, ha'],
  ['6 to 10', 'hok, jet, paet, kao, sip'],
];

// Daily drops: the day each mission unlocks. It then stays open until its season ends.
const DROPS = {
  '2026-12-22': 'bd gh cw tc nf fs sg',
  '2026-12-23': 'gf mg ts bh rn tt gg mr sf ty',
  '2026-12-24': 'hg gd mm tr sh lf x1',
  '2026-12-25': 'rs il sr cc ss tn',
  '2026-12-26': 'mw hh ff hi pd x2',
  '2026-12-27': 'ic bb dw iw x3',
  '2026-12-28': 'gk ee sw js fb',
  '2026-12-29': 'lt sk rp sc',
  '2026-12-30': 'cs bg fe x4',
  '2026-12-31': 'mn sp fy',
  '2027-01-01': 'x5 fm km pb',
  '2027-01-02': 'p2 sa to',
  '2027-01-03': 'me lk du x6',
  '2027-01-04': 'wa ro ls tl',
  '2027-01-05': 'x7 pc tf tv',
  '2027-01-06': 'bk',
  '2027-01-07': 'lw pm ll',
};
// These need more than 3 days, so they stay open all season.
for (const id of ['js', 'fb', 'rp', 'fe']) MISSIONS.find(m => m.id === id).keep = true;
for (const [d, ids] of Object.entries(DROPS)) for (const id of ids.split(' ')) MISSIONS.find(m => m.id === id).day = d;
if (MISSIONS.some(m => !m.day)) console.warn('Missing drop day', MISSIONS.filter(m => !m.day).map(m => m.id));
