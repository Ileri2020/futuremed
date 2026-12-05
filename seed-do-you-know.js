const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const facts = [
  {
    title: "Do you know finishing or misusing antibiotics causes antibiotic resistance?",
    fact: "Using antibiotics without a prescription, taking them for viral illnesses, or not following the prescribed directions can contribute to antibiotic resistance.",
    advice: "Use antibiotics only as prescribed. Ask your prescriber or pharmacist before changing or stopping treatment, and never keep leftovers for another illness.",
    categoryTag: "Antibiotics",
    order: 1,
  },
  {
    title: "Do you know frequent pain-reliever use can trigger stomach ulcers?",
    fact: "NSAID pain relievers such as ibuprofen, diclofenac, and aspirin can irritate the stomach and increase the risk of ulcers or bleeding, especially with higher doses or prolonged use.",
    advice: "Follow the label or prescription and ask a pharmacist before frequent use, particularly if you have a history of ulcers or take blood thinners. Taking a dose with food does not remove all risks.",
    categoryTag: "Pain Relief",
    order: 2,
  },
  {
    title: "Do you know stacking cold medicines with paracetamol risks liver overload?",
    fact: "Some cold, flu, and sinus products contain paracetamol (acetaminophen). Taking them with another paracetamol product can accidentally exceed the dose recommended for you and cause serious liver harm.",
    advice: "Check the active ingredients on every pack and ask a pharmacist before combining products. Follow the label or your prescriber's dosing instructions.",
    categoryTag: "Fever & Cold",
    order: 3,
  },
  {
    title: "Do you know stopping malaria tablets early lets parasites return?",
    fact: "Malaria treatment is selected for the individual and must be taken according to its specific directions. Stopping when you feel better may leave the infection inadequately treated.",
    advice: "Take every dose as prescribed and contact a healthcare professional promptly if you vomit a dose, miss doses, or symptoms continue or worsen.",
    categoryTag: "Malaria Care",
    order: 4,
  },
  {
    title: "Do you know tea, coffee, and milk reduce iron absorption?",
    fact: "Tea and coffee, as well as calcium-rich foods or supplements, can reduce absorption of some oral iron products when taken at the same time.",
    advice: "Follow the product directions or your clinician's advice about timing; ask a pharmacist if iron upsets your stomach or you take other medicines.",
    categoryTag: "Vitamins & Iron",
    order: 5,
  },
  {
    title: "Do you know most opened eye drops expire after 28 days?",
    fact: "The safe period for using eye drops after opening varies by product. The printed expiry date alone may not indicate how long an opened bottle can be used.",
    advice: "Check the leaflet or label for the discard date after opening, write down when you opened the bottle, and do not share eye drops.",
    categoryTag: "Eye Care",
    order: 6,
  },
  {
    title: "Do you know heat and bathroom humidity weaken your medicines?",
    fact: "Some medicines can be affected by heat, moisture, or light, which may reduce their quality before the printed expiry date.",
    advice: "Store each medicine as directed on its label, away from heat and moisture unless the instructions say otherwise.",
    categoryTag: "Medicine Safety",
    order: 7,
  },
  {
    title: "Do you know antibiotics do not cure viral colds or flu?",
    fact: "Colds and flu are caused by viruses, so antibiotics do not treat them or speed recovery. Unnecessary antibiotic use can cause side effects and contribute to resistance.",
    advice: "Ask a pharmacist about suitable symptom relief and seek medical care for severe, persistent, or worsening symptoms.",
    categoryTag: "Cough & Cold",
    order: 8,
  },
];

async function main() {
  for (const fact of facts) {
    await prisma.doYouKnow.upsert({
      where: { title: fact.title },
      update: fact,
      create: fact,
    });
  }
  console.log(`Seeded ${facts.length} Do You Know entries.`);
  console.log(`DoYouKnow records in database: ${await prisma.doYouKnow.count()}`);
}

main()
  .catch((error) => {
    console.error("Failed to seed Do You Know entries:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
