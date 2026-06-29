import mongoose, { Schema, Document } from "mongoose";
import bcrypt from "bcryptjs";

export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  role: "user" | "admin";
  isEmailVerified: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
      minlength: [3, "Username must be at least 3 characters"],
      maxlength: [30, "Username cannot exceed 30 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    lastLogin: Date,
  },
  { timestamps: true },
);

// ============================================================
// MONGOOSE MIDDLEWARE HOOKS
// ============================================================

// PRE-SAVE HOOK: Hash password before saving to database
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  console.log(`[Hook] Password hashed for user: ${this.email}`);
});

// POST-SAVE HOOK: Log user creation/update
userSchema.post("save", function (doc) {
  console.log(`[Hook] User saved: ${doc.email} (ID: ${doc._id})`);
});

// PRE-REMOVE HOOK: Clean up related tokens when user is deleted
userSchema.pre("deleteOne", { document: true, query: false }, async function () {
  const Token = mongoose.model("Token");
  const result = await Token.deleteMany({ userId: this._id });
  console.log(`[Hook] Deleted ${result.deletedCount} tokens for user: ${this._id}`);
});

// PRE-FINDONEANDUPDATE HOOK: Prevent direct password updates via findOneAndUpdate
userSchema.pre("findOneAndUpdate", async function () {
  const update = this.getUpdate() as any;
  
  // Prevent password from being updated directly (should use save() to trigger hashing)
  if (update.password || update.$set?.password) {
    console.log("[Hook] Blocked direct password update via findOneAndUpdate");
    throw new Error("Password cannot be updated directly. Use save() method instead.");
  }
});

// POST-FINDONEANDUPDATE HOOK: Log user updates
userSchema.post("findOneAndUpdate", function (doc) {
  if (doc) {
    console.log(`[Hook] User updated: ${doc.email} (ID: ${doc._id})`);
  }
});

// PRE-FIND HOOK: Log query execution (useful for debugging)
userSchema.pre(/^find/, function () {
  console.log(`[Hook] Executing find query on User model`);
});

// POST-INIT HOOK: Called when document is retrieved from DB
userSchema.post("init", function (doc) {
  console.log(`[Hook] User document loaded: ${doc.email}`);
});

// ============================================================
// INSTANCE METHODS
// ============================================================

userSchema.methods.comparePassword = async function (
  candidatePassword: string,
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// ============================================================
// JSON TRANSFORMATION
// ============================================================

userSchema.set("toJSON", {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transform: (_doc: any, ret: any) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export const User = mongoose.model<IUser>("User", userSchema);
