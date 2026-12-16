
import * as React from "react";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/feedback";
import { revokeSessionAction } from "@/api/security";

export function RevokeSessionButton({ id, self }: { id: string; self: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = React.useTransition();
  return (
    <Button
      size="sm"
      variant={self ? "ghost" : "outline"}
      loading={pending}
      onClick={() =>
        start(async () => {
          if (self && !window.confirm("This signs you out of this browser. Continue?")) return;
          const res = await revokeSessionAction({ id });
          if (!res.ok) return toast({ tone: "error", message: res.error.message });
          if (res.data.self) window.location.assign("/admin/login");
          else {
            toast({ tone: "success", message: "Session revoked." });
            router.refresh();
          }
        })
      }
    >
      {self ? "Sign out" : "Revoke"}
    </Button>
  );
}
