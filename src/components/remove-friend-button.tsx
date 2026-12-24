"use client";

import { useActionState } from "react";
import { removeFriendAction } from "@/lib/people/actions";
import { idle } from "@/lib/validation/schemas";

// On success the server action redirects to the Friends list.
export function RemoveFriendButton({ userId }: { userId: string }) {
  const [state, action] = useActionState(removeFriendAction, idle);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Remove this friend? Existing expenses stay in your history.")) {
          e.preventDefault();
        }
      }}
      className="text-center"
    >
      <input type="hidden" name="userId" value={userId} />
      <button type="submit" className="text-sm text-neutral-500 hover:text-red-600">
        Remove friend
      </button>
      {state.error && <p className="mt-1 text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
