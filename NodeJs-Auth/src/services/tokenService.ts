import jwt from "jsonwebtoken";
import crypto from "crypto";
import { Token } from "../models/Token";
import { TokenPayload } from "../types/express";
import mongoose from "mongoose";
import { env } from "../config/env";

export class TokenService {
  static generateAccessToken(userId: string, email: string, role: string): string {
    return jwt.sign({ userId, email, role, jti: crypto.randomUUID() }, env.ACCESS_TOKEN_SECRET, {
      expiresIn: env.ACCESS_TOKEN_EXPIRY,
    });
  }

  static generateRefreshToken(userId: string, email: string, role: string): string {
    return jwt.sign({ userId, email, role, jti: crypto.randomUUID() }, env.REFRESH_TOKEN_SECRET, {
      expiresIn: env.REFRESH_TOKEN_EXPIRY,
    });
  }

  static async saveRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_EXPIRY * 1000);
    await Token.create({
      userId: new mongoose.Types.ObjectId(userId),
      refreshToken,
      expiresAt,
      isRevoked: false,
    });
  }

  static verifyAccessToken(token: string): TokenPayload | null {
    try {
      return jwt.verify(token, env.ACCESS_TOKEN_SECRET) as TokenPayload;
    } catch {
      return null;
    }
  }

  static async verifyRefreshToken(token: string): Promise<TokenPayload | null> {
    try {
      const decoded = jwt.verify(token, env.REFRESH_TOKEN_SECRET) as TokenPayload;

      const tokenDoc = await Token.findOne({ refreshToken: token, isRevoked: false });
      if (!tokenDoc) return null;

      return decoded;
    } catch {
      return null;
    }
  }

  static async revokeRefreshToken(refreshToken: string): Promise<void> {
    await Token.findOneAndUpdate({ refreshToken }, { isRevoked: true });
  }

  static async revokeAllUserTokens(userId: string): Promise<void> {
    await Token.updateMany(
      { userId: new mongoose.Types.ObjectId(userId) },
      { isRevoked: true },
    );
  }
}