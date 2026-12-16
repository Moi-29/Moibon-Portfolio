
import * as React from "react";
import { useRouter } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/feedback";
import { createStandardNavigationAction } from "@/api/resources";

export function StandardNavigationButton() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = React.useTransition();
  return (
    <Button
      variant="primary"
      size="sm"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await createStandardNavigationAction({});
          if (res.ok) {
            toast({ tone: "success", message: "Standard navigation saved — you can now edit it." });
            router.refresh();
          } else toast({ tone: "error", message: res.error.message });
        })
      }
    >
      Save as editable items
    </Button>
  );
}
