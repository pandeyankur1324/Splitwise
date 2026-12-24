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

/* Groups ------------------------------------------------------------ */

const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code (e.g. INR)");

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Please enter a name").max(80, "Too long"),
  description: z
    .string()
    .trim()
    .max(500, "Too long")
    .optional()
    .or(z.literal("")),
  currency: currencySchema.default("INR"),
  simplifyDebts: z.boolean().default(true),
});

export const updateGroupSchema = createGroupSchema.partial();

export const inviteCreateSchema = z.object({
  groupId: z.string().uuid(),
  email: emailSchema.optional().or(z.literal("")),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(1),
});

export const memberRoleSchema = z.object({
  groupId: z.string().uuid(),
  userId: z.string().uuid(),
  role: z.enum(["owner", "admin", "member"]),
});

export const groupIdSchema = z.object({ groupId: z.string().uuid() });
export const memberIdSchema = z.object({
  groupId: z.string().uuid(),
  userId: z.string().uuid(),
});

/* Expenses ---------------------------------------------------------- */

const amountMajorSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 250 or 250.50")
  .refine((v) => Number(v) > 0, "Amount must be greater than 0");

export const createExpenseSchema = z.object({
  groupId: z.string().uuid().optional(),
  description: z.string().trim().min(1, "Description is required").max(200),
  amount: amountMajorSchema,
  payerUserId: z.string().uuid(),
  participantUserIds: z.array(z.string().uuid()).min(1, "Pick at least one person"),
  splitType: z.enum(["equal", "exact", "percent", "share"]).default("equal"),
  occurredAt: z.string().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateExpenseSchema = createExpenseSchema
  .omit({ groupId: true })
  .extend({ expenseId: z.string().uuid() });

export const commentSchema = z.object({
  expenseId: z.string().uuid(),
  body: z.string().trim().min(1, "Write something first").max(1000, "Too long"),
});

export const deleteCommentSchema = z.object({ commentId: z.string().uuid() });

export const deleteExpenseSchema = z.object({
  expenseId: z.string().uuid(),
});

export const createSettlementSchema = z.object({
  groupId: z.string().uuid().optional(),
  fromUserId: z.string().uuid(),
  toUserId: z.string().uuid(),
  amount: amountMajorSchema,
  notes: z.string().trim().max(500).optional(),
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

/* Friends ----------------------------------------------------------- */

export const addFriendSchema = z.object({ email: emailSchema });
export const friendIdSchema = z.object({ userId: z.string().uuid() });
