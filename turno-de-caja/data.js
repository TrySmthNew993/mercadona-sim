/* =========================================================
   Static game data — products, ranks, upgrades, customers
   ========================================================= */

const GAME_VERSION = 1;
const SAVE_KEY = "mercadona_turno_save_v1";
const STARTING_MONEY = 35;
const SHOP_COST = 200;
const OWNER_RENT = 8;
const OWNER_HELPER_COST = 110;
const OWNER_HELPER_WAGE = 6;
const OWNER_GOAL_SHIFTS = 3;
const OWNER_GOAL_PROFIT = 160;
const MANAGER_GOAL_SHIFTS = 3;
const MANAGER_GOAL_RATING = 4.0;

const PRODUCTS = [
  { id: "leche", name: "Leche Hacendado", emoji: "🥛", price: 1.09 },
  { id: "pan", name: "Pan de molde", emoji: "🍞", price: 1.45 },
  { id: "huevos", name: "Huevos frescos", emoji: "🥚", price: 2.3 },
  { id: "platanos", name: "Plátanos", emoji: "🍌", price: 1.85 },
  { id: "aceite", name: "Aceite de oliva", emoji: "🫒", price: 5.4 },
  { id: "arroz", name: "Arroz redondo", emoji: "🍚", price: 1.3 },
  { id: "atun", name: "Atún claro", emoji: "🐟", price: 1.2 },
  { id: "tomates", name: "Tomates", emoji: "🍅", price: 1.49 },
  { id: "jamon", name: "Jamón serrano", emoji: "🥓", price: 3.9 },
  { id: "yogur", name: "Yogur natural", emoji: "🥣", price: 1.15 },
  { id: "chocolate", name: "Chocolate", emoji: "🍫", price: 1.35 },
  { id: "detergente", name: "Detergente", emoji: "🧴", price: 3.45 },
  { id: "cerveza", name: "Cerveza", emoji: "🍺", price: 1.1 },
  { id: "vino", name: "Vino tinto", emoji: "🍷", price: 2.8 },
  { id: "helado", name: "Helado", emoji: "🍦", price: 2.5 },
  { id: "panales", name: "Pañales", emoji: "👶", price: 7.1 },
  { id: "croquetas", name: "Croquetas", emoji: "🍤", price: 2.95 },
  { id: "gazpacho", name: "Gazpacho", emoji: "🥤", price: 1.75 },
  { id: "queso", name: "Queso curado", emoji: "🧀", price: 4.2 },
  { id: "galletas", name: "Galletas", emoji: "🍪", price: 1.6 },
  { id: "aguacate", name: "Aguacate", emoji: "🥑", price: 2.35 },
  { id: "cafe", name: "Café molido", emoji: "☕", price: 3.15 }
];

const RANKS = [
  { name: "Cajero en Prácticas", short: "Trainee", salary: 30, xp: 0 },
  { name: "Cajero", short: "Cashier", salary: 36, xp: 140 },
  { name: "Cajero Senior", short: "Senior cashier", salary: 42, xp: 380 },
  { name: "Jefe de Turno", short: "Shift leader", salary: 50, xp: 720 },
  { name: "Subgerente", short: "Assistant manager", salary: 65, xp: 1150 },
  { name: "Gerente de Tienda", short: "Store manager", salary: 85, xp: 1700 },
  { name: "Directora Regional", short: "Regional director", salary: 120, xp: 2500 }
];

const CHECKOUT_UPGRADES = [
  {
    id: "scanner",
    icon: "⚡",
    name: "Turbo scanner",
    desc: "Snappier, smoother scanning.",
    cost: 65
  },
  {
    id: "mat",
    icon: "🧘",
    name: "Comfy mat",
    desc: "+12% patience for every customer.",
    cost: 75
  },
  {
    id: "smile",
    icon: "😊",
    name: "Signature smile",
    desc: "+25% customer tips.",
    cost: 95
  },
  {
    id: "terminal",
    icon: "💳",
    name: "Quiet terminal",
    desc: "Card payments clear faster.",
    cost: 90
  },
  {
    id: "coffee",
    icon: "☕",
    name: "Staff coffee",
    desc: "+10% XP from every shift.",
    cost: 105
  },
  {
    id: "bags",
    icon: "🛍️",
    name: "Fancy bags",
    desc: "+€0.20 tip on every basket.",
    cost: 85
  }
];

