// The example job, so the page can be tried straight away. The English is Ready.gov's power
// outage guide, a public document (https://www.ready.gov/power-outages, read 2026-12-29), and
// the Spanish is its official version (https://www.ready.gov/es/apagones). One number in the
// Spanish was changed here, 48 hours to 72, to show what the checks catch. The volunteers are
// made up. Ready.gov has no part in this site.
import { createJob, layOut, openPieces, sew, setWords, takeBack } from "./job.js";

export const SAMPLE_NOTE = "This example uses a public guide from Ready.gov. The volunteers aren’t real.";

const GUIDE = `Power Outages

Extended power outages may impact the whole community and the economy. A power outage is when the electrical power goes out unexpectedly. A power outage may:
- Disrupt communications, water and transportation.
- Close retail businesses, grocery stores, gas stations, ATMs, banks and other services.
- Cause food spoilage and water contamination.
- Prevent use of medical devices.

Power Outage Tips

- Keep freezers and refrigerators closed.
- Use a generator, but ONLY outdoors and away from windows.
- Do not use a gas stove or oven to heat your home. It increases your risk of carbon monoxide poisoning. Using an oven or stovetop can also increase the risk of fires, burns and could damage the appliance.
- Disconnect appliances and electronics to avoid damage from electrical surges.
- Have alternate plans for refrigerating medicines or using power-dependent medical devices.
- Check with local officials about heating and cooling locations open near you.

How to Protect Yourself During A Power Outage

Go to a community location with power if heat or cold is extreme.

Preparing for a Power Outage

Take an inventory of the items you need that rely on electricity. Plan for batteries and other alternative power sources to meet your needs when the power goes out, such as a portable charger or power bank. Have flashlights for every household member. Determine whether your home phone will work in a power outage and how long battery backup will last.

Know Your Medical Needs

Talk to your medical provider about a power outage plan for medical devices powered by electricity and refrigerated medicines. Find out how long medication can be stored at higher temperatures and get specific guidance for any medications that are critical for life.

Using Appliances During Power Outages

Install carbon monoxide detectors with battery backup in central locations on every level of your home. Avoid carbon monoxide poisoning. Generators, camp stoves or charcoal grills should always be used outdoors and at least 20 feet away from windows. Never use a gas stovetop or oven to heat your home. Turn off or disconnect appliances, equipment, or electronics. Power may return with momentary surges or spikes that can cause damage.

Food Storage

Have enough nonperishable food and water. Keep freezers and refrigerators closed. The refrigerator will keep food cold for about four hours. A full freezer will keep the temperature for about 48 hours. Use coolers with ice if necessary. Monitor temperatures with a thermometer. Throw out food if the temperature is 40 degrees or higher.

Generator Safety

Generators can be helpful when the power goes out. It is important to know how use them safely to prevent carbon monoxide (CO) poisoning and other hazards.
- Generators and fuel should always be used outdoors and at least 20 feet away from windows, doors and attached garages.
- Install working carbon monoxide detectors on every level of your home. Carbon monoxide is a colorless, odorless gas that can kill you, your family and pets.
- Keep the generator dry and protected from rain or flooding. Touching a wet generator or devices connected to one can cause electrical shock.
- Always connect the generator to appliances with heavy-duty extension cords.
- Let the generator cool before refueling. Fuel spilled on hot engine parts can ignite.
- Follow manufacturer’s instructions carefully.

Returning After A Power Outage

- When in doubt, throw it out! Throw away any food that has been exposed to temperatures 40 degrees or higher for two hours or more, or that has an unusual odor, color or texture.
- If the power is out for more than a day, discard any medication that should be refrigerated, unless the drug’s label says otherwise. Consult your doctor or pharmacist immediately for a new supply.`;

// Blocks: b1 b2 what an outage is, b3 b4 tips, b5 b6 extreme heat or cold, b7 b8 preparing,
// b9 b10 medical needs, b11 b12 appliances, b13 b14 food storage, b15 b16 generators,
// b17 b18 afterwards.
const GUIDE_CUT = [
  { title: "What an outage can do", blocks: ["b1", "b2", "b5", "b6"], note: "" },
  { title: "Food, during and after", blocks: ["b13", "b14", "b17", "b18"], note: "People will use this to decide what is safe to eat. Check each number twice." },
  { title: "Quick tips", blocks: ["b3", "b4"], note: "Write these so they are easy to read in a hurry." },
  { title: "Using a generator safely", blocks: ["b15", "b16"], note: "The distance from windows matters most here. Keep it in feet, as in the original." },
  { title: "Medicines and getting ready", blocks: ["b7", "b8", "b9", "b10"], note: "" },
  { title: "Stoves, grills and appliances", blocks: ["b11", "b12"], note: "Be careful with “never” and “always”. They keep people safe." },
];

