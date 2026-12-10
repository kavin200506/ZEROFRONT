export interface TeamMemberSummary {
  id: string;
  username: string;
}

export interface TeamInfo {
  id: string;
  name: string;
  inviteCode: string;
  captainId: string;
  members: TeamMemberSummary[];
  createdAt: string;
}
