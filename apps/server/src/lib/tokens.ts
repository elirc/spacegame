import jwt from "jsonwebtoken";
import { env } from "./env";

export interface AccessPayload {
  sub: string; // userId
  role: string;
  type: "access";
}
export interface RefreshPayload {
  sub: string;
  type: "refresh";
}

export const signAccessToken = (userId: string, role: string) =>
  jwt.sign({ sub: userId, role, type: "access" } as object, env.JWT_SECRET, {
    expiresIn: "15m",
  });

export const signRefreshToken = (userId: string) =>
  jwt.sign({ sub: userId, type: "refresh" } as object, env.JWT_REFRESH_SECRET, {
    expiresIn: "30d",
  });

export const verifyAccessToken = (token: string): AccessPayload => {
  const payload = jwt.verify(token, env.JWT_SECRET) as AccessPayload;
  if (payload.type !== "access") throw new Error("wrong token type");
  return payload;
};

export const verifyRefreshToken = (token: string): RefreshPayload => {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload;
  if (payload.type !== "refresh") throw new Error("wrong token type");
  return payload;
};
