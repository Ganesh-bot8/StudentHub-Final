const INDIA_LOCATION_KEYWORDS = [
    'india',
    'bengaluru',
    'bangalore',
    'hyderabad',
    'pune',
    'mumbai',
    'delhi',
    'ncr',
    'gurgaon',
    'gurugram',
    'noida',
    'chennai',
    'kolkata',
    'ahmedabad',
    'jaipur',
    'kochi',
    'indore',
    'chandigarh',
    'bhubaneswar',
    'coimbatore',
    'thiruvananthapuram',
    'remote',
    'anywhere',
    'apac',
    'asia',
];
const NON_INDIA_ONLY_KEYWORDS = [
    'us only',
    'united states only',
    'usa only',
    'uk only',
    'eu only',
    'canada only',
    'australia only',
    'work authorization in the united states',
];
export function stripHtmlToSummary(raw, maxLen = 450) {
    const withoutTags = raw
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/\s+/g, ' ')
        .trim();
    if (withoutTags.length <= maxLen)
        return withoutTags;
    return `${withoutTags.slice(0, maxLen - 1).trim()}…`;
}
export function isIndiaOrGlobalRemoteEligible(location, title = '', description = '') {
    const combined = `${location} ${title} ${description}`.toLowerCase();
    if (NON_INDIA_ONLY_KEYWORDS.some((kw) => combined.includes(kw))) {
        return false;
    }
    const locLower = location.toLowerCase();
    if (!locLower.trim())
        return true;
    return INDIA_LOCATION_KEYWORDS.some((kw) => locLower.includes(kw));
}
export function inferWorkMode(location, commitment = '') {
    const combined = `${location} ${commitment}`.toLowerCase();
    if (combined.includes('hybrid'))
        return 'Hybrid';
    if (combined.includes('remote') || combined.includes('anywhere'))
        return 'Remote';
    return 'On-site';
}
export function inferOpportunityCategory(title, defaultCategory = 'Entry-Level') {
    const lower = title.toLowerCase();
    if (lower.includes('intern'))
        return 'Internship';
    if (lower.includes('apprentice'))
        return 'Apprenticeship';
    if (lower.includes('fellow') || lower.includes('research'))
        return 'Research';
    if (lower.includes('part-time') || lower.includes('part time'))
        return 'Part-Time';
    if (lower.includes('fresher') || lower.includes('graduate') || lower.includes('new grad') || lower.includes('campus')) {
        return 'Fresher';
    }
    return defaultCategory;
}
const KNOWN_SKILLS = [
    'TypeScript',
    'JavaScript',
    'Python',
    'Java',
    'C++',
    'Go',
    'Rust',
    'React',
    'Node.js',
    'PostgreSQL',
    'SQL',
    'MongoDB',
    'Docker',
    'Kubernetes',
    'AWS',
    'GCP',
    'Machine Learning',
    'AI',
    'Data Science',
    'FastAPI',
    'Express',
    'Next.js',
    'Tailwind',
    'Git',
];
export function extractSkillsFromText(text, limit = 8) {
    const lower = text.toLowerCase();
    const matched = [];
    for (const skill of KNOWN_SKILLS) {
        const token = skill.toLowerCase();
        if (token === 'ai'
            ? /\bai\b/.test(lower)
            : token === 'go'
                ? /\bgolang\b|\bgo\b/.test(lower)
                : lower.includes(token)) {
            matched.push(skill);
            if (matched.length >= limit)
                break;
        }
    }
    return matched;
}
export function isStudentRelevantTitle(title) {
    const lower = title.toLowerCase();
    const seniorExcluded = [
        'vp ',
        'vice president',
        'director',
        'principal ',
        'staff ',
        'chief ',
        'head of',
        'senior manager',
        'sr. manager',
    ];
    return !seniorExcluded.some((kw) => lower.includes(kw));
}
