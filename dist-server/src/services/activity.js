import { eq } from 'drizzle-orm';
import { db } from "../db/index.js";
import { activityLogs, learningResources, notifications } from "../db/schema.js";
export async function logActivity(userId, action, module, details = '') {
    try {
        await db.insert(activityLogs).values({
            userId,
            action,
            module,
            details,
        });
    }
    catch (error) {
        console.error('Activity log failed:', error);
    }
}
export async function notifyUser(userId, title, message, category = 'system') {
    try {
        await db.insert(notifications).values({
            userId,
            title,
            message,
            category,
        });
    }
    catch (error) {
        console.error('Notification insert failed:', error);
    }
}
let seededGlobals = false;
const CURATED_DOCUMENTATION_RESOURCES = [
    {
        title: 'MDN Web Docs — HTML, CSS & JavaScript',
        category: 'Web Development',
        resourceType: 'Documentation',
        url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
        description: 'Official structured web engineering curriculum and reference documentation.',
    },
    {
        title: 'React Official Documentation',
        category: 'Web Development',
        resourceType: 'Documentation',
        url: 'https://react.dev/learn',
        description: 'Interactive guide to components, state, effects, and modern React architecture.',
    },
    {
        title: 'TypeScript Handbook',
        category: 'Languages',
        resourceType: 'Documentation',
        url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
        description: 'Core type system concepts, generics, narrowing, and strict tooling.',
    },
    {
        title: 'PostgreSQL Official Tutorial',
        category: 'Databases',
        resourceType: 'Documentation',
        url: 'https://www.postgresql.org/docs/current/tutorial.html',
        description: 'Relational modeling, SQL queries, joins, transactions, and indexing.',
    },
    {
        title: 'Python Official Tutorial',
        category: 'Python & AI',
        resourceType: 'Documentation',
        url: 'https://docs.python.org/3/tutorial/',
        description: 'Foundational Python syntax, data structures, modules, and standard library.',
    },
    {
        title: 'GitHub Skills Interactive Courses',
        category: 'Tooling',
        resourceType: 'Course',
        url: 'https://skills.github.com/',
        description: 'Hands-on repositories for learning Git branching, pull requests, and workflows.',
    },
    {
        title: 'freeCodeCamp Full-Stack Curriculum',
        category: 'Web Development',
        resourceType: 'Course',
        url: 'https://www.freecodecamp.org/learn/',
        description: 'Free interactive coding certifications in Web Design, JavaScript, Backend APIs, and Python.',
    },
    {
        title: 'W3Schools Interactive Tutorials & References',
        category: 'Languages',
        resourceType: 'Documentation',
        url: 'https://www.w3schools.com/',
        description: 'Quick-reference syntax examples and interactive exercises for HTML, CSS, SQL, Python, and Java.',
    },
    {
        title: 'Oracle Dev.java Official Learning Path',
        category: 'Languages',
        resourceType: 'Documentation',
        url: 'https://dev.java/learn/',
        description: 'Official Java language tutorials, collections, concurrency, and modern JDK guides.',
    },
];
export async function ensureCuratedResources() {
    if (seededGlobals)
        return;
    try {
        const existing = await db
            .select({ url: learningResources.url })
            .from(learningResources)
            .where(eq(learningResources.isGlobal, true));
        const existingUrls = new Set(existing.map((r) => r.url));
        const missing = CURATED_DOCUMENTATION_RESOURCES.filter((item) => !existingUrls.has(item.url));
        if (missing.length > 0) {
            await db.insert(learningResources).values(missing.map((item) => ({
                ...item,
                userId: null,
                isGlobal: true,
            })));
        }
        seededGlobals = true;
    }
    catch (error) {
        console.error('Curated resources seed check failed:', error);
    }
}
