import type { TeamInfo } from '@zerofront/shared';
import { TeamModel, type TeamDocument } from '../../models/team.model.js';
import { UserModel } from '../../models/user.model.js';
import { AppError } from '../../utils/appError.js';
import { generateShortCode } from '../../utils/crypto.js';

const MAX_TEAM_MEMBERS = 8;

async function serializeTeam(team: TeamDocument): Promise<TeamInfo> {
  const members = await UserModel.find({ _id: { $in: team.memberIds } })
    .select('_id username')
    .lean();

  return {
    id: team._id.toString(),
    name: team.name,
    inviteCode: team.inviteCode,
    captainId: team.captainId.toString(),
    members: members.map((m) => ({
      id: m._id.toString(),
      username: m.username
    })),
    createdAt: team.createdAt.toISOString()
  };
}

export async function createTeam(userId: string, name: string): Promise<TeamInfo> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw AppError.unauthorized();
  }
  if (user.teamId) {
    throw AppError.conflict('You already belong to a team. Leave your current team first.');
  }

  const trimmedName = name.trim();
  const existingName = await TeamModel.findOne({ name: trimmedName });
  if (existingName) {
    throw AppError.conflict('A team with that name already exists');
  }

  let inviteCode = generateShortCode(8);
  while (await TeamModel.exists({ inviteCode })) {
    inviteCode = generateShortCode(8);
  }

  const team = await TeamModel.create({
    name: trimmedName,
    inviteCode,
    captainId: user._id,
    memberIds: [user._id]
  });

  user.teamId = team._id;
  await user.save();

  return serializeTeam(team);
}

export async function joinTeamByCode(
  userId: string,
  inviteCode: string
): Promise<TeamInfo> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw AppError.unauthorized();
  }
  if (user.teamId) {
    throw AppError.conflict('You already belong to a team. Leave your current team first.');
  }

  const team = await TeamModel.findOne({
    inviteCode: inviteCode.trim().toUpperCase()
  });
  if (!team) {
    throw AppError.notFound('Invalid team invite code');
  }

  if (team.memberIds.length >= MAX_TEAM_MEMBERS) {
    throw AppError.conflict('This team has reached maximum member capacity');
  }

  if (!team.memberIds.some((id) => id.equals(user._id))) {
    team.memberIds.push(user._id);
    await team.save();
  }

  user.teamId = team._id;
  await user.save();

  return serializeTeam(team);
}

export async function getMyTeam(userId: string): Promise<TeamInfo | null> {
  const user = await UserModel.findById(userId);
  if (!user || !user.teamId) {
    return null;
  }
  const team = await TeamModel.findById(user.teamId);
  if (!team) {
    user.teamId = null;
    await user.save();
    return null;
  }
  return serializeTeam(team);
}

export async function leaveCurrentTeam(userId: string): Promise<void> {
  const user = await UserModel.findById(userId);
  if (!user || !user.teamId) {
    throw AppError.badRequest('You are not currently in a team');
  }

  const team = await TeamModel.findById(user.teamId);
  user.teamId = null;
  await user.save();

  if (!team) {
    return;
  }

  team.memberIds = team.memberIds.filter((id) => !id.equals(user._id));
  if (team.memberIds.length === 0) {
    await team.deleteOne();
    return;
  }

  if (team.captainId.equals(user._id)) {
    team.captainId = team.memberIds[0];
  }
  await team.save();
}
