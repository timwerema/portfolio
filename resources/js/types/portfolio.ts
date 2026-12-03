export type Project = {
    title: string;
    subtitle?: string | null;
    period?: string | null;
    description: string;
    tags: string[];
    url: string | null;
    repo: string | null;
    image: string | null;
    on_resume?: boolean;
    /** Spec rows on the home page: label → value (Type, Built for, Status). */
    spec?: Record<string, string>;
    bullets: string[];
};

export type Service = {
    slug: string;
    icon: 'websites' | 'software' | 'growth' | 'agents';
    title: string;
    description: string;
    points: string[];
    headline: string;
    intro: string;
    for: string[];
    deliverables: { title: string; description: string }[];
    process: { title: string; description: string }[];
    faq: { q: string; a: string }[];
    related_tags: string[];
};

export type Experience = {
    role: string;
    company: string;
    period: string;
    summary: string;
    bullets: string[];
};

export type Education = {
    school: string;
    degree: string;
    period: string;
};

export type Portfolio = {
    name: string;
    first_name: string;
    role: string;
    location: string;
    availability: string | null;
    tagline: string;
    about: string[];
    summary: string;
    resume_url: string | null;
    links: { email?: string | null; github?: string | null; linkedin?: string | null; phone?: string | null };
    education: Education[];
    services: Service[];
    packages: { name: string; label?: string; price: string; summary: string; includes?: string[]; best_for?: string; featured: boolean }[];
    package_notes?: { included: string; not_included: [string, string][]; warranty: string };
    care_plan: { price: string; summary: string };
    stats: { value: string; label: string; note: string }[];
    /** Home page copy for business owners. */
    client: {
        title: string;
        eyebrow: string;
        tagline: string;
        typing: string[];
        facts: [string, string][];
        about: string[];
        about_facts?: [string, string][];
    };
    client_work?: {
        title: string;
        type: string;
        place: string;
        description: string;
        points: string[];
        url: string;
        status: string;
        status_note: string;
        images: { desktop: string; phone: string };
    };
    demos: { title: string; type: string; description: string; url: string; package: string; goal?: string; fictional?: boolean }[];
    skills: Record<string, string[]>;
    projects: Project[];
    experience: Experience[];
};
