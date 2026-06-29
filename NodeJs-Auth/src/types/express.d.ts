import { JwtPayload } from "jsonwebtoken";

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        role: string;
      };
    }
  }
}

export interface TokenPayload extends JwtPayload {
  userId: string;
  email: string;
  role: string;
}