const SHOP_UPGRADES = [
  {
    id: "facade",
    icon: "🎨",
    name: "Fresh façade",
    desc: "+12% patience at your shop.",
    cost: 80
  },
  {
    id: "supplier",
    icon: "🚚",
    name: "Local supplier",
    desc: "−10% wholesale costs.",
    cost: 100
  },
  {
    id: "coffeeCorner",
    icon: "🥐",
    name: "Coffee corner",
    desc: "+1 item in every basket.",
    cost: 120
  },
  {
    id: "neon",
    icon: "🪧",
    name: "Neon sign",
    desc: "+1 customer & +20% tips.",
    cost: 140
  }
];

const CUSTOMER_TYPES = [
  {
    id: "regular",
    name: "Lucía",
    emoji: "👩🏽‍🦱",
    tag: "Regular",
    patience: 1,
    tip: 1,
    items: 0,
    pay: null,
    weight: 22,
    speech: ["“¡Hola! ¿Qué tal el día?”", "“Otra vez por aquí. No me juzgues.”"]
  },
  {
    id: "hurry",
    name: "Martín",
    emoji: "🧑🏻‍💼",
    tag: "In a hurry",
    patience: 0.73,
    tip: 0.9,
    items: -1,
    pay: "card",
    weight: 17,
    speech: ["“Tengo el coche en doble fila.”", "“Cuanto antes, mejor. Gracias.”"]
  },
  {
    id: "grandma",
    name: "Rosa",
    emoji: "👵🏻",
    tag: "Neighbour",
    patience: 1.25,
    tip: 1.35,
    items: 0,
    pay: "cash",
    weight: 17,
    speech: ["“Hola, cariño. Sin prisa.”", "“Qué buen día, ¿verdad?”"]
  },
  {
    id: "family",
    name: "Familia Vidal",
    emoji: "👨‍👩‍👧‍👦",
    tag: "Big shop",
    patience: 1.1,
    tip: 0.85,
    items: 2,
    pay: "card",
    weight: 12,
    speech: ["“La compra de la semana. Ánimo.”", "“Los niños tienen hambre. Yo también.”"]
  },
  {
    id: "tourist",
    name: "Mika",
    emoji: "🧑🏼‍🦱",
    tag: "Tourist",
    patience: 1.15,
    tip: 1.12,
    items: 0,
    pay: "card",
    weight: 10,
    speech: ["“Do you speak English? No? Vale.”", "“Mercadona is... an experience.”"]
  },
  {
    id: "student",
    name: "Dani",
    emoji: "🧑🏻‍🎓",
    tag: "Student",
    patience: 0.88,
    tip: 1,
    items: 0,
    pay: "mobile",
    weight: 10,
    speech: ["“¿Puedo pagar con el móvil?”", "“Vengo por el arroz. Y el chocolate.”"]
  },
  {
    id: "worker",
    name: "Paco",
    emoji: "👷🏽",
    tag: "Works next door",
    patience: 1.08,
    tip: 1.15,
    items: 1,
    pay: "cash",
    weight: 9,
    speech: ["“Un café y a la obra. Como siempre.”", "“Hoy invito yo. Bueno, no.”"]
  },
  {
    id: "newparent",
    name: "Irene",
    emoji: "👩🏼",
    tag: "New parent",
    patience: 0.82,
    tip: 1.22,
    items: 1,
    pay: null,
    weight: 8,
    speech: ["“Perdona, el bebé está en la guardería.”", "“¿Tienen bolsas dobles? Mejor tres.”"]
  },
  {
    id: "influencer",
    name: "Noa",
    emoji: "🧑🏻‍🎤",
    tag: "Foodie",
    patience: 0.9,
    tip: 1.7,
    items: 0,
    pay: "mobile",
    weight: 5,
    speech: ["“Esto va para mi canal. Sonríe.”", "“La caja tiene mucho potencial aesthetic.”"]
  },
  {
    id: "mystery",
    name: "???",
    emoji: "🕵️",
    tag: "Mystery shopper",
    patience: 0.86,
    tip: 2,
    items: 1,
    pay: "card",
    weight: 4,
    rare: true,
    minShifts: 2,
    speech: ["“Solo estoy revisando el servicio. Sin presión.”", "“La sonrisa también cuenta. Tenga.”"]
  }
];

