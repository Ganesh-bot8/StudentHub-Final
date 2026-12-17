import { Router } from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from "../db/index.js";
import { communityBookmarks, communityComments, communityPosts, projects, users, } from "../db/schema.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { logActivity } from "../services/activity.js";
import { cleanString, cleanStringArray, validateOptionalHttpUrl, } from "../services/validation.js";
export const communityRouter = Router();
const VALID_CATEGORIES = new Set([
    'Discussion',
    'Question',
    'Project Share',
    'Placement Prep',
    'Hackathon Team',
    'Resource',
]);
communityRouter.get('/', optionalAuth, async (req, res) => {
    const category = cleanString(req.query['category'], 40) || 'All';
    const q = cleanString(req.query['q'], 100).toLowerCase();
    const bookmarkedOnly = req.query['bookmarked'] === 'true';
    try {
        const postRows = await db
            .select({
            id: communityPosts.id,
            userId: communityPosts.userId,
            title: communityPosts.title,
            category: communityPosts.category,
            tags: communityPosts.tags,
            body: communityPosts.body,
            linkUrl: communityPosts.linkUrl,
            projectId: communityPosts.projectId,
            isPinned: communityPosts.isPinned,
            moderationStatus: communityPosts.moderationStatus,
            createdAt: communityPosts.createdAt,
            updatedAt: communityPosts.updatedAt,
            authorName: users.fullName,
            authorHeadline: users.headline,
            authorUniversity: users.university,
            authorDegree: users.degree,
            authorBranch: users.branch,
        })
            .from(communityPosts)
            .innerJoin(users, eq(communityPosts.userId, users.id))
            .where(eq(communityPosts.moderationStatus, 'active'))
            .orderBy(desc(communityPosts.isPinned), desc(communityPosts.createdAt))
            .limit(80);
        const postIds = postRows.map((p) => p.id);
        const [commentRows, bookmarkRows] = await Promise.all([
            postIds.length > 0
                ? db
                    .select({ postId: communityComments.postId })
                    .from(communityComments)
                    .where(inArray(communityComments.postId, postIds))
                : [],
            req.dbUser
                ? db
                    .select({ postId: communityBookmarks.postId })
                    .from(communityBookmarks)
                    .where(eq(communityBookmarks.userId, req.dbUser.id))
                : [],
        ]);
        const commentCountByPost = new Map();
        for (const c of commentRows) {
            commentCountByPost.set(c.postId, (commentCountByPost.get(c.postId) || 0) + 1);
        }
        const bookmarkedSet = new Set(bookmarkRows.map((b) => b.postId));
        const posts = postRows
            .filter((p) => {
            if (category !== 'All' && p.category !== category)
                return false;
            if (bookmarkedOnly && !bookmarkedSet.has(p.id))
                return false;
            if (q) {
                const hay = `${p.title} ${p.body} ${p.authorName} ${(p.tags || []).join(' ')}`.toLowerCase();
                if (!hay.includes(q))
                    return false;
            }
            return true;
        })
            .map((p) => ({
            ...p,
            commentCount: commentCountByPost.get(p.id) || 0,
            isBookmarked: bookmarkedSet.has(p.id),
        }));
        res.json({ posts });
    }
    catch (error) {
        console.error('Community feed failed:', error);
        res.status(500).json({ error: 'Failed to load community discussions.' });
    }
});
communityRouter.get('/:id', optionalAuth, async (req, res) => {
    const postId = Number(req.params['id']);
    if (!Number.isInteger(postId)) {
        res.status(400).json({ error: 'Invalid post ID.' });
        return;
    }
    try {
        const postRows = await db
            .select({
            id: communityPosts.id,
            userId: communityPosts.userId,
            title: communityPosts.title,
            category: communityPosts.category,
            tags: communityPosts.tags,
            body: communityPosts.body,
            linkUrl: communityPosts.linkUrl,
            projectId: communityPosts.projectId,
            isPinned: communityPosts.isPinned,
            moderationStatus: communityPosts.moderationStatus,
            createdAt: communityPosts.createdAt,
            authorName: users.fullName,
            authorHeadline: users.headline,
            authorUniversity: users.university,
        })
            .from(communityPosts)
            .innerJoin(users, eq(communityPosts.userId, users.id))
            .where(and(eq(communityPosts.id, postId), eq(communityPosts.moderationStatus, 'active')))
            .limit(1);
        if (postRows.length === 0) {
            res.status(404).json({ error: 'Community post not found.' });
            return;
        }
        const comments = await db
            .select({
            id: communityComments.id,
            postId: communityComments.postId,
            userId: communityComments.userId,
            body: communityComments.body,
            createdAt: communityComments.createdAt,
            authorName: users.fullName,
            authorHeadline: users.headline,
            authorRole: users.role,
        })
            .from(communityComments)
            .innerJoin(users, eq(communityComments.userId, users.id))
            .where(eq(communityComments.postId, postId))
            .orderBy(communityComments.createdAt);
        res.json({ post: postRows[0], comments });
    }
    catch (error) {
        console.error('Community post detail failed:', error);
        res.status(500).json({ error: 'Failed to load post replies.' });
    }
});
communityRouter.post('/', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const body = (req.body ?? {});
    const title = cleanString(body['title'], 160);
    const rawCat = cleanString(body['category'], 40) || 'Discussion';
    const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'Discussion';
    const tags = cleanStringArray(body['tags'], 8, 30);
    const content = cleanString(body['body'], 4000);
    const rawProjectId = body['projectId'];
    if (title.length < 3 || content.length < 5) {
        res.status(400).json({
            error: 'Post title (min 3 chars) and body (min 5 chars) are required.',
        });
        return;
    }
    const linkCheck = validateOptionalHttpUrl(body['linkUrl'], 'Reference Link');
    if (linkCheck.error) {
        res.status(400).json({ error: linkCheck.error });
        return;
    }
    try {
        let projectId = null;
        if (typeof rawProjectId === 'number' && Number.isInteger(rawProjectId)) {
            const ownProj = await db
                .select({ id: projects.id })
                .from(projects)
                .where(and(eq(projects.id, rawProjectId), eq(projects.userId, userId)))
                .limit(1);
            if (ownProj.length > 0) {
                projectId = ownProj[0].id;
            }
        }
        const inserted = await db
            .insert(communityPosts)
            .values({
            userId,
            title,
            category,
            tags,
            body: content,
            linkUrl: linkCheck.value,
            projectId,
        })
            .returning();
        await logActivity(userId, 'Published community post', 'Community', title);
        res.status(201).json({ post: inserted[0] });
    }
    catch (error) {
        console.error('Community post create failed:', error);
        res.status(500).json({ error: 'Failed to publish post.' });
    }
});
communityRouter.post('/:id/comments', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const postId = Number(req.params['id']);
    const commentBody = cleanString(req.body?.['body'], 2000);
    if (!Number.isInteger(postId) || commentBody.length < 2) {
        res.status(400).json({ error: 'Post ID and reply text are required.' });
        return;
    }
    try {
        const existingPost = await db
            .select({ id: communityPosts.id })
            .from(communityPosts)
            .where(and(eq(communityPosts.id, postId), eq(communityPosts.moderationStatus, 'active')))
            .limit(1);
        if (existingPost.length === 0) {
            res.status(404).json({ error: 'Post not found.' });
            return;
        }
        const inserted = await db
            .insert(communityComments)
            .values({ postId, userId, body: commentBody })
            .returning();
        await logActivity(userId, 'Replied in community', 'Community', `Post #${postId}`);
        res.status(201).json({
            comment: {
                ...inserted[0],
                authorName: req.dbUser.fullName,
                authorHeadline: req.dbUser.headline,
                authorRole: req.dbUser.role,
            },
        });
    }
    catch (error) {
        console.error('Community comment create failed:', error);
        res.status(500).json({ error: 'Failed to post reply.' });
    }
});
communityRouter.post('/:id/bookmark', requireAuth, async (req, res) => {
    const userId = req.dbUser.id;
    const postId = Number(req.params['id']);
    if (!Number.isInteger(postId)) {
        res.status(400).json({ error: 'Invalid post ID.' });
        return;
    }
    try {
        const existing = await db
            .select()
            .from(communityBookmarks)
            .where(and(eq(communityBookmarks.userId, userId), eq(communityBookmarks.postId, postId)))
            .limit(1);
        if (existing.length > 0) {
            await db
                .delete(communityBookmarks)
                .where(eq(communityBookmarks.id, existing[0].id));
            res.json({ bookmarked: false });
            return;
        }
        await db.insert(communityBookmarks).values({ userId, postId });
        res.json({ bookmarked: true });
    }
    catch (error) {
        console.error('Community bookmark toggle failed:', error);
        res.status(500).json({ error: 'Failed to update bookmark.' });
    }
});
communityRouter.delete('/:id', requireAuth, async (req, res) => {
    const user = req.dbUser;
    const postId = Number(req.params['id']);
    if (!Number.isInteger(postId)) {
        res.status(400).json({ error: 'Invalid post ID.' });
        return;
    }
    try {
        const condition = user.role === 'admin'
            ? eq(communityPosts.id, postId)
            : and(eq(communityPosts.id, postId), eq(communityPosts.userId, user.id));
        await db.delete(communityPosts).where(condition);
        res.json({ deleted: true });
    }
    catch (error) {
        console.error('Community post delete failed:', error);
        res.status(500).json({ error: 'Failed to delete post.' });
    }
});
