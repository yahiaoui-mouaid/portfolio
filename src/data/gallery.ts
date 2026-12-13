import { projects, type Link, type Project } from './projects';

export type ExhibitCategory = 'projects' | 'education' | 'certificates';
export type WallSide = 'left' | 'right';

export interface Exhibit {
  id: string;
  /** Two-digit exhibition catalogue number, e.g. "01" */
  number: string;
  side: WallSide;
  /** 0-based position along that wall (0 = nearest entrance) */
  slot: number;
  category: ExhibitCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  year: string;
  badge: string;
  summary: string;
  /** Headline stat or short highlight shown on the frame canvas & drawer */
  stat?: { value: string; label: string };
  /** Accent motif style for procedural canvas artwork */
  artKind: 'video' | 'api' | 'degree-msc' | 'degree-bsc' | 'cert-meta' | 'cert-ibm' | 'cert-imperial';
  /** Visual accent color subtly tinted into the frame artwork */
  accent: string;
  /** Optional media for featured projects */
  video?: string;
  posterSrc?: string;
  /** Optional API endpoint signature for backend projects */
  endpoint?: string;
  /** Project "Who wrote what" breakdown */
  backend?: string[];
  frontend?: string[];
  stack?: string[];
  frontendStack?: string[];
  /** Non-project bullet highlights */
  highlights?: string[];
  tags: string[];
  note?: string;
  /** Direct external links (live demo, GitHub, Coursera verification) */
  links: Link[];
  /** Optional standalone Astro case-study page */
  caseStudyHref?: string;
  /** Issuer or institution name for degrees & certificates */
  institution?: string;
  /** Monogram or emblem text for typographic artwork */
  monogram?: string;
}

const projectVisuals: Record<
  string,
  { year: string; accent: string; artKind: 'video' | 'api' }
> = {
  'avi-conseil': { year: '2025', accent: '#d8b46c', artKind: 'video' },
  boutique: { year: '2025', accent: '#c99f58', artKind: 'video' },
  daim: { year: '2026', accent: '#d4af68', artKind: 'api' },
  techvault: { year: '2025', accent: '#bfa16c', artKind: 'api' },
  'little-lemon': { year: '2025', accent: '#d6a95b', artKind: 'api' },
};

function projectToExhibit(project: Project, index: number): Exhibit {
  const meta = projectVisuals[project.slug] ?? {
    year: '2025',
    accent: '#d4af68',
    artKind: 'api' as const,
  };
  return {
    id: project.slug,
    number: String(index + 1).padStart(2, '0'),
    side: 'left',
    slot: index,
    category: 'projects',
    categoryLabel: 'Project',
    title: project.name,
    subtitle: project.kind,
    year: meta.year,
    badge: project.tag,
    summary: project.summary,
    stat: project.stat,
    artKind: meta.artKind,
    accent: meta.accent,
    video: project.video ? `${project.video}.mp4` : undefined,
    posterSrc: project.poster?.src,
    endpoint: project.endpoint,
    backend: project.backend,
    frontend: project.frontend,
    stack: project.stack,
    frontendStack: project.frontendStack,
    tags: project.stack,
    note: project.note,
    links: project.links,
    caseStudyHref: `/work/${project.slug}/`,
  };
}

