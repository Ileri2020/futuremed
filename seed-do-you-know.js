const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const facts = [
  {
    title: "Finish Antibiotics as Directed",
    fact: "Antibiotics help only bacterial infections. Stopping them early or taking extra doses can leave bacteria in the body and contribute to antibiotic resistance.",
    advice: "Use antibiotics exactly as prescribed, and speak with a pharmacist or prescriber before changing or stopping the course.",
    categoryTag: "Antibiotics",
    order: 1,
  },
  {
    title: "Pain Relief Needs the Right Dose",
    fact: "Taking pain-relief medicines more often or in larger amounts than directed can cause serious problems, including stomach bleeding or liver damage.",
    advice: "Check the active ingredient and maximum daily dose, avoid doubling products, and ask a pharmacist if pain persists.",
    categoryTag: "Pain Relief",
    order: 2,
  },
  {
    title: "Check Your Blood Pressure",
    fact: "Many people with high blood pressure have no symptoms, yet uncontrolled pressure can damage the heart, kidneys, brain, and eyes.",
    advice: "Measure consistently, follow prescribed treatment, and keep regular follow-up appointments.",
    categoryTag: "Heart Health",
    order: 3,
  },
  {
    title: "Read Every Medicine Label",
    fact: "Different medicines may contain the same active ingredient. Taking more than one product with that ingredient can result in an accidental overdose.",
    advice: "Compare active ingredients and ask a pharmacist before combining prescription medicines, supplements, or over-the-counter products.",
    categoryTag: "Medication Safety",
    order: 4,
  },
  {
    title: "Never Share Prescription Medicines",
    fact: "A medicine that is safe for one person may be harmful to another because of allergies, age, pregnancy, or other health conditions.",
    advice: "Only use medicines prescribed for you and keep prescription drugs safely out of reach of children.",
    categoryTag: "Safe Use",
    order: 5,
  },
  {
    title: "Water Helps Some Medicines Work Safely",
    fact: "Taking tablets with enough water helps them move through the digestive system and can reduce throat irritation.",
    advice: "Use the amount of fluid recommended on the label unless your clinician has restricted fluids.",
    categoryTag: "Daily Health",
    order: 6,
  },
  {
    title: "Stay Within the Recommended Cough Syrup Dose",
    fact: "Cough and cold syrups may contain several active ingredients. Extra doses can increase drowsiness or cause other adverse effects.",
    advice: "Follow the dosing device and label, avoid use with alcohol, and consult a pharmacist before combining products.",
    categoryTag: "Cold & Flu",
    order: 7,
  },
  {
    title: "Keep Medicines in the Right Place",
    fact: "Heat, humidity, and direct sunlight can reduce the effectiveness of some medicines, and bathrooms are not always suitable storage places.",
    advice: "Store medicines as directed on their packaging and never use a tablet or liquid beyond its expiry date.",
    categoryTag: "Storage",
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
