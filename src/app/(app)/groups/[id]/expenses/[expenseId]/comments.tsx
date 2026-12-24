"use client";

import { useActionState, useEffect, useRef } from "react";
import { addCommentAction, deleteCommentAction } from "@/lib/comments/actions";
import { idle } from "@/lib/validation/schemas";
import { SubmitButton } from "@/components/submit-button";

export function CommentForm({ expenseId }: { expenseId: string }) {
  const [state, action] = useActionState(addCommentAction, idle);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="expenseId" value={expenseId} />
      <textarea
        name="body"
        rows={2}
        maxLength={1000}
        placeholder="Add a comment..."
        className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-neutral-700 dark:bg-neutral-900"
      />
      {state.error && !state.ok && (
        <p className="text-sm text-red-600">
          {state.fieldErrors?.body?.[0] ?? state.error}
        </p>
      )}
      <SubmitButton pendingText="Posting..." className="btn-primary self-end px-5 py-2 text-sm">
        Post
      </SubmitButton>
    </form>
  );
}

export function DeleteCommentButton({ commentId }: { commentId: string }) {
  const [state, action] = useActionState(deleteCommentAction, idle);
  return (
    <form action={action}>
      <input type="hidden" name="commentId" value={commentId} />
      <button type="submit" className="text-xs text-neutral-500 hover:text-red-600">
        Delete
      </button>
      {state.error && !state.ok && (
        <span className="ml-2 text-xs text-red-600">{state.error}</span>
      )}
    </form>
  );
}
