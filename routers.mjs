import { router, publicProcedure, protectedProcedure } from './webdev-adapter.mjs'
import { z } from 'zod'

import { leaderboard } from './leaderboard.mjs'
import { createLeaderboardRouter } from './leaderboard/router.mjs'
import { getPlayerSave, savePlayerSave, getSocial, sendFriendRequest, respondFriendRequest, createParty, leaveParty, inviteToParty, respondPartyInvite } from './player-data.mjs'

const playerRecord = z.object({
  mode: z.enum(['onslaught', 'fogfront', 'deathmatch']),
  score: z.number().int().min(0).max(100_000_000),
  durationMs: z.number().int().min(0).max(7_200_000),
  won: z.boolean(),
  kills: z.number().int().min(0).max(100_000),
}).strict()

export const gameRouter = router({
  leaderboard: createLeaderboardRouter({ router, publicProcedure, protectedProcedure }, leaderboard),
  player: router({
    profile: protectedProcedure.query(({ ctx }) => ({ id: ctx.user.id, name: ctx.user.name })),
    getSave: protectedProcedure.query(({ ctx }) => getPlayerSave(ctx.user.id)),
    save: protectedProcedure.input(z.object({
      save: z.string().min(2).max(250_000),
      record: playerRecord.optional(),
    }).strict()).mutation(({ ctx, input }) => savePlayerSave(ctx.user.id, JSON.parse(input.save), input.record)),
    social: protectedProcedure.query(({ ctx }) => getSocial(ctx.user.id)),
    addFriend: protectedProcedure.input(z.object({ targetId: z.number().int().positive() }).strict()).mutation(({ ctx, input }) => sendFriendRequest(ctx.user.id, input.targetId)),
    respondFriend: protectedProcedure.input(z.object({ requestId: z.number().int().positive(), accept: z.boolean() }).strict()).mutation(({ ctx, input }) => respondFriendRequest(ctx.user.id, input.requestId, input.accept)),
    createParty: protectedProcedure.mutation(({ ctx }) => createParty(ctx.user.id)),
    leaveParty: protectedProcedure.mutation(({ ctx }) => leaveParty(ctx.user.id)),
    inviteToParty: protectedProcedure.input(z.object({ targetId: z.number().int().positive() }).strict()).mutation(({ ctx, input }) => inviteToParty(ctx.user.id, input.targetId)),
    respondPartyInvite: protectedProcedure.input(z.object({ inviteId: z.number().int().positive(), accept: z.boolean() }).strict()).mutation(({ ctx, input }) => respondPartyInvite(ctx.user.id, input.inviteId, input.accept)),
  }),
})
