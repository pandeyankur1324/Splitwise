import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email");

export const passwordSchema = z
  .string()
  .min(8, "At least 8 characters")
  .max(200, "Too long");

export const nameSchema = z
  .string()
  .trim()
  .min(1, "Please enter your name")
  .max(80, "Too long");

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Please enter your password"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotSchema = z.object({ email: emailSchema });
export type ForgotInput = z.infer<typeof forgotSchema>;

export const resetSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});
export type ResetInput = z.infer<typeof resetSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "New password must differ from current",
    path: ["newPassword"],
  });

export type ActionState = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  message?: string;
};

export const idle: ActionState = { ok: false };

/** Convert a ZodError's flatten into our ActionState shape. */
export function formErrors(flat: {
  formErrors: string[];
  fieldErrors: Record<string, string[] | undefined>;
}): ActionState {
  const fieldErrors: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(flat.fieldErrors)) {
    if (v && v.length) fieldErrors[k] = v;
  }
  return {
    ok: false,
    error: flat.formErrors[0] ?? "Please fix the fields below",
    fieldErrors,
  };
}
