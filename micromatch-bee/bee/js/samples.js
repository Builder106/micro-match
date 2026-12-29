// Two sample jobs, so the page can be tried straight away. Larkmoor, the Welcome Table,
// its people, addresses and phone numbers are made up (555 numbers and example.org).
// The Spanish and the returned pieces are sample text too.
import { createJob, layOut, openPieces, sew, setWords, takeBack } from "./job.js";

const GUIDE = `Welcome to the Welcome Table

The Welcome Table is a free supper for anyone in Larkmoor. You do not need to sign up, show a card or explain why you came. Come alone, bring your family, or bring a neighbor who could use an evening out. We have been cooking together since 2011, and most of the people who serve the food first came here to eat it.

When and where

We serve supper every Tuesday and Thursday from 5:30 to 7:00 in the evening. Doors open at 5:00. We are in the lower hall of the old Larkmoor library, 48 Mill Street. The entrance with the blue door on Alder Lane has no steps, and the lift inside goes down to the hall. The number 12 bus stops at Mill Street, and the last one leaves at 8:15.

What we serve

There is always a hot main dish, a dish with no meat, bread, fruit and something sweet. Each dish has a card that lists what is in it. If you have an allergy, speak to the person wearing a yellow apron before you take a plate. They know what went into every pot, and they can make you a plain meal in a clean pan. We do not serve alcohol, and nothing we cook has peanuts in it.

Take-home boxes

After 6:45 we pack what is left into take-home boxes. You can take one box for each person in your household, including people who stayed at home. Boxes keep for 2 days in the fridge. Please write the day on the lid with the pens on the table. If you do not have a fridge or a stove, ask for a dry box, which has food you can eat without cooking.

Children

Children are welcome, and there is a quiet corner with books and crayons beside the kitchen. An adult who came with them needs to stay in the hall. High chairs are stacked near the piano. If your baby needs a bottle warmed, bring it to the kitchen window. On the first Thursday of the month, two teachers from the primary school help with homework from 5:15 until supper starts.

Help with other things

On Tuesdays, a nurse from the Harbor Clinic sits at the round table from 5:30 to 6:30. She can check blood pressure, look at a cut or a rash, and help you make an appointment. It is free, and she does not ask about insurance or papers. Beside her is the legal help table, which can read a letter with you, such as a notice from your landlord. They cannot go to court for you, but they know who can.

If you want to lend a hand

Everyone who eats is welcome to help, and nobody has to. We need people to chop vegetables from 3:00, to serve from 5:00 and to wash up until 8:00. You can come for half an hour or for the whole evening. Tell the person at the door, and they will give you an apron. If you are under 16, please come with an adult. We wash our hands first, we taste with a clean spoon, and we never lift a full pot alone.

How to reach us

Call 555-0148 between 10:00 and 2:00 on weekdays, or write to table@larkmoor.example.org. If you leave a message, tell us which language you prefer, and someone will call back within 2 days. If snow closes the primary school, the supper is closed too, and we put a note on the blue door.

Our promise to you

Nobody here will ask where you are from or whether you have papers. We do not take photographs of guests, and we do not share your name with anyone. If something at the table made you feel unwelcome, please tell Ines, who runs the kitchen, or call us. We want to hear it, and we will put it right.`;

// Blocks: b1 b2 welcome, b3 b4 when, b5 b6 food, b7 b8 boxes, b9 b10 children,
// b11 b12 help, b13 b14 lend a hand, b15 b16 reach us, b17 b18 promise.
const GUIDE_CUT = [
  { title: "Welcome, and our promise", blocks: ["b1", "b2", "b17", "b18"], note: "These two parts set the tone. Use the warm, informal “tú”, as if speaking to a neighbor." },
  { title: "When, where and the bus", blocks: ["b3", "b4"], note: "Times and the address matter most here. Keep street names in English, because the signs are." },
  { title: "Food and allergies", blocks: ["b5", "b6"], note: "Someone with an allergy will rely on this. If a phrase could be read two ways, choose the plainer one." },
  { title: "Take-home boxes and children", blocks: ["b7", "b8", "b9", "b10"], note: "" },
  { title: "The nurse and the legal table", blocks: ["b11", "b12"], note: "Read the last sentence twice. They can’t go to court, but they know who can." },
  { title: "Lending a hand, and reaching us", blocks: ["b13", "b14", "b15", "b16"], note: "" },
];

const GUIDE_WORDS = [
  { term: "Welcome Table", use: "Mesa de Bienvenida" },
  { term: "supper", use: "cena" },
  { term: "take-home boxes", use: "cajas para llevar" },
  { term: "yellow apron", use: "delantal amarillo" },
  { term: "blue door", use: "puerta azul" },
  { term: "legal help table", use: "mesa de ayuda legal" },
  { term: "Harbor Clinic", use: "Harbor Clinic" },
];

