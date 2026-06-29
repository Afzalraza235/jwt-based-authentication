import { Request, Response, NextFunction } from "express";
import { validationResult } from "express-validator";
import { User } from "../models/User";
import { TokenService } from "../services/tokenService";
import { AppError } from "../utils/AppError";
import { env } from "../config/env";

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: "strict" as const,
  maxAge: env.REFRESH_TOKEN_EXPIRY * 1000,
  path: "/api",
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: "strict" as const,
  path: "/api",
};

export class AuthController {
  static register = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const errors = validationResult(req);
      console.log("errors", errors);
      
      if (!errors.isEmpty()) {
        res.status(400).json({ status: "fail", errors: errors.array() });
        return;
      }

      const { username, email, password } = req.body;

      const existingUser = await User.findOne({
        $or: [{ email }, { username }],
      });
      if (existingUser) {
        throw new AppError(
          existingUser.email === email
            ? "User with this email already exists"
            : "Username already taken",
          400,
        );
      }

      const user = await User.create({
        username,
        email,
        password,
      });

      const accessToken = TokenService.generateAccessToken(
        user._id.toString(),
        user.email,
        user.role,
      );
      const refreshToken = TokenService.generateRefreshToken(
        user._id.toString(),
        user.email,
        user.role,
      );

      await TokenService.saveRefreshToken(user._id.toString(), refreshToken);

      res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

      res.status(201).json({
        status: "success",
        user: user.toJSON(), 
        accessToken ,
      });
    } catch (error) {
      next(error);
    }
  };

  static login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ status: "fail", errors: errors.array() });
        return;
      }

      const { email, password } = req.body;

      // REMOVED: console.log statements that exposed plaintext passwords

      const user = await User.findOne({ email }).select("+password");

      // Use a single generic error for both cases — prevents user enumeration
      if (!user || !(await user.comparePassword(password))) {
        throw new AppError("Invalid email or password", 401);
      }

      user.lastLogin = new Date();
      await user.save({ validateBeforeSave: false });

      const accessToken = TokenService.generateAccessToken(
        user._id.toString(),
        user.email,
        user.role,
      );
      const refreshToken = TokenService.generateRefreshToken(
        user._id.toString(),
        user.email,
        user.role,
      );

      await TokenService.saveRefreshToken(user._id.toString(), refreshToken);

      res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

      res.status(200).json({
        status: "success",
        user: user.toJSON(), 
        accessToken,
      });
    } catch (error) {
      next(error);
    }
  };

  static refresh = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { refreshToken } = req.cookies;

      if (!refreshToken) {
        throw new AppError("No refresh token provided", 401);
      }

      const decoded = await TokenService.verifyRefreshToken(refreshToken);
      if (!decoded) {
        throw new AppError("Invalid or expired refresh token", 401);
      }

      const user = await User.findById(decoded.userId);
      if (!user) {
        throw new AppError("User no longer exists", 401);
      }

      // Revoke the old token and issue new pair (token rotation)
      await TokenService.revokeRefreshToken(refreshToken);

      const newAccessToken = TokenService.generateAccessToken(
        user._id.toString(),
        user.email,
        user.role,
      );
      const newRefreshToken = TokenService.generateRefreshToken(
        user._id.toString(),
        user.email,
        user.role,
      );

      await TokenService.saveRefreshToken(user._id.toString(), newRefreshToken);

      res.cookie("refreshToken", newRefreshToken, REFRESH_COOKIE_OPTIONS);

      res.status(200).json({
        status: "success",
        accessToken: newAccessToken ,
      });
    } catch (error) {
      next(error);
    }
  };

  static logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { refreshToken } = req.cookies;
      if (refreshToken) {
        await TokenService.revokeRefreshToken(refreshToken);
      }

      res.clearCookie("refreshToken", CLEAR_COOKIE_OPTIONS);

      res
        .status(200)
        .json({ status: "success", message: "Logged out successfully" });
    } catch (error) {
      next(error);
    }
  };

  static logoutAll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) throw new AppError("User not authenticated", 401);

      await TokenService.revokeAllUserTokens(req.user.userId);

      res.clearCookie("refreshToken", CLEAR_COOKIE_OPTIONS);

      res.status(200).json({
        status: "success",
        message: "Logged out from all devices successfully",
      });
    } catch (error) {
      next(error);
    }
  };

  static getMe = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) throw new AppError("User not authenticated", 401);

      const user = await User.findById(req.user.userId);
      if (!user) throw new AppError("User not found", 404);

      res
        .status(200)
        .json({ status: "success", user: user.toJSON()  });
    } catch (error) {
      next(error);
    }
  };

  static changePassword = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) throw new AppError("User not authenticated", 401);

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        throw new AppError("Please provide current and new password", 400);
      }
      if (newPassword.length < 6) {
        throw new AppError("New password must be at least 6 characters", 400);
      }

      const user = await User.findById(req.user.userId).select("+password");
      if (!user) throw new AppError("User not found", 404);

      if (!(await user.comparePassword(currentPassword))) {
        throw new AppError("Current password is incorrect", 401);
      }

      user.password = newPassword;
      await user.save();

      await TokenService.revokeAllUserTokens(req.user.userId);
      res.clearCookie("refreshToken", CLEAR_COOKIE_OPTIONS);

      res.status(200).json({
        status: "success",
        message: "Password changed successfully. Please log in again.",
      });
    } catch (error) {
      next(error);
    }
  };
}
