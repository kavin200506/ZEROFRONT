import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole, UserStats } from '@zerofront/shared';

export interface UserDocument extends Document {
  _id: Types.ObjectId;
  username: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  teamId: Types.ObjectId | null;
  isBanned: boolean;
  stats: UserStats;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_]+$/
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
      required: true
    },
    teamId: {
      type: Schema.Types.ObjectId,
      ref: 'Team',
      default: null
    },
    isBanned: {
      type: Boolean,
      default: false
    },
    stats: {
      battlesPlayed: { type: Number, default: 0 },
      wins: { type: Number, default: 0 },
      totalRedPoints: { type: Number, default: 0 },
      totalBluePoints: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