const rightWallExhibits: Exhibit[] = [
  {
    id: 'msc-data-science',
    number: '06',
    side: 'right',
    slot: 0,
    category: 'education',
    categoryLabel: 'Education',
    title: 'M.Sc. in Data Science',
    subtitle: 'Master of Science · Graduate Track',
    year: '2026 – 2028',
    badge: 'In Progress',
    institution: 'Currently Enrolled',
    monogram: 'M.Sc',
    summary:
      'Advanced graduate training in machine learning, statistical learning theory, big data processing, and applied data science—building on a rigorous statistical foundation toward production-grade modelling systems.',
    stat: { value: '2026–28', label: 'Graduate specialization in ML & statistical learning' },
    artKind: 'degree-msc',
    accent: '#ddb770',
    highlights: [
      'Machine learning architectures, supervised & unsupervised modelling, and rigorous evaluation.',
      'Statistical learning theory bridging mathematical foundations with real-world datasets.',
      'Big data processing pipelines and scalable applied data science systems.',
    ],
    tags: ['Machine Learning', 'Statistical Learning', 'Big Data', 'Applied Data Science'],
    links: [],
  },
  {
    id: 'bsc-statistics',
    number: '07',
    side: 'right',
    slot: 1,
    category: 'education',
    categoryLabel: 'Education',
    title: 'B.Sc. in Statistics & Data Analysis',
    subtitle: 'Bachelor of Science · Completed',
    year: 'Graduated 2026',
    badge: 'Completed',
    institution: 'Batna 2 University',
    monogram: 'B.Sc',
    summary:
      'Core quantitative degree grounded in probability theory, regression analysis, statistical inference, data visualisation, and computational programming with Python.',
    stat: { value: '2026', label: 'B.Sc. completed in Statistics & Data Analysis' },
    artKind: 'degree-bsc',
    accent: '#cda864',
    highlights: [
      'Probability theory, stochastic reasoning, and mathematical hypothesis testing.',
      'Linear & multivariate regression modelling and diagnostic analysis.',
      'Exploratory data visualisation and statistical computing in Python.',
    ],
    tags: ['Probability', 'Regression', 'Statistical Inference', 'Python'],
    links: [],
  },
  {
    id: 'cert-meta-backend',
    number: '08',
    side: 'right',
    slot: 2,
    category: 'certificates',
    categoryLabel: 'Certificate',
    title: 'Meta Back-End Developer',
    subtitle: 'Professional Certificate · Coursera',
    year: 'Verified',
    badge: 'Verified Credential',
    institution: 'Meta',
    monogram: 'META',
    summary:
      'Industry-recognised back-end engineering track covering Django architecture, RESTful APIs, relational database design, authentication, version control, and production-ready deployment.',
    stat: { value: 'Verified', label: 'Meta Professional Certificate on Coursera' },
    artKind: 'cert-meta',
    accent: '#dfb972',
    highlights: [
      'Full Django & Django REST Framework web and API development.',
      'Relational database modelling, SQL optimization, and secure auth flows.',
      'Git workflows, automated testing, and capstone production architecture (Little Lemon).',
    ],
    tags: ['Django', 'DRF', 'APIs', 'Databases', 'Deployment'],
    links: [
      {
        label: 'Verify credential on Coursera',
        href: 'https://www.coursera.org/account/accomplishments/specialization/H6TZL5518F8Y',
      },
    ],
  },
  {
    id: 'cert-ibm-datascience',
    number: '09',
    side: 'right',
    slot: 3,
    category: 'certificates',
    categoryLabel: 'Certificate',
    title: 'IBM Data Science',
    subtitle: 'Professional Certificate · Coursera',
    year: 'Verified',
    badge: 'Verified Credential',
    institution: 'IBM',
    monogram: 'IBM',
    summary:
      'End-to-end applied data science curriculum spanning Python programming, SQL querying, exploratory data analysis, machine learning pipelines, and interactive data visualisation.',
    stat: { value: 'Verified', label: 'IBM Professional Certificate on Coursera' },
    artKind: 'cert-ibm',
    accent: '#cfb074',
    highlights: [
      'End-to-end data wrangling with pandas, NumPy, and SQL databases.',
      'Predictive modelling, feature engineering, and model evaluation with scikit-learn.',
      'Data storytelling, dashboards, and reproducible analytical notebooks.',
    ],
    tags: ['Python', 'SQL', 'Machine Learning', 'Data Analysis', 'Visualisation'],
    links: [
      {
        label: 'Verify credential on Coursera',
        href: 'https://www.coursera.org/account/accomplishments/specialization/SG3JFYJV6M38',
      },
    ],
  },
  {
    id: 'cert-imperial-math-ml',
    number: '10',
    side: 'right',
    slot: 4,
    category: 'certificates',
    categoryLabel: 'Certificate',
    title: 'Mathematics for Machine Learning',
    subtitle: 'Specialization · Coursera',
    year: 'In Progress',
    badge: 'In Progress',
    institution: 'Imperial College London',
    monogram: 'ICL',
    summary:
      'Foundational mathematical specialization underpinning modern machine learning: linear algebra, multivariate calculus, optimization, and dimensionality reduction via Principal Component Analysis.',
    stat: { value: '3 Courses', label: 'Linear algebra, multivariate calculus & PCA' },
    artKind: 'cert-imperial',
    accent: '#c7a05d',
    highlights: [
      'Linear algebra: vector spaces, eigenvalues, eigenvectors, and matrix decompositions.',
      'Multivariate calculus: gradients, Jacobians, Hessians, and backpropagation math.',
      'Principal Component Analysis (PCA) derived from first statistical principles.',
    ],
    tags: ['Linear Algebra', 'Multivariate Calculus', 'PCA', 'ML Math'],
    note: 'Credential link will be added upon completion.',
    links: [],
  },
];

