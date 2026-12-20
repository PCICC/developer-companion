import { z } from "zod";

export const DomainSlugSchema = z.enum(["code_crafters", "cyber_security", "data_science"]);
export type DomainSlug = z.infer<typeof DomainSlugSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const SignUpSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters"),
    email: z.string().trim().email("Please enter a valid email address"),
    studentId: z.string().trim().min(3, "Student ID is required"),
    yearOfStudy: z.coerce.number().int().min(1).max(7).default(1),
    domain: DomainSlugSchema,
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type SignUpInput = z.infer<typeof SignUpSchema>;

export const ResetPasswordRequestSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});
export type ResetPasswordRequestInput = z.infer<typeof ResetPasswordRequestSchema>;

export const UpdatePasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type UpdatePasswordInput = z.infer<typeof UpdatePasswordSchema>;