const GUIDE_WORDS = [
  { term: "carbon monoxide", use: "monóxido de carbono" },
  { term: "generator", use: "generador" },
  { term: "freezer", use: "congelador" },
  { term: "refrigerator", use: "refrigerador" },
  { term: "medical devices", use: "dispositivos médicos" },
  { term: "flashlights", use: "linternas" },
];

const GUIDE_BACK = {
  p1: {
    b1: "Apagones",
    b2: `Los apagones prolongados pueden afectar a toda la comunidad y la economía. Un apagón es cuando la energía eléctrica se corta inesperadamente. Un apagón puede:
- Interrumpir las comunicaciones, el servicio de agua potable y transporte.
- Cerrar locales comerciales, supermercados, gasolineras, cajeros automáticos, bancos y otros servicios.
- Causar el desperdicio de alimentos y la contaminación del agua.
- Impedir el uso de dispositivos médicos.`,
    b5: "Cómo protegerse durante un apagón",
    b6: "Vaya a un lugar de la comunidad que tenga electricidad si el calor o el frío es extremo.",
  },
  p2: {
    b13: "Almacenamiento de alimentos",
    // Ready.gov says 48 hours. This is the changed number.
    b14: "Tenga suficiente comida no perecedera y agua. Mantenga los congeladores y refrigeradores cerrados. El refrigerador mantendrá los alimentos fríos durante unas cuatro horas. Un congelador lleno mantendrá la temperatura durante unas 72 horas. Use hieleras portátiles con hielo si es necesario. Monitoree la temperatura con un termómetro. Deseche los alimentos si la temperatura llega a 40 grados Fahrenheit o más.",
    b17: "Regresando después de un apagón",
    b18: `- Cuando tenga duda, ¡deséchelo! Deseche cualquier alimento que haya estado expuesto a temperaturas de 40 grados Fahrenheit o más durante dos horas o más, o que tenga un olor, color o textura inusual.
- Si no hay electricidad durante más de un día, deseche cualquier medicamento que deba refrigerarse, a menos que la etiqueta del medicamento indique lo contrario. Consulte a su médico o farmacéutico inmediatamente para obtener un nuevo suministro.`,
  },
  p5: {
    b7: "Cómo prepararse para un apagón",
    b8: "Haga un inventario de los artículos necesarios que dependen de la electricidad. Tenga baterías y otras fuentes alternativas de energía para satisfacer sus necesidades cuando se interrumpa el servicio de energía eléctrica, como un cargador portátil o una batería auxiliar. Tenga linternas para cada miembro del hogar. Determine si su teléfono residencial funcionará en un apagón y cuánto durará la batería auxiliar.",
    b9: "Conozca sus necesidades médicas",
    b10: "Hable con su proveedor de servicios de salud sobre un plan ante apagones para dispositivos médicos que funcionan con electricidad, y medicamentos refrigerados. Verifique por cuánto tiempo se pueden almacenar los medicamentos a temperaturas más altas y obtenga orientación específica para cualquier medicamento que sea de soporte vital.",
  },
};

/** The guide before anyone has cut it, for trying the cut yourself. */
export const FRESH_GUIDE = { title: "Power outage guide in Spanish", org: "", replyTo: "", kind: "translate", language: "Spanish", text: GUIDE };

function must(result) {
  if (!result.ok) throw new Error(`The example job is broken: ${result.reason}`);
  return result;
}

/** The guide halfway done: one piece approved, two back, three still out. */
export function guideJob() {
  const id = "example-guide";
  const token = (piece) => `sample-${id}-${piece}`;
  let { job } = must(createJob({ ...FRESH_GUIDE, id, org: "an example organization" }));
  job = must(layOut(job, { pieces: GUIDE_CUT })).job;
  job = must(setWords(job, GUIDE_WORDS)).job;
  job = must(openPieces(job)).job;
  // Fixed secrets, so the example pieces on the kit's page (kit/index.html) fit this job.
  job = { ...job, sample: true, pieces: job.pieces.map((piece) => ({ ...piece, token: token(piece.id) })) };
  for (const [piece, answers] of Object.entries(GUIDE_BACK)) {
    job = must(takeBack(job, {
      v: 1,
      job: id,
      piece,
      token: token(piece),
      by: "a made-up volunteer",
      answers: Object.entries(answers).map(([block, text]) => ({ block, text })),
    })).job;
  }
  return must(sew(job, "p1")).job;
}
