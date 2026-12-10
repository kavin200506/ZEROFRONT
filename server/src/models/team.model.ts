import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface TeamDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  inviteCode: string;
  captainId: Types.ObjectId;
  memberIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const teamSchema = new Schema<TeamDocument>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 32
    },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true
    },
    captainId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    memberIds: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User'
      }
    ]
  },
  { timestamps: true }
);

export const TeamModel = mongoose.model<TeamDocument>('Team', teamSchema);
