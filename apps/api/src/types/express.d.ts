// Augments Express's Request with the fields the auth middleware attaches.
import "express";

declare global {
  namespace Express {
    interface Request {
      /** Set by requireMember once a Supabase JWT has been verified. */
      member?: { id: string };
      /** The member's role, set alongside `member`. */
      role?: "member" | "mentor" | "admin";
      /** Domain memberships loaded by requireMember from the trusted database. */
      domains?: Array<{ id: string; role: "member" | "mentor"; isPrimary: boolean }>;
    }
  }
}

export {};
