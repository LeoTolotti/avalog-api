export type CreateGroupInput = {
  name: string;
};

export type AddMemberInput = {
  userId: string;
  role?: 'ADMIN' | 'MEMBER';
};
