export const SUBJECT_PAGES = [
  { slug: "biology", name: "Biology", tags: ["Biology"], description: "Explore biology diagrams and study visuals for topics such as cells, genetics, plants and human body systems." },
  { slug: "chemistry", name: "Chemistry", tags: ["Chemistry"], description: "Explore chemistry diagrams, reaction mind maps and visual study resources for lessons and revision." },
  { slug: "physics", name: "Physics", tags: ["Physics"], description: "Explore physics diagrams and study visuals covering concepts such as forces, electricity, waves and energy." },
  { slug: "math", name: "Mathematics", tags: ["Mathematics & Statistics", "Mathematics"], description: "Explore mathematics and statistics diagrams, graphs and visual explanations for learning and revision." },
  { slug: "history", name: "History", tags: ["History"], description: "Explore history timelines, mind maps and visual study resources for understanding events and connections." },
  { slug: "geography", name: "Geography", tags: ["Geography"], description: "Explore geography diagrams, illustrations and visual study resources for understanding places and processes." },
  { slug: "anatomy", name: "Anatomy & Health Sciences", tags: ["Anatomy", "Medicine & Health Sciences"], description: "Explore anatomy and health science diagrams and visual study resources for students and educators." },
  { slug: "astronomy", name: "Astronomy", tags: ["Astronomy"], description: "Explore astronomy diagrams and visual study resources for learning about space and the universe." },
];

export function findSubject(slug: string) {
  return SUBJECT_PAGES.find((subject) => subject.slug === slug);
}
