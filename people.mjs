// The six demo people. All of them are made up. No two of them can swap directly, which is
// tested in tests/loop.test.mjs: every deal here needs a loop. Zara, Mei and Tomas know only
// Bilal, Hana and Omar, and the other way round, so two web addresses are enough for every
// friendship to cross from one site to another.
export const PEOPLE = [
  {
    slug: "zara", name: "Zara", color: "#ff6f4e",
    about: "Third-year maths. My calculus textbook has done its job.",
    gives: [
      { id: "calculus-book", title: "a calculus textbook", tag: "calculus-textbook", art: "book", note: "Second edition, a few pencil notes in chapter 4." },
      { id: "proofreading", title: "a sharp eye for essays", tag: "proofreading", art: "pencil", note: "Up to 2,000 words, back in two days." },
    ],
    needs: [{ id: "guitar", title: "guitar lessons", tag: "guitar-lessons", art: "guitar" }],
    knows: ["bilal", "hana"],
  },
  {
    slug: "bilal", name: "Bilal", color: "#ffc629",
    about: "Mechanical engineering. I fix bikes in the hostel corridor.",
    gives: [{ id: "bike-repair", title: "a bike repair", tag: "bike-repair", art: "bike", note: "Punctures, brakes and gears. You bring the parts." }],
    needs: [{ id: "calculus", title: "a calculus textbook", tag: "calculus-textbook", art: "book" }],
    knows: ["zara", "mei"],
  },
  {
    slug: "mei", name: "Mei", color: "#4fcfa6",
    about: "Music and physics. My bike has made a clicking sound since September.",
    gives: [{ id: "guitar-lessons", title: "guitar lessons", tag: "guitar-lessons", art: "guitar", note: "Four evenings, beginners welcome." }],
    needs: [
      { id: "bike", title: "a bike repair", tag: "bike-repair", art: "bike" },
      { id: "spanish", title: "Spanish practice", tag: "spanish-practice", art: "speech" },
    ],
    knows: ["bilal", "omar"],
  },
  {
    slug: "hana", name: "Hana", color: "#ff9ecb",
    about: "Design. I own one good camera and one bad bike.",
    gives: [{ id: "portraits", title: "a portrait photo", tag: "portrait-photo", art: "camera", note: "Good enough for a CV. Twenty minutes by the library." }],
    needs: [
      { id: "bike", title: "a bike repair", tag: "bike-repair", art: "bike" },
      { id: "calculus", title: "a calculus textbook", tag: "calculus-textbook", art: "book" },
    ],
    knows: ["zara", "tomas"],
  },
  {
    slug: "tomas", name: "Tomas", color: "#79b4ff",
    about: "Economics. Job applications are open and my only photo is from a wedding.",
    gives: [{ id: "guitar-basics", title: "guitar lessons", tag: "guitar-lessons", art: "guitar", note: "Weekends. I can lend you a guitar too." }],
    needs: [{ id: "photo", title: "a portrait photo", tag: "portrait-photo", art: "camera" }],
    knows: ["hana", "omar"],
  },
  {
    slug: "omar", name: "Omar", color: "#b9a2ff",
    about: "Exchange student from Seville. I talk a lot, so you will learn a lot.",
    gives: [{ id: "spanish-talk", title: "Spanish practice", tag: "spanish-practice", art: "speech", note: "One hour over tea, every week in January." }],
    // On purpose in plain words, with no tag. Code cannot match this; a person or an agent can.
    needs: [{ id: "letters", title: "somebody to stop my cover letters sounding like a robot", art: "pencil" }],
    knows: ["mei", "tomas"],
  },
];