const GUIDE_BACK = {
  p1: {
    by: "Marisol (sample)",
    answers: {
      b1: "Bienvenidos a la Mesa de Bienvenida",
      b2: "La Mesa de Bienvenida es una cena gratuita para todas las personas de Larkmoor. No necesitas inscribirte, mostrar una tarjeta ni explicar por qué viniste. Ven solo, trae a tu familia o trae a un vecino a quien le vendría bien salir una noche. Cocinamos juntos desde 2011, y la mayoría de quienes sirven la comida vinieron primero a comer.",
      b17: "Nuestra promesa",
      b18: "Aquí nadie te preguntará de dónde eres ni si tienes papeles. No tomamos fotos de los invitados y no compartimos tu nombre con nadie. Si algo en la mesa te hizo sentir que no eras bienvenido, díselo a Ines, que dirige la cocina, o llámanos. Queremos saberlo y lo vamos a corregir.",
    },
  },
  p2: {
    by: "Teo (sample)",
    answers: {
      b3: "Cuándo y dónde",
      b4: "Servimos la cena todos los martes y jueves de 5:30 a 7:00 de la tarde. Abrimos a las 5:00. Estamos en la sala de abajo de la antigua biblioteca de Larkmoor, 48 Mill Street. La entrada de la puerta azul en Alder Lane no tiene escalones, y el ascensor baja hasta la sala. El autobús número 12 para en Mill Street, y el último sale a las 8:45.",
    },
  },
  p5: {
    by: "Lucía (sample)",
    answers: {
      b11: "Ayuda con otras cosas",
      b12: "Los martes, una enfermera de Harbor Clinic se sienta en la mesa redonda de 5:30 a 6:30. Puede tomarte la presión, revisar una herida o un sarpullido y ayudarte a pedir una cita. Es gratis, y no pregunta por seguro médico ni papeles. A su lado está la mesa de ayuda legal, donde pueden leer una carta contigo, como un aviso del dueño de tu vivienda. No pueden ir a la corte por ti, pero saben quién puede.",
    },
  },
};

const PLACES = `Harbor Clinic, walk-in nurse, 14 Quay Road, 555-0112, Monday to Friday 9 to 4
Larkmoor Food Shelf, 3 Chapel Row, 555-0119, Wednesday and Saturday 10 to 1
Night shelter at St. Brannock’s hall, 555-0123, opens 8 pm from November to March
Tenants’ advice line, 555-0127, Tuesday 1 to 5
Free English classes, old library upstairs room, 555-0131, Monday and Wednesday 6 pm
Larkmoor Bike Kitchen, 22 Alder Lane, 555-0134, Saturday 11 to 3
Warm coat closet, primary school side door, 555-0136, Friday 2 to 4
Help with heating bills, town hall desk 4, 555-0139, weekdays 9 to 12
Grandparents’ coffee, 9 Mill Street, 555-0142, Thursday 10 am
Baby supplies cupboard, Harbor Clinic back room, 555-0145, ask for Dee
Free tax help, old library, 555-0151, February to April by appointment
Rides to medical visits, 555-0154, call two days before
Larkmoor job board, 31 Mill Street, 555-0157, open daily
Dog and cat food bank, 6 Quay Road, 555-0160, last Sunday of the month
Repair morning, lower hall, 48 Mill Street, 555-0163, second Saturday 10 to 12`;

const PLACES_CUT = [
  { title: "Health, food and shelter", blocks: ["b1", "b2", "b3", "b7", "b10"], note: "Call on a weekday before 4, when the clinic is open. The night shelter answers only in the evening." },
  { title: "Advice, bills and work", blocks: ["b4", "b8", "b11", "b12", "b13"], note: "The advice line answers on Tuesday from 1 to 5. The rest are open on weekday mornings." },
  { title: "Classes and get-togethers", blocks: ["b5", "b6", "b9", "b14", "b15"], note: "Volunteers run most of these, so leave a message if nobody answers." },
];

function must(result) {
  if (!result.ok) throw new Error(`A sample job is broken: ${result.reason}`);
  return result;
}

/** Give sample pieces fixed secrets, so links made on the sample partner site fit this job. */
function fixTokens(job) {
  return { ...job, sample: true, pieces: job.pieces.map((piece) => ({ ...piece, token: `sample-${job.id}-${piece.id}` })) };
}

/** The Welcome Table's guide, halfway done: one piece sewn, two back, three still out. */
export function guideJob() {
  let { job } = must(createJob({
    id: "sample-guide",
    title: "Welcome Table guide in Spanish",
    org: "The Welcome Table (sample)",
    replyTo: "table@larkmoor.example.org",
    kind: "translate",
    language: "Spanish",
    text: GUIDE,
  }));
  job = must(layOut(job, { pieces: GUIDE_CUT })).job;
  job = must(setWords(job, GUIDE_WORDS)).job;
  job = fixTokens(must(openPieces(job)).job);
  for (const [piece, { by, answers }] of Object.entries(GUIDE_BACK)) {
    job = must(takeBack(job, {
      v: 1,
      job: job.id,
      piece,
      token: `sample-${job.id}-${piece}`,
      by,
      answers: Object.entries(answers).map(([block, text]) => ({ block, text })),
    })).job;
  }
  return must(sew(job, "p1")).job;
}

/** A list of local places to phone, with every piece open. */
export function placesJob() {
  const { job } = must(createJob({
    id: "sample-places",
    title: "Check our list of local help",
    org: "The Welcome Table (sample)",
    replyTo: "table@larkmoor.example.org",
    kind: "check",
    text: PLACES,
  }));
  return fixTokens(must(openPieces(must(layOut(job, { pieces: PLACES_CUT })).job)).job);
}

/** The same guide before anyone has cut it, for trying the cut yourself. */
export const FRESH_GUIDE = { title: "Welcome Table guide in Spanish", org: "The Welcome Table (sample)", replyTo: "table@larkmoor.example.org", kind: "translate", language: "Spanish", text: GUIDE };
