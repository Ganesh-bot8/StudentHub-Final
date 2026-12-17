import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { notifications, users } from '../db/schema.ts';

export type SafeUser = {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  role: string;
  headline: string;
  university: string;
  graduationYear: string;
  targetRole: string;
  bio: string;
  skills: string[];
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  openToTeam: boolean;
  preferredTeamRole: string;
  degree: string;
  branch: string;
  currentYear: string;
  interests: string[];
  createdAt: Date;
};

export type UserAuthRecord = {
  user: SafeUser;
  tokenVersion: number;
};

function getInitialAdminEmail(): string {
  return (process.env['ADMIN_EMAIL'] || '').trim().toLowerCase();
}

export function toSafeUser(row: typeof users.$inferSelect): SafeUser {
  return {
    id: row.id,
    uid: row.uid,
    fullName: row.fullName,
    email: row.email,
    role: row.role,
    headline: row.headline,
    university: row.university,
    graduationYear: row.graduationYear,
    targetRole: row.targetRole,
    bio: row.bio,
    skills: Array.isArray(row.skills) ? row.skills : [],
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    portfolioUrl: row.portfolioUrl,
    openToTeam: row.openToTeam,
    preferredTeamRole: row.preferredTeamRole,
    degree: row.degree,
    branch: row.branch,
    currentYear: row.currentYear,
    interests: Array.isArray(row.interests) ? row.interests : [],
    createdAt: row.createdAt,
  };
}

export async function upsertFirebaseUser(
  uid: string,
  email: string,
  displayName?: string,
  emailVerified = false
): Promise<UserAuthRecord> {
  const normalizedEmail = email.trim().toLowerCase();
  const fallbackName =
    displayName?.trim() || normalizedEmail.split('@')[0] || 'Student';
  const adminEmail = getInitialAdminEmail();
  const isVerifiedAdminEmail =
    Boolean(adminEmail) && emailVerified && normalizedEmail === adminEmail;
  const defaultRole = isVerifiedAdminEmail ? 'admin' : 'student';

  try {
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail.length > 0) {
      const existing = existingByEmail[0];
      const nextRole =
        existing.role === 'admin' || isVerifiedAdminEmail ? 'admin' : existing.role;
      const updated = await db
        .update(users)
        .set({
          uid,
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      return {
        user: toSafeUser(updated[0]),
        tokenVersion: updated[0].tokenVersion,
      };
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: fallbackName,
        role: defaultRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    const userRow = result[0];

    await db.insert(notifications).values({
      userId: userRow.id,
      title: 'Welcome to StudentHub',
      message:
        'Your PostgreSQL-backed workspace is active. Set your target role in Profile to personalize your career tools.',
      category: 'system',
    });

    return {
      user: toSafeUser(userRow),
      tokenVersion: userRow.tokenVersion,
    };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function registerPasswordUser(
  fullName: string,
  email: string,
  password: string
): Promise<UserAuthRecord> {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      const err = new Error('An account with this email already exists.');
      (err as Error & { status?: number }).status = 409;
      throw err;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const localUid = `local_${crypto.randomUUID()}`;

    const inserted = await db
      .insert(users)
      .values({
        uid: localUid,
        fullName: fullName.trim(),
        email: normalizedEmail,
        passwordHash,
        // Public registration NEVER grants admin privileges.
        role: 'student',
      })
      .returning();

    const userRow = inserted[0];

    await db.insert(notifications).values({
      userId: userRow.id,
      title: 'Account Created',
      message:
        'Welcome to StudentHub! Explore learning roadmaps, build projects, and track your career growth.',
      category: 'system',
    });

    return {
      user: toSafeUser(userRow),
      tokenVersion: userRow.tokenVersion,
    };
  } catch (error) {
    if ((error as Error & { status?: number }).status === 409) {
      throw error;
    }
    console.error('Database user registration failed:', error);
    throw new Error('Registration failed. Please try again.', { cause: error });
  }
}

export async function verifyPasswordUser(
  email: string,
  password: string
): Promise<UserAuthRecord | null> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const found = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (found.length === 0) return null;
    const row = found[0];
    if (!row.passwordHash) return null;

    const ok = await bcrypt.compare(password, row.passwordHash);
    if (!ok) return null;

    return {
      user: toSafeUser(row),
      tokenVersion: row.tokenVersion,
    };
  } catch (error) {
    console.error('Database login verification failed:', error);
    throw new Error('Authentication check failed.', { cause: error });
  }
}

export async function getUserAuthById(
  userId: number
): Promise<UserAuthRecord | null> {
  try {
    const found = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (found.length === 0) return null;
    return {
      user: toSafeUser(found[0]),
      tokenVersion: found[0].tokenVersion,
    };
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error('Database query failed.', { cause: error });
  }
}

export async function getUserById(userId: number): Promise<SafeUser | null> {
  const record = await getUserAuthById(userId);
  return record ? record.user : null;
}

export async function bumpUserTokenVersion(userId: number): Promise<void> {
  try {
    await db
      .update(users)
      .set({
        tokenVersion: sql`${users.tokenVersion} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error('Failed to rotate user token version:', error);
  }
}

export async function listUsersForAdmin(): Promise<SafeUser[]> {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt));
    return rows.map(toSafeUser);
  } catch (error) {
    console.error('Admin user list failed:', error);
    throw new Error('Failed to load users.', { cause: error });
  }
}