const HANDBOOK_TIPS = [
  {
    title: "Build a combo",
    text: "Scan items quickly, one after another. A hot combo means better tips and a happier queue. Never rush the eggs."
  },
  {
    title: "Watch the face",
    text: "The patience bar turns amber around half-full and red near the bottom. If it empties, the customer walks out — and your rating feels it."
  },
  {
    title: "Count the change",
    text: "Cash customers hand over a note. Pick the exact change from three options. Mistakes make the queue sigh, and sighs cost patience."
  },
  {
    title: "Let Paco help",
    text: "On the management track, Paco will scan the odd item for you. At your own shop, Loli does the same — if you can afford her coffee."
  },
  {
    title: "Your savings matter",
    text: "Upgrades are tempting, but every euro counts if you want to open Tía Manoli's old corner shop. The envelope doesn't wait forever."
  }
];

const PAY_METHODS = {
  cash: { icon: "💵", label: "Cash" },
  card: { icon: "💳", label: "Card" },
  mobile: { icon: "📱", label: "Mobile" }
};

const WEEKDAYS = ["LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO", "DOMINGO"];

const CASHIER_MOOD_LINES = {
  high: [
    "“Qué bien organizado todo.”",
    "“Así da gusto.”",
    "“Qué rapidez, gracias.”"
  ],
  mid: [
    "“Sin prisa, cuando puedas.”",
    "“Voy mirando el móvil.”",
    "“¿Falta mucho?”"
  ],
  low: [
    "“Perdona, tengo el coche en doble fila...”",
    "“Voy a llegar tarde...”",
    "“¿Queda mucho?”"
  ],
  critical: [
    "“Me voy a ir, de verdad.”",
    "“Esto es un poco desastre.”",
    "“Tengo una cita, por favor.”"
  ]
};

const TIP_LINES = [
  "Scan the belt before you charge. The button stays asleep until the basket is empty.",
  "Fast scans build your combo. Payment mistakes reset the mood, not the sale.",
  "Cash change is picked for you — read the note and choose carefully.",
  "Once you press Charge, the customer's patience pauses. Take a breath.",
  "Every shift builds XP. XP builds ranks. Ranks build better pay.",
  "At four shifts, Carmen will offer you a career crossroad.",
  "Owners keep the whole till — but pay rent, wholesale and wages.",
  "A mystery shopper's five-star review is worth bragging about."
];

const NOTICE_QUOTES = [
  {
    title: "A note from Carmen",
    text: "“The scanner beeps, you smile. That's the whole job. The rest is confidence.”",
    signature: "— Carmen, store manager"
  },
  {
    title: "Carmen's little rules",
    text: "“Rule one: the customer is not always right. Rule two: they still get the receipt.”",
    signature: "— Carmen, store manager"
  },
  {
    title: "Pinned to the board",
    text: "“If the belt is full and the queue is long, breathe. Then scan faster.”",
    signature: "— A hastily written note"
  },
  {
    title: "Head office memo",
    text: "“Smiles are free. Please use sparingly on difficult customers.”",
    signature: "— La dirección"
  },
  {
    title: "From Tía Manoli",
    text: "“A shop is just four walls and a bell — until the neighbours start calling it theirs.”",
    signature: "— Tía Manoli"
  }
];
