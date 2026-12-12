import type { NextAuthOptions } from 'next-auth';
import GoogleProvider, { type GoogleProfile } from 'next-auth/providers/google';
import prisma from '@/lib/prisma';
import { getGame, roundFilter } from '@/lib/game';
import { isSiteAdmin, schoolEmail, schoolIdentity } from '@/lib/school-auth';

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      const identity = schoolIdentity(profile as GoogleProfile | undefined);
      if (account?.provider !== 'google' || !identity) return false;
      const { email, subject } = identity;

      const player = await prisma.user.findUnique({ where: { email } });
      if (player?.googleSubject) return player.googleSubject === subject;
      if (player) {
        const claimed = await prisma.user.updateMany({
          where: { id: player.id, googleSubject: null },
          data: { googleSubject: subject },
        });
        if (claimed.count === 1) return true;
        const current = await prisma.user.findUnique({
          where: { id: player.id },
        });
        return current?.googleSubject === subject;
      }
      if (isSiteAdmin(email)) return true;
      const game = await getGame();
      return game.status === 'PREGAME' && game.signUpsOpen;
    },
    async jwt({ token, account, profile }) {
      if (account?.provider === 'google') {
        const identity = schoolIdentity(profile as GoogleProfile | undefined);
        token.email = identity?.email ?? null;
        token.googleSubject = identity?.subject ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      const email = schoolEmail(token.email);
      if (!email || typeof token.googleSubject !== 'string') return session;
      const player = await prisma.user.findUnique({
        where: { email, googleSubject: token.googleSubject },
      });
      session.user.email = email;
      session.user.admin = isSiteAdmin(email);
      session.user.gamemaster =
        session.user.admin || player?.gamemaster === true;
      if (!player) return session;

      const game = await getGame();
      const canSeeTarget =
        !session.user.gamemaster &&
        !player.killed &&
        game.status === 'RUNNING' &&
        !game.ffa;
      const targetId = canSeeTarget ? Number(player.currentTarget) : 0;
      const killerId = Number(player.killedBy);
      const players = await prisma.user.findMany({
        where: { id: { in: [targetId, killerId].filter(Boolean) } },
        select: { id: true, firstName: true, lastName: true },
      });
      const target = players.find(({ id }) => id === targetId);
      const killer = players.find(({ id }) => id === killerId);
      const elimination = player.killed
        ? await prisma.kill.findFirst({
            where: { ...roundFilter(game.round), victimId: player.id },
            select: { id: true, contest: true, approved: true },
          })
        : null;

      Object.assign(session.user, {
        id: player.id,
        firstName: player.firstName,
        lastName: player.lastName,
        nickname: player.nickname,
        phone: player.phone,
        grade: player.grade,
        hallId: player.hallId,
        totalKills: player.totalKills,
        currentTarget: canSeeTarget ? player.currentTarget : null,
        currentTargetName: target
          ? `${target.firstName} ${target.lastName}`
          : null,
        previousKills: player.previousKills,
        killed: player.killed,
        killedBy: player.killedBy,
        killedByName: killer ? `${killer.firstName} ${killer.lastName}` : null,
        eliminationId: elimination?.id,
        contesting: elimination?.contest ?? false,
        approvedKill: elimination?.approved ?? false,
      });
      return session;
    },
  },
  theme: { logo: '/favicon.png', brandColor: '#000000', colorScheme: 'dark' },
  pages: { signIn: '/auth/signin' },
};
