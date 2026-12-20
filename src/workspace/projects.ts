interface Visual {
  src: string;
  alt: string;
}

export interface Project {
  id: string;
  name?: string;
  category?: string;
  tags?: string[];
  headline?: string;
  description?: string;
  thumbnail?: Visual;
  supporting?: Visual[];
  metrics?: { value: string; label: string }[];
  role?: string;
  contribution?: string;
  caseStudyUrl?: string;
}

const images = `${import.meta.env.BASE_URL}projects/`;

export const projects: Project[] = [
  {
    id: 'vitto-money',
    name: 'Vitto Money',
    caseStudyUrl: 'https://sourabjha.framer.website/vitto',
    category: 'Finance',
    description: 'Helping borrowers see what they need to apply for a loan.',
    thumbnail: {
      src: images + 'vitto-money.png',
      alt: 'Three Vitto screens showing an application checklist, the launch screen and application status.',
    },
  },
  {
    id: 'calmify',
    name: 'Calmify',
    caseStudyUrl: 'https://sourabjha.framer.website/calmify',
    category: 'Mental health',
    description: 'Keeping patients connected to their clinic between visits.',
    thumbnail: {
      src: images + 'calmify.png',
      alt: 'Calmify onboarding in light mode beside the AI mental health chat in dark mode.',
    },
  },
  { id: 'blank' },
];
