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
    category: 'Finance',
    tags: ['Mobile app'],
    description: 'Track a loan application and calculate monthly instalments.',
    thumbnail: {
      src: images + 'vitto-money.png',
      alt: 'Three Vitto screens showing an application checklist, the launch screen and application status.',
    },
  },
  {
    id: 'calmify',
    name: 'Calmify',
    category: 'Mental health',
    tags: ['Mobile app'],
    description: 'Connect with a clinic and use AI chat in light or dark mode.',
    thumbnail: {
      src: images + 'calmify.png',
      alt: 'Calmify onboarding in light mode beside the AI mental health chat in dark mode.',
    },
  },
  { id: 'blank' },
];
