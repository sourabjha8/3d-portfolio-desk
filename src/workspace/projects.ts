interface Visual {
  src: string;
  alt: string;
}

export interface Project {
  id: string;
  name?: string;
  category?: string;
  kind?: 'Company project' | 'Personal project';
  headline?: string;
  thumbnail?: Visual;
  supporting?: Visual[];
  metrics?: { value: string; label: string }[];
  caseStudyUrl?: string;
}

const images = `${import.meta.env.BASE_URL}projects/`;

export const projects: Project[] = [
  {
    id: 'vitto-money',
    name: 'Vitto Money',
    caseStudyUrl: 'https://sourabjha.framer.website/vitto',
    category: 'Fintech',
    kind: 'Company project',
    headline: 'Simplifying the First Step of Loan Application',
    metrics: [{ value: '+32%', label: 'Early document submissions in the first 20 days after launch' }],
    thumbnail: {
      src: images + 'vitto-money.png',
      alt: 'Three Vitto screens showing an application checklist, the launch screen and application status.',
    },
  },
  {
    id: 'calmify',
    name: 'Calmify',
    caseStudyUrl: 'https://sourabjha.framer.website/calmify',
    category: 'Mental Health',
    headline: 'Designing a Mental Health App That Connects Clinics and Patients',
    kind: 'Personal project',
    metrics: [{ value: '~14 days', label: 'From research to app design' }],
    thumbnail: {
      src: images + 'calmify.png',
      alt: 'Calmify onboarding in light mode beside the AI mental health chat in dark mode.',
    },
  },
  { id: 'blank' },
];
