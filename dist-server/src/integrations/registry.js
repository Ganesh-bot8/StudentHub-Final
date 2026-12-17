import { eq } from 'drizzle-orm';
import { db } from "../db/index.js";
import { apiProviders, opportunityRecords, opportunitySources } from "../db/schema.js";
export const PROVIDER_DEFINITIONS = [
    {
        providerKey: 'official_india_portals',
        displayName: 'Official India Portals',
        category: 'Opportunities',
        authType: 'public',
        envVars: [],
        baseUrl: 'https://scholarships.gov.in',
        rateLimitPerMinute: 60,
        cacheTtlSeconds: 86400,
        description: 'Verified Indian government & academic student portals (NSP, AICTE, NAPS, NCS, SWAYAM, SIH, IAS).',
    },
    {
        providerKey: 'greenhouse',
        displayName: 'Greenhouse Job Boards',
        category: 'Opportunities',
        authType: 'public',
        envVars: [],
        baseUrl: 'https://boards-api.greenhouse.io/v1/boards',
        rateLimitPerMinute: 25,
        cacheTtlSeconds: 1800,
        description: 'Public Greenhouse ATS board JSON feeds for configured companies hiring in India & Remote.',
    },
    {
        providerKey: 'lever',
        displayName: 'Lever Postings API',
        category: 'Opportunities',
        authType: 'public',
        envVars: [],
        baseUrl: 'https://api.lever.co/v0/postings',
        rateLimitPerMinute: 25,
        cacheTtlSeconds: 1800,
        description: 'Public Lever ATS postings JSON feeds filtered for student & India-eligible roles.',
    },
    {
        providerKey: 'adzuna_in',
        displayName: 'Adzuna India Jobs API',
        category: 'Opportunities',
        authType: 'api_key',
        envVars: ['ADZUNA_APP_ID', 'ADZUNA_APP_KEY'],
        baseUrl: 'https://api.adzuna.com/v1/api/jobs/in',
        rateLimitPerMinute: 15,
        cacheTtlSeconds: 1800,
        description: 'India job & internship search feed via Adzuna (requires ADZUNA_APP_ID and ADZUNA_APP_KEY).',
    },
    {
        providerKey: 'github',
        displayName: 'GitHub REST API',
        category: 'Learning',
        authType: 'optional_key',
        envVars: ['GITHUB_TOKEN'],
        baseUrl: 'https://api.github.com',
        rateLimitPerMinute: 20,
        cacheTtlSeconds: 1800,
        description: 'Open-source learning repositories and student good-first-issue contribution opportunities.',
    },
    {
        providerKey: 'forem',
        displayName: 'DEV / Forem API',
        category: 'Learning',
        authType: 'optional_key',
        envVars: ['FOREM_API_KEY'],
        baseUrl: 'https://dev.to/api',
        rateLimitPerMinute: 25,
        cacheTtlSeconds: 1800,
        description: 'Free developer engineering articles and tutorials from DEV.to.',
    },
    {
        providerKey: 'stackexchange',
        displayName: 'Stack Exchange API',
        category: 'Learning',
        authType: 'optional_key',
        envVars: ['STACKEXCHANGE_KEY'],
        baseUrl: 'https://api.stackexchange.com/2.3',
        rateLimitPerMinute: 25,
        cacheTtlSeconds: 1800,
        description: 'Top-voted Stack Overflow Q&A threads for debugging and concepts.',
    },
    {
        providerKey: 'youtube',
        displayName: 'YouTube Data API v3',
        category: 'Learning',
        authType: 'api_key',
        envVars: ['YOUTUBE_API_KEY'],
        baseUrl: 'https://www.googleapis.com/youtube/v3',
        rateLimitPerMinute: 15,
        cacheTtlSeconds: 3600,
        description: 'Video lectures and structured study playlists (requires YOUTUBE_API_KEY).',
    },
    {
        providerKey: 'codeforces',
        displayName: 'Codeforces Contests API',
        category: 'Contests',
        authType: 'public',
        envVars: [],
        baseUrl: 'https://codeforces.com/api',
        rateLimitPerMinute: 15,
        cacheTtlSeconds: 1800,
        description: 'Live upcoming and active competitive programming contests from Codeforces.',
    },
    {
        providerKey: 'gemini',
        displayName: 'Google Gemini AI',
        category: 'AI',
        authType: 'api_key',
        envVars: ['GEMINI_API_KEY'],
        baseUrl: 'https://generativelanguage.googleapis.com',
        rateLimitPerMinute: 20,
        cacheTtlSeconds: 0,
        description: 'AI Career Mentor and Hackathon Strategy Assistant (requires GEMINI_API_KEY).',
    },
];
export const VERIFIED_OFFICIAL_INDIA_PORTAL_RECORDS = [
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-nsp',
        title: 'National Scholarship Portal (Central & State Schemes)',
        organization: 'Government of India · MeitY',
        category: 'Scholarship',
        workMode: 'Online',
        location: 'All India',
        indiaEligible: true,
        isPaid: true,
        stipendOrSalary: 'Central, UGC & AICTE Scholarships',
        skills: ['Academic Merit', 'Engineering', 'Higher Education'],
        eligibility: 'Indian college students meeting scheme income/merit criteria',
        description: 'Official one-stop portal for Central Sector, UGC Ishan Uday, AICTE Pragati, Saksham, and state college scholarships.',
        applyUrl: 'https://scholarships.gov.in/',
        sourceName: 'Official Portal · NSP India',
        sourceUrl: 'https://scholarships.gov.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-apprenticeship-india',
        title: 'National Apprenticeship Promotion Scheme (NAPS)',
        organization: 'Ministry of Skill Development & Entrepreneurship',
        category: 'Apprenticeship',
        workMode: 'On-site',
        location: 'Pan India',
        indiaEligible: true,
        isPaid: true,
        stipendOrSalary: 'Government-regulated monthly stipend',
        skills: ['Software', 'Manufacturing', 'IT Operations'],
        eligibility: 'Indian students, diploma holders, and fresh graduates',
        description: 'Official Government of India apprenticeship registry connecting students and graduates with verified industry apprenticeships.',
        applyUrl: 'https://www.apprenticeshipindia.gov.in/',
        sourceName: 'Official Portal · Apprenticeship India',
        sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-aicte-internship',
        title: 'AICTE National Internship Portal',
        organization: 'All India Council for Technical Education',
        category: 'Internship',
        workMode: 'Hybrid',
        location: 'Pan India & Remote',
        indiaEligible: true,
        isPaid: true,
        stipendOrSalary: 'Varies by PSU, Govt Body & Partner Org',
        skills: ['Engineering', 'Web Development', 'Python', 'Data Science'],
        eligibility: 'AICTE-approved college & engineering students across India',
        description: 'Official AICTE internship marketplace featuring government ministries, smart city labs, PSUs, and industry internships.',
        applyUrl: 'https://internship.aicte-india.org/',
        sourceName: 'Official Portal · AICTE India',
        sourceUrl: 'https://internship.aicte-india.org/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-ncs-india',
        title: 'National Career Service (Fresher & Entry-Level Jobs)',
        organization: 'Ministry of Labour & Employment, India',
        category: 'Fresher',
        workMode: 'On-site',
        location: 'All India',
        indiaEligible: true,
        isPaid: true,
        stipendOrSalary: 'As per verified employer listing',
        skills: ['Engineering', 'IT', 'Analytics', 'Operations'],
        eligibility: 'Indian graduates and final-year college students',
        description: 'Official Indian employment exchange aggregating verified private-sector and public-sector fresher and entry-level roles.',
        applyUrl: 'https://www.ncs.gov.in/',
        sourceName: 'Official Portal · NCS India',
        sourceUrl: 'https://www.ncs.gov.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-swayam-nptel',
        title: 'SWAYAM & NPTEL Free IIT/IISc Credit Certifications',
        organization: 'Ministry of Education · IITs & IISc',
        category: 'Free Certification',
        workMode: 'Online',
        location: 'Online · India',
        indiaEligible: true,
        isPaid: false,
        stipendOrSalary: 'Free audit & learning (optional nominal exam fee)',
        skills: ['DSA', 'Python', 'Machine Learning', 'Databases', 'Systems'],
        eligibility: 'Open to all college students in India for credit transfer',
        description: 'Free university-grade engineering courses taught by IIT and IISc faculty with optional proctored certification.',
        applyUrl: 'https://swayam.gov.in/',
        sourceName: 'Official Portal · SWAYAM',
        sourceUrl: 'https://swayam.gov.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-sih',
        title: 'Smart India Hackathon (SIH)',
        organization: 'Ministry of Education Innovation Cell & AICTE',
        category: 'Hackathon',
        workMode: 'Hybrid',
        location: 'Pan India Nodal Centres',
        indiaEligible: true,
        isPaid: true,
        stipendOrSalary: '₹1,00,000+ winning prizes per problem statement',
        skills: ['Full-Stack', 'AI', 'IoT', 'Hardware', 'System Design'],
        eligibility: 'Teams of 6 students from Indian higher-education institutions',
        description: 'India’s flagship nationwide hackathon solving real ministerial, PSU, and industry problem statements.',
        applyUrl: 'https://www.sih.gov.in/',
        sourceName: 'Official Portal · SIH',
        sourceUrl: 'https://www.sih.gov.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-ias-fellowship',
        title: 'Indian Academy of Sciences Summer Research Fellowship',
        organization: 'IASc · INSA · NASI India',
        category: 'Research',
        workMode: 'On-site',
        location: 'IITs, IISc & National Labs, India',
        indiaEligible: true,
        isPaid: true,
        stipendOrSalary: 'Monthly fellowship stipend during 8-week summer',
        skills: ['Research', 'Python', 'AI', 'Algorithms', 'Engineering'],
        eligibility: 'Indian undergraduate & postgraduate science/engineering students',
        description: 'Joint science academies summer research fellowship placing Indian students with researchers across IISc, IITs, and CSIR labs.',
        applyUrl: 'https://www.ias.ac.in/',
        sourceName: 'Official Portal · IAS India',
        sourceUrl: 'https://www.ias.ac.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
    {
        providerKey: 'official_india_portals',
        externalId: 'portal-skill-india',
        title: 'Skill India Digital Hub Free Tech & Employability Courses',
        organization: 'NSDC & Ministry of Skill Development, India',
        category: 'Free Certification',
        workMode: 'Online',
        location: 'Online · India',
        indiaEligible: true,
        isPaid: false,
        stipendOrSalary: 'Free Verified Certificates',
        skills: ['Cloud', 'Python', 'AI', 'Cybersecurity', 'Soft Skills'],
        eligibility: 'Indian youth and college students',
        description: 'Free government-backed digital skilling platform offering industry-aligned tech, cloud, and placement readiness certificates.',
        applyUrl: 'https://www.skillindiadigital.gov.in/',
        sourceName: 'Official Portal · Skill India',
        sourceUrl: 'https://www.skillindiadigital.gov.in/',
        deadline: '',
        publishedAt: '',
        expiresAt: null,
        verificationStatus: 'verified',
    },
];
export const DEFAULT_OPPORTUNITY_SOURCES = [
    {
        providerKey: 'greenhouse',
        sourceKey: 'greenhouse:postman',
        name: 'Postman',
        category: 'Internship',
        endpointOrToken: 'postman',
        countryScope: 'India',
        enabled: true,
        verified: true,
    },
    {
        providerKey: 'greenhouse',
        sourceKey: 'greenhouse:browserstack',
        name: 'BrowserStack',
        category: 'Entry-Level',
        endpointOrToken: 'browserstack',
        countryScope: 'India',
        enabled: true,
        verified: true,
    },
    {
        providerKey: 'greenhouse',
        sourceKey: 'greenhouse:groww',
        name: 'Groww',
        category: 'Internship',
        endpointOrToken: 'groww',
        countryScope: 'India',
        enabled: true,
        verified: true,
    },
    {
        providerKey: 'lever',
        sourceKey: 'lever:cred',
        name: 'CRED',
        category: 'Entry-Level',
        endpointOrToken: 'cred',
        countryScope: 'India',
        enabled: true,
        verified: true,
    },
];
let seededIntegrations = false;
export async function ensureProvidersAndSourcesSeeded() {
    if (seededIntegrations)
        return;
    try {
        for (const def of PROVIDER_DEFINITIONS) {
            await db
                .insert(apiProviders)
                .values({
                providerKey: def.providerKey,
                displayName: def.displayName,
                category: def.category,
                authType: def.authType,
                envVars: def.envVars,
                enabled: true,
                baseUrl: def.baseUrl,
                rateLimitPerMinute: def.rateLimitPerMinute,
                cacheTtlSeconds: def.cacheTtlSeconds,
            })
                .onConflictDoNothing({ target: apiProviders.providerKey });
        }
        for (const src of DEFAULT_OPPORTUNITY_SOURCES) {
            await db
                .insert(opportunitySources)
                .values(src)
                .onConflictDoNothing({ target: opportunitySources.sourceKey });
        }
        for (const item of VERIFIED_OFFICIAL_INDIA_PORTAL_RECORDS) {
            await db
                .insert(opportunityRecords)
                .values({
                providerKey: item.providerKey,
                externalId: item.externalId,
                title: item.title,
                organization: item.organization,
                category: item.category,
                workMode: item.workMode,
                location: item.location,
                indiaEligible: item.indiaEligible,
                isPaid: item.isPaid,
                stipendOrSalary: item.stipendOrSalary,
                skills: item.skills,
                eligibility: item.eligibility,
                description: item.description,
                applyUrl: item.applyUrl,
                sourceName: item.sourceName,
                sourceUrl: item.sourceUrl,
                deadline: item.deadline,
                publishedAt: item.publishedAt,
                expiresAt: item.expiresAt,
                verificationStatus: item.verificationStatus,
                isActive: true,
            })
                .onConflictDoNothing({
                target: [opportunityRecords.providerKey, opportunityRecords.externalId],
            });
        }
        seededIntegrations = true;
    }
    catch (error) {
        console.error('Integration provider/source seed failed:', error);
    }
}
export function resetIntegrationsSeedFlag() {
    seededIntegrations = false;
}
export function computeConfigStatus(def, enabled) {
    if (!enabled) {
        return { configStatus: 'disabled', missingEnvVars: [] };
    }
    const missingEnvVars = def.envVars.filter((v) => !process.env[v]?.trim());
    if (def.authType === 'api_key' && missingEnvVars.length > 0) {
        return { configStatus: 'needs_api_key', missingEnvVars };
    }
    if (def.authType === 'optional_key') {
        return {
            configStatus: missingEnvVars.length === 0 ? 'configured' : 'public_ready',
            missingEnvVars,
        };
    }
    if (def.authType === 'public') {
        return { configStatus: 'public_ready', missingEnvVars: [] };
    }
    return { configStatus: 'configured', missingEnvVars: [] };
}
export async function listProviderStatuses() {
    await ensureProvidersAndSourcesSeeded();
    const rows = await db.select().from(apiProviders);
    const byKey = new Map(rows.map((r) => [r.providerKey, r]));
    return PROVIDER_DEFINITIONS.map((def) => {
        const row = byKey.get(def.providerKey);
        const enabled = row ? row.enabled : true;
        const { configStatus, missingEnvVars } = computeConfigStatus(def, enabled);
        return {
            providerKey: def.providerKey,
            displayName: def.displayName,
            category: def.category,
            authType: def.authType,
            envVars: def.envVars,
            enabled,
            configStatus,
            missingEnvVars,
            baseUrl: row?.baseUrl || def.baseUrl,
            rateLimitPerMinute: row?.rateLimitPerMinute ?? def.rateLimitPerMinute,
            cacheTtlSeconds: row?.cacheTtlSeconds ?? def.cacheTtlSeconds,
            lastSyncAt: row?.lastSyncAt ? row.lastSyncAt.toISOString() : null,
            lastSyncStatus: configStatus === 'needs_api_key'
                ? 'needs_key'
                : !enabled
                    ? 'disabled'
                    : row?.lastSyncStatus || 'idle',
            lastSyncMessage: row?.lastSyncMessage || '',
            itemsSynced: row?.itemsSynced ?? 0,
            description: def.description,
        };
    });
}
export async function isProviderEnabled(providerKey) {
    await ensureProvidersAndSourcesSeeded();
    const rows = await db
        .select({ enabled: apiProviders.enabled })
        .from(apiProviders)
        .where(eq(apiProviders.providerKey, providerKey))
        .limit(1);
    return rows.length === 0 ? true : rows[0].enabled;
}