export const exhibits: Exhibit[] = [
  ...projects.map(projectToExhibit),
  ...rightWallExhibits,
];

export const categoryMeta: { id: 'all' | ExhibitCategory; label: string; count: number }[] = [
  { id: 'all', label: 'All', count: exhibits.length },
  {
    id: 'projects',
    label: 'Projects',
    count: exhibits.filter((e) => e.category === 'projects').length,
  },
  {
    id: 'education',
    label: 'Education',
    count: exhibits.filter((e) => e.category === 'education').length,
  },
  {
    id: 'certificates',
    label: 'Certificates',
    count: exhibits.filter((e) => e.category === 'certificates').length,
  },
];

export const profile = {
  name: 'Mouaid Yahiaoui',
  initials: 'MY',
  role: 'Statistics, Data Science & Back-End Engineering',
  headline: 'I build the back end. AI builds the front end.',
  statement:
    'I hold a bachelor’s degree in statistics and data analysis and I’m now pursuing a master’s in data science. Statistics gave me the instinct to find structure in messy data. Credentials from Meta, IBM, and Imperial College London complement that foundation with hands-on back-end engineering. I’m looking for roles where I can apply statistical modelling, machine learning, and Django back-end systems to real-world problems.',
  leadershipBrief: {
    role: 'Past Computer Science Team Leader',
    org: 'OTC Club, Batna 2 University',
    summary:
      'Previously led the Computer Science track at OTC Club—organising practical sessions, mentoring members on fundamentals, and coordinating a small student team.',
  },
  stats: [
    { value: '5', label: 'Projects shipped, including production client work' },
    { value: '100%', label: 'Front ends directed by me and written by AI', accent: true },
    { value: '3', label: 'Professional credentials from Meta, IBM & Imperial College' },
  ],
  skills: [
    {
      area: 'Statistics & Analytics',
      items: ['Python', 'Statistical Modelling', 'Hypothesis Testing', 'Regression', 'Data Visualisation'],
    },
    {
      area: 'Data Science & ML',
      items: ['scikit-learn', 'pandas', 'NumPy', 'Jupyter', 'Feature Engineering', 'Model Evaluation'],
    },
    {
      area: 'Back-End Engineering',
      items: [
        'Django',
        'Django REST Framework',
        'Djoser',
        'JWT Auth',
        'REST APIs',
        'PostgreSQL',
        'MySQL',
        'Redis',
        'Docker',
        'Caddy',
        'Git',
      ],
    },
    {
      area: 'Working with AI',
      items: ['LLM Prompting', 'AI-Assisted Development', 'Prompt Engineering', 'Directing Coding Agents'],
    },
  ],
  contact: {
    email: 'yahiaouimouaid@gmail.com',
    linkedin: 'https://www.linkedin.com/in/mouaid-yahiaoui-a2bb2b284/',
    github: 'https://github.com/yahiaoui-mouaid',
    availability: 'Open to opportunities in Data Science, Statistical Analysis & Back-End Development',
  },
};
