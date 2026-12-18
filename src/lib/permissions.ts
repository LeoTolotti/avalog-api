import { prisma } from './prisma.js';
import { badRequest, forbidden, notFound } from './errors.js';

async function getMembership(groupId: string, userId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true },
  });
  if (!group) throw notFound('Group not found');

  return prisma.membership.findUnique({
    where: { userId_groupId: { userId, groupId } },
    select: { role: true },
  });
}

export async function assertGroupMember(groupId: string, userId: string) {
  const membership = await getMembership(groupId, userId);
  if (!membership) throw forbidden('You are not a member of this group');
}

export async function assertGroupAdmin(groupId: string, userId: string) {
  const membership = await getMembership(groupId, userId);
  if (membership?.role !== 'ADMIN') {
    throw forbidden('Only group admins can do this');
  }
}

export async function assertGameAdmin(gameId: string, userId: string) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { groupId: true },
  });
  if (!game) throw notFound('Game not found');
  await assertGroupAdmin(game.groupId, userId);
  return game.groupId;
}

export function assertSelf(targetUserId: string, userId: string) {
  if (targetUserId !== userId) {
    throw forbidden('You can only change your own account');
  }
}

export async function assertParticipantsInGroup(
  groupId: string,
  userIds: string[],
) {
  const uniqueIds = [...new Set(userIds)];
  const members = await prisma.membership.count({
    where: { groupId, userId: { in: uniqueIds } },
  });
  if (members !== uniqueIds.length) {
    throw badRequest('Every participant must be a member of the group');
  }
}
