import mongoose, { Schema, Document } from "mongoose";

export interface IToken extends Document {
  userId: mongoose.Types.ObjectId;
  refreshToken: string;
  expiresAt: Date;
  isRevoked: boolean;
  createdAt: Date;
}

const tokenSchema = new Schema<IToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    refreshToken: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

// MongoDB TTL index — auto-deletes expired tokens from the collection
tokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// ============================================================
// MONGOOSE MIDDLEWARE HOOKS
// ============================================================

// PRE-SAVE HOOK: Validate token expiry date
tokenSchema.pre("save", function () {
  // Ensure expiry date is in the future
  if (this.expiresAt <= new Date()) {
    console.log("[Hook] Blocked token save: expiry date is in the past");
    throw new Error("Token expiry date must be in the future");
  }
  
  console.log(`[Hook] Saving token for user: ${this.userId}`);
});

// POST-SAVE HOOK: Log token creation for security audit
tokenSchema.post("save", function (doc) {
  console.log(`[Hook] Token created: ID=${doc._id}, UserID=${doc.userId}, ExpiresAt=${doc.expiresAt}`);
});

// PRE-REMOVE HOOK: Log token deletion
tokenSchema.pre("deleteOne", { document: true, query: false }, function () {
  console.log(`[Hook] Deleting token: ${this._id} for user: ${this.userId}`);
});

// POST-REMOVE HOOK: Confirm token deletion
tokenSchema.post("deleteOne", { document: true, query: false }, function (doc) {
  console.log(`[Hook] Token deleted: ${doc._id}`);
});

// PRE-FINDONEANDUPDATE HOOK: Log token revocation
tokenSchema.pre("findOneAndUpdate", function () {
  const update = this.getUpdate() as any;
  
  if (update.isRevoked === true || update.$set?.isRevoked === true) {
    console.log("[Hook] Token is being revoked");
  }
});

// POST-FINDONEANDUPDATE HOOK: Confirm token update
tokenSchema.post("findOneAndUpdate", function (doc) {
  if (doc) {
    console.log(`[Hook] Token updated: ID=${doc._id}, Revoked=${doc.isRevoked}`);
  }
});

// PRE-UPDATEMANY HOOK: Log bulk token operations
tokenSchema.pre("updateMany", function () {
  const filter = this.getFilter();
  const update = this.getUpdate() as any;
  
  console.log(`[Hook] Bulk token update - Filter:`, filter);
  
  if (update.isRevoked === true || update.$set?.isRevoked === true) {
    console.log("[Hook] Bulk revoking tokens");
  }
});

// POST-UPDATEMANY HOOK: Log results of bulk operations
tokenSchema.post("updateMany", function (result) {
  console.log(`[Hook] Bulk update completed: ${result.modifiedCount} tokens modified`);
});

// PRE-DELETEMANY HOOK: Log bulk deletion
tokenSchema.pre("deleteMany", function () {
  const filter = this.getFilter();
  console.log(`[Hook] Bulk deleting tokens - Filter:`, filter);
});

// POST-DELETEMANY HOOK: Confirm bulk deletion
tokenSchema.post("deleteMany", function (result) {
  console.log(`[Hook] Bulk deletion completed: ${result.deletedCount} tokens deleted`);
});

// POST-INIT HOOK: Called when token document is retrieved from DB
tokenSchema.post("init", function (doc) {
  console.log(`[Hook] Token loaded: ${doc._id}, Revoked=${doc.isRevoked}`);
});

export const Token = mongoose.model<IToken>("Token", tokenSchema);
