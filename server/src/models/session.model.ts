import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface SessionDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenId: string;
  csrfSecret: string;
  isRevoked: boolean;
  userAgent: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<SessionDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    tokenId: {
      type: String,
      required: true,
      unique: true
    },
    csrfSecret: {
      type: String,
      required: true
    },
    isRevoked: {
      type: Boolean,
      default: false
    },
    userAgent: {
      type: String,
      default: 'unknown'
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  { timestamps: true }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, isRevoked: 1 });

export const SessionModel = mongoose.model<SessionDocument>('Session', sessionSchema);
